import { Controller, Get, Param, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import {
  exportFileName,
  exportKindSchema,
  exportQuerySchema,
  importKindSchema,
  type ExportKind,
  type ExportQuery,
  type ImportKind,
} from "@app/contracts";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { ImportsService } from "../imports/imports.service.js";
import { EXPORTERS, exportFiltersSchema, type ExportFilters } from "./exporters.js";
import { writeSheet } from "./sheet-writer.js";
import { divisionWhere } from "../common/staff/division-access.js";

const CONTENT_TYPE = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
} as const;

@Controller("exports")
@UseGuards(StaffGuard)
export class ExportsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly imports: ImportsService,
  ) {}

  /**
   * Download a list as a spreadsheet.
   *
   * `scope=view` repeats the search and filters that were on screen;
   * `scope=all` ignores them. The columns match the import template, so an
   * exported file edited in Excel can be imported straight back.
   */
  @Get(":kind")
  async download(
    @ActingStaff() staff: StaffContext,
    @Param("kind", zodPipe(exportKindSchema)) kind: ExportKind,
    @Query(zodPipe(exportQuerySchema)) query: ExportQuery,
    @Query() raw: Record<string, string>,
    @Res() response: Response,
  ): Promise<void> {
    const exporter = EXPORTERS[kind];
    requirePermission(staff, exporter.permission);

    const filters: ExportFilters =
      query.scope === "view" ? exportFiltersSchema.parse(raw) : {};

    const rows = await exporter.rows(this.prisma, filters, divisionWhere(staff));
    const file = await writeSheet(
      query.format,
      exporter.sheetName,
      exporter.header,
      rows,
    );

    send(response, file, exportFileName(exporter.stem, query.format, new Date()), query.format);
  }

  /**
   * The rows an import skipped, to fix and re-upload.
   *
   * The columns are the import template's, with the reason alongside, so a
   * corrected file goes straight back in — the extra column is one the
   * importer ignores.
   */
  @Get("runs/:runId/skipped")
  async skipped(
    @ActingStaff() staff: StaffContext,
    @Param("runId") runId: string,
    @Query(zodPipe(exportQuerySchema)) query: ExportQuery,
    @Res() response: Response,
  ): Promise<void> {
    const skipped = await this.imports.skipped(runId);
    requirePermission(staff, EXPORTERS[exportKindFor(skipped.kind)].permission);

    const file = await writeSheet(
      query.format,
      "Needs attention",
      skipped.header,
      skipped.rows,
    );

    send(
      response,
      file,
      exportFileName("skipped-rows", query.format, new Date()),
      query.format,
    );
  }

  /**
   * The blank template: the right columns and two example rows.
   *
   * Built from the same definition the importer reads, so a template can
   * never describe columns the importer does not accept.
   */
  @Get("templates/:kind")
  async template(
    @ActingStaff() staff: StaffContext,
    @Param("kind", zodPipe(importKindSchema)) kind: ImportKind,
    @Query(zodPipe(exportQuerySchema)) query: ExportQuery,
    @Res() response: Response,
  ): Promise<void> {
    const importer = this.imports.importerFor(kind);
    requirePermission(staff, "manageProducts");

    const file = await writeSheet(
      query.format,
      "Template",
      importer.template.header,
      importer.template.examples,
    );

    send(
      response,
      file,
      exportFileName(`${kind}-template`, query.format, new Date()),
      query.format,
    );
  }
}

/**
 * Which export's permission guards an import kind's skipped rows.
 *
 * The price sheet is the approved-products import wearing a different file
 * format, so it answers to the same switch — Manage Pricing.
 */
function exportKindFor(kind: ImportKind): ExportKind {
  return kind === "priceSheet" ? "approvedProducts" : (kind as ExportKind);
}

function send(
  response: Response,
  file: Buffer,
  fileName: string,
  format: ExportQuery["format"],
): void {
  response
    .status(200)
    .setHeader("content-type", CONTENT_TYPE[format])
    .setHeader("content-disposition", `attachment; filename="${fileName}"`)
    .send(file);
}
