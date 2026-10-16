import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  ImportCounts,
  ImportKind,
  ImportPreview,
  ImportResult,
  ImportRowPreview,
  ImportRunSummary,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import type { Importer } from "./importer.js";
import { readSheet, readWorkbook } from "./workbook.js";
import { addressesImporter } from "./kinds/addresses.importer.js";
import { approvedImporter } from "./kinds/approved.importer.js";
import { clientsImporter } from "./kinds/clients.importer.js";
import { ordersImporter } from "./kinds/orders.importer.js";
import { productsImporter } from "./kinds/products.importer.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyImporter = Importer<any, any>;

const IMPORTERS: Record<Exclude<ImportKind, "priceSheet">, AnyImporter> = {
  products: productsImporter,
  clients: clientsImporter,
  addresses: addressesImporter,
  approvedProducts: approvedImporter,
  orders: ordersImporter,
};

/** A previewed row plus the values confirm needs. Stored, never returned. */
interface StoredRow extends ImportRowPreview {
  values: unknown;
}

/**
 * Running an import, in the two phases the spec describes.
 *
 * Preview parses and diffs but writes nothing except the run itself. Confirm
 * applies the rows the preview marked new or updated — the stored values, not
 * the file parsed again, so what Acme saw is what gets saved.
 *
 * Nothing here deletes. That is the one rule every importer shares: removing
 * is done on screen, on purpose.
 */
@Injectable()
export class ImportsService {
  constructor(private readonly prisma: PrismaService) {}

  importerFor(kind: ImportKind): AnyImporter {
    if (kind === "priceSheet") {
      throw new BadRequestException({
        code: "invalid_request",
        message: "Acme's own price-sheet format is not wired up yet.",
      });
    }

    return IMPORTERS[kind];
  }

  async preview(
    kind: ImportKind,
    file: Buffer,
    fileName: string,
    staff: StaffContext,
  ): Promise<ImportPreview> {
    const importer = this.importerFor(kind);
    const workbook = await readWorkbook(file, fileName);
    const sheet = readSheet(
      workbook.worksheets[0]!,
      importer.columns,
      importer.required,
    );

    if (sheet.missing.length > 0) {
      throw new BadRequestException({
        code: "invalid_request",
        message: `That file is missing a column for: ${sheet.missing.join(", ")}. Download the template to see the expected columns.`,
      });
    }

    const rows: StoredRow[] = [];
    const parsed: { index: number; values: unknown }[] = [];

    for (const raw of sheet.rows) {
      const result = importer.parse(raw.values);

      if (!result.ok) {
        rows.push({
          sheet: sheet.name,
          row: raw.number,
          verdict: "needsAttention",
          label: result.label,
          reason: result.reason,
          changes: [],
          values: null,
        });
        continue;
      }

      parsed.push({ index: rows.length, values: result.values });
      rows.push({
        sheet: sheet.name,
        row: raw.number,
        verdict: "unchanged",
        label: result.label,
        changes: [],
        values: result.values,
      });
    }

    // One read for the whole file, not one per row: the spec asks these to
    // handle thousands of rows.
    const loaded = await importer.load(
      this.prisma,
      parsed.map((entry) => entry.values),
    );

    for (const entry of parsed) {
      const row = rows[entry.index]!;
      const verdict = importer.diff(entry.values, loaded);

      row.verdict = verdict.verdict;
      row.changes = verdict.changes;
      if (verdict.reason) row.reason = verdict.reason;
      if (verdict.warning) row.warning = verdict.warning;
    }

    const counts = countOf(rows);

    const run = await this.prisma.importRun.create({
      data: {
        kind,
        fileName,
        status: "previewed",
        preview: { rows } as never,
        added: counts.new,
        updated: counts.updated,
        skipped: counts.needsAttention,
        unchanged: counts.unchanged,
        byStaffId: staff.staffId,
        byName: staff.name,
      },
      select: { id: true },
    });

    return {
      runId: run.id,
      kind,
      fileName,
      counts,
      rows: rows.map(withoutValues),
    };
  }

  async confirm(runId: string, staff: StaffContext): Promise<ImportResult> {
    const run = await this.prisma.importRun.findUnique({ where: { id: runId } });

    if (!run) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such import.",
      });
    }

    if (run.status !== "previewed") {
      throw new ConflictException({
        code: "conflict",
        message:
          run.status === "applied"
            ? "This import has already been applied."
            : "This import was discarded.",
      });
    }

    const importer = this.importerFor(run.kind);
    const stored = (run.preview as unknown as { rows: StoredRow[] }).rows;
    const toApply = stored.filter(
      (row) => row.verdict === "new" || row.verdict === "updated",
    );

    await importer.apply(
      this.prisma,
      toApply.map((row) => row.values),
      staff,
    );

    const counts = countOf(stored);

    await this.prisma.importRun.update({
      where: { id: runId },
      data: { status: "applied", appliedAt: new Date() },
    });

    return {
      runId,
      added: counts.new,
      updated: counts.updated,
      skipped: counts.needsAttention,
    };
  }

  /** Throwing away a preview without applying it. */
  async discard(runId: string): Promise<{ id: string }> {
    const { count } = await this.prisma.importRun.updateMany({
      where: { id: runId, status: "previewed" },
      data: { status: "discarded" },
    });

    if (count === 0) {
      throw new ConflictException({
        code: "conflict",
        message: "That import is not waiting to be confirmed.",
      });
    }

    return { id: runId };
  }

  /** The import history the spec asks each import window to show. */
  async history(kind?: ImportKind): Promise<ImportRunSummary[]> {
    const runs = await this.prisma.importRun.findMany({
      where: kind ? { kind } : {},
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return runs.map((run) => ({
      id: run.id,
      kind: run.kind,
      fileName: run.fileName,
      status: run.status,
      by: run.byName,
      at: run.createdAt.toISOString(),
      added: run.added,
      updated: run.updated,
      skipped: run.skipped,
    }));
  }

  /** The rows a preview produced, for re-opening it or listing the skips. */
  async rows(runId: string): Promise<ImportRowPreview[]> {
    const run = await this.prisma.importRun.findUnique({
      where: { id: runId },
      select: { preview: true },
    });

    if (!run) {
      throw new NotFoundException({ code: "not_found", message: "No such import." });
    }

    return (run.preview as unknown as { rows: StoredRow[] }).rows.map(withoutValues);
  }
}

function countOf(rows: StoredRow[]): ImportCounts {
  return {
    new: rows.filter((row) => row.verdict === "new").length,
    updated: rows.filter((row) => row.verdict === "updated").length,
    unchanged: rows.filter((row) => row.verdict === "unchanged").length,
    needsAttention: rows.filter((row) => row.verdict === "needsAttention").length,
  };
}

function withoutValues(row: StoredRow): ImportRowPreview {
  const { values: _values, ...preview } = row;
  return preview;
}
