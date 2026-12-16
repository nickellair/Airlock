import { actor } from "../common/staff/staff-context.js";
import type ExcelJS from "exceljs";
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
  PriceSheetMapping,
  SheetAssignment,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { mayUseDivision } from "../common/staff/division-access.js";
import type { Importer } from "./importer.js";
import { readSheet, readWorkbook } from "./workbook.js";
import { addressesImporter } from "./kinds/addresses.importer.js";
import { approvedImporter } from "./kinds/approved.importer.js";
import { clientsImporter } from "./kinds/clients.importer.js";
import { ordersImporter } from "./kinds/orders.importer.js";
import { productsImporter } from "./kinds/products.importer.js";
import {
  PRICE_SHEET_COLUMNS,
  PRICE_SHEET_REQUIRED,
  matchClientByTab,
} from "./kinds/price-sheet.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyImporter = Importer<any, any>;

/** Photos are files, not rows, and have their own service. See PhotosService. */
type RowImportKind = Exclude<ImportKind, "priceSheet" | "photos">;

const IMPORTERS: Record<RowImportKind, AnyImporter> = {
  products: productsImporter,
  clients: clientsImporter,
  addresses: addressesImporter,
  approvedProducts: approvedImporter,
  orders: ordersImporter,
};

/** What "Download skipped rows" writes out. */
export interface SkippedRows {
  kind: ImportKind;
  fileName: string;
  header: string[];
  rows: string[][];
}

/** A previewed row plus the values confirm needs. Stored, never returned. */
interface StoredRow extends ImportRowPreview {
  values: unknown;
  /**
   * The cells exactly as they were read, keyed by field name.
   *
   * Kept so "Download skipped rows" can hand back a file in the template's
   * own columns, ready to fix and re-upload. The parsed `values` are no use
   * for that: a row that needs attention is precisely one that did not
   * produce any.
   */
  raw: Record<string, string>;
}

/** A row that parsed, with where to write its verdict back. */
interface ParsedEntry {
  index: number;
  values: unknown;
}

interface ReadResult {
  rows: StoredRow[];
  parsed: ParsedEntry[];
  sheets?: SheetAssignment[];
}

/**
 * Parse one raw row and record it, either as a verdict-pending row or as one
 * that already needs attention.
 */
function collect(
  importer: AnyImporter,
  sheetName: string,
  rowNumber: number,
  values: Record<string, string>,
  rows: StoredRow[],
  parsed: ParsedEntry[],
): void {
  const result = importer.parse(values);

  if (!result.ok) {
    rows.push({
      sheet: sheetName,
      row: rowNumber,
      verdict: "needsAttention",
      label: result.label,
      reason: result.reason,
      changes: [],
      values: null,
      raw: values,
    });
    return;
  }

  parsed.push({ index: rows.length, values: result.values });
  rows.push({
    sheet: sheetName,
    row: rowNumber,
    verdict: "unchanged",
    label: result.label,
    changes: [],
    values: result.values,
    raw: values,
  });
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

  /**
   * Acme's price sheet reuses the approved-products importer, because once a
   * tab is matched to a client every row is the same thing: a client, a
   * product and a price.
   */
  importerFor(kind: ImportKind): AnyImporter {
    if (kind === "photos") {
      throw new BadRequestException({
        code: "invalid_request",
        message: "Product photos are uploaded through /photos, not here.",
      });
    }

    return kind === "priceSheet" ? approvedImporter : IMPORTERS[kind];
  }

  async preview(
    kind: ImportKind,
    file: Buffer,
    fileName: string,
    staff: StaffContext,
    mapping: PriceSheetMapping = {},
    /**
     * Restrict the file to one client, for an import opened from that
     * client's own page rather than from the Clients list. The spec offers
     * both doors and they are not the same promise: from a client's page,
     * a row for somebody else is a mistake, not an instruction.
     */
    onlyClientCode?: string,
  ): Promise<ImportPreview> {
    const importer = this.importerFor(kind);
    const workbook = await readWorkbook(file, fileName);

    const { rows, parsed, sheets } =
      kind === "priceSheet"
        ? await this.readPriceSheet(workbook, mapping)
        : this.readSingleSheet(workbook, importer);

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

    if (onlyClientCode) confineToClient(rows, onlyClientCode);
    await this.confineToDivisions(kind, rows, parsed, staff);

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
        ...actor(staff),
      },
      select: { id: true },
    });

    return {
      runId: run.id,
      kind,
      fileName,
      counts,
      rows: rows.map(withoutValues),
      ...(sheets ? { sheets } : {}),
    };
  }

  /** The ordinary case: one sheet, one set of columns. */
  private readSingleSheet(
    workbook: ExcelJS.Workbook,
    importer: AnyImporter,
  ): ReadResult {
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
    const parsed: ParsedEntry[] = [];

    for (const raw of sheet.rows) {
      collect(importer, sheet.name, raw.number, raw.values, rows, parsed);
    }

    return { rows, parsed };
  }

  /**
   * Acme's price sheet: a tab per client.
   *
   * Every tab is matched to a client by name and Acme confirms or corrects it,
   * which is the spec's rule and not a nicety: a sheet can carry a tab, such
   * as the sample file's "HARBOUR LANE CAFE", for a client that was never
   * created. An unassigned
   * tab's rows all need attention and say so, rather than being dropped
   * quietly or guessed into the wrong client's prices.
   */
  private async readPriceSheet(
    workbook: ExcelJS.Workbook,
    mapping: PriceSheetMapping,
  ): Promise<ReadResult> {
    const clients = await this.prisma.client.findMany({
      select: { code: true, name: true },
    });

    const rows: StoredRow[] = [];
    const parsed: ParsedEntry[] = [];
    const sheets: SheetAssignment[] = [];

    for (const worksheet of workbook.worksheets) {
      const sheet = readSheet(worksheet, PRICE_SHEET_COLUMNS, PRICE_SHEET_REQUIRED);

      const chosen = mapping[worksheet.name];
      const clientCode =
        chosen === undefined
          ? matchClientByTab(worksheet.name, clients)
          : chosen.trim().toUpperCase() || null;

      sheets.push({
        sheet: worksheet.name,
        clientCode,
        // An explicitly emptied tab is "chosen", not "none": the preview has
        // to tell "we could not match this" apart from "you excluded this".
        matchedBy:
          chosen !== undefined ? "chosen" : clientCode === null ? "none" : "name",
        rowCount: sheet.rows.length,
      });

      if (sheet.missing.length > 0) {
        rows.push({
          sheet: worksheet.name,
          row: 1,
          verdict: "needsAttention",
          label: worksheet.name,
          reason: `This tab has no column for: ${sheet.missing.join(", ")}`,
          changes: [],
          values: null,
          raw: {},
        });
        continue;
      }

      for (const raw of sheet.rows) {
        if (!clientCode) {
          rows.push({
            sheet: worksheet.name,
            row: raw.number,
            verdict: "needsAttention",
            label: raw.values.productCode ?? worksheet.name,
            reason: `Choose which client the "${worksheet.name}" tab belongs to`,
            changes: [],
            values: null,
            raw: raw.values,
          });
          continue;
        }

        // The tab supplies the client; the row supplies the rest.
        collect(
          approvedImporter,
          worksheet.name,
          raw.number,
          { ...raw.values, clientCode },
          rows,
          parsed,
        );
      }
    }

    return { rows, parsed, sheets };
  }

  /**
   * Which kind of import a run is, so the caller can check the permission
   * that kind needs before anything is applied, thrown away or read back.
   *
   * A separate read rather than a check inside confirm(): every permission
   * check in this API lives in a controller, and a run's kind is the one
   * fact the controller cannot know from the URL alone.
   */
  async kindOf(runId: string): Promise<ImportKind> {
    const run = await this.prisma.importRun.findUnique({
      where: { id: runId },
      select: { kind: true },
    });

    if (!run) {
      throw new NotFoundException({ code: "not_found", message: "No such import." });
    }

    return run.kind;
  }

  /**
   * Division access (7 Dec 2026), applied to a catalogue import the way
   * confineToClient applies a client page's promise: a row about a product
   * in a division this person does not work with needs attention instead of
   * being applied. That covers a product already filed there and, for the
   * products import, a row that would file one there.
   *
   * After the importer's own verdict, so its reasons win for rows that were
   * already wrong, and confirm skips these rows like any other.
   */
  private async confineToDivisions(
    kind: ImportKind,
    rows: StoredRow[],
    parsed: ParsedEntry[],
    staff: StaffContext,
  ): Promise<void> {
    if (staff.divisions === null) return;

    const targets = parsed.flatMap((entry) => {
      const target = catalogueTargetOf(kind, entry.values);
      return target ? [{ index: entry.index, ...target }] : [];
    });
    if (targets.length === 0) return;

    const existing = await this.prisma.product.findMany({
      where: { code: { in: [...new Set(targets.map((target) => target.code))] } },
      select: { code: true, division: true },
    });
    const divisionByCode = new Map(existing.map((product) => [product.code, product.division]));

    for (const target of targets) {
      const row = rows[target.index]!;
      if (row.verdict === "needsAttention") continue;

      const closed = [divisionByCode.get(target.code), target.division].find(
        (division) => division !== undefined && !mayUseDivision(staff, division),
      );
      if (closed === undefined) continue;

      row.verdict = "needsAttention";
      row.reason = `This account does not have access to the ${closed} division.`;
      row.changes = [];
      row.values = null;
    }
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
      runId,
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

  /**
   * The rows that need attention, as a sheet in the template's own columns.
   *
   * The spec's last step of every import: "Download skipped rows to fix and
   * re-upload." So the columns have to be the ones the importer accepts,
   * with the reason alongside — an extra column the importer ignores on the
   * way back in, which is exactly what makes the round trip work.
   */
  async skipped(runId: string): Promise<SkippedRows> {
    const run = await this.prisma.importRun.findUnique({
      where: { id: runId },
      select: { kind: true, fileName: true, preview: true },
    });

    if (!run || run.kind === "photos") {
      throw new NotFoundException({
        code: "not_found",
        message: "No such import.",
      });
    }

    const importer = this.importerFor(run.kind);
    const fields = Object.keys(importer.columns);
    const stored = (run.preview as unknown as { rows: StoredRow[] }).rows;

    return {
      kind: run.kind,
      fileName: run.fileName,
      header: [...importer.template.header, "Reason"],
      rows: stored
        .filter((row) => row.verdict === "needsAttention")
        .map((row) => [
          ...fields.map((field) => row.raw[field] ?? ""),
          row.reason ?? "",
        ]),
    };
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

/**
 * Mark every row belonging to another client as needing attention.
 *
 * Done here rather than inside each importer because it is the same rule
 * for all of them and it reads the raw cell, so no importer has to know
 * that it might be running in a narrower context than usual. Rows with no
 * client column at all are left alone: this only means anything for the
 * imports that name a client.
 */
/**
 * The product each row is about, for the kinds that touch the catalogue, and
 * for a products row the division it would file the product under.
 */
function catalogueTargetOf(
  kind: ImportKind,
  values: unknown,
): { code: string; division?: string } | null {
  const row = values as Record<string, unknown>;
  if (kind === "products" && typeof row.code === "string") {
    return {
      code: row.code,
      ...(typeof row.division === "string" ? { division: row.division } : {}),
    };
  }
  if ((kind === "approvedProducts" || kind === "priceSheet") && typeof row.productCode === "string") {
    return { code: row.productCode };
  }
  return null;
}

function confineToClient(rows: StoredRow[], clientCode: string): void {
  const wanted = clientCode.trim().toUpperCase();

  for (const row of rows) {
    const found = row.raw.clientCode?.trim().toUpperCase();
    if (!found || found === wanted) continue;

    row.verdict = "needsAttention";
    row.reason = `This row is for ${found}. Import it from the Clients list, or from ${found}'s own page.`;
    row.changes = [];
    // Belt and braces: confirm already skips rows that need attention.
    row.values = null;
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
  const { values: _values, raw: _raw, ...preview } = row;
  return preview;
}
