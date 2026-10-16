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
import { StaffGuard } from "../common/staff/staff.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { ImportsService } from "../imports/imports.service.js";
import { EXPORTERS, type ExportFilters } from "./exporters.js";
import { writeSheet } from "./sheet-writer.js";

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
      query.scope === "view"
        ? {
            q: raw.q,
            status: raw.status,
            division: raw.division,
            category: raw.category,
          }
        : {};

    const rows = await exporter.rows(this.prisma, filters);
    const file = await writeSheet(
      query.format,
      exporter.sheetName,
      exporter.header,
      rows,
    );

    send(response, file, exportFileName(exporter.stem, query.format, new Date()), query.format);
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
