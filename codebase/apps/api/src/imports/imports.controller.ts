import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  importKindSchema,
  priceSheetMappingSchema,
  type ImportKind,
  type Permission,
} from "@app/contracts";
import {
  ActingStaff,
  requireAddressAdministrator,
  requirePermission,
} from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { ImportsService } from "./imports.service.js";

/**
 * Which switch each kind of import needs.
 *
 * The spec is explicit that permissions apply — "importing prices needs
 * Manage Pricing" — so an import is gated exactly as the screen it replaces.
 * Addresses are the exception: decision D3 makes them Administrator-only,
 * which is a role rather than a switch.
 */
const PERMISSION: Record<Exclude<ImportKind, "addresses" | "photos">, Permission> = {
  products: "manageProducts",
  clients: "manageClients",
  approvedProducts: "managePricing",
  orders: "updateOrderStatus",
  priceSheet: "managePricing",
};

/** Excel can be large; 20 MB covers "thousands of rows" with room to spare. */
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/**
 * Only what this controller uses, rather than Express.Multer.File.
 *
 * The multer types declare a global namespace that moves between major
 * versions, and depending on it means an upgrade breaks a controller that
 * never cared about the rest of the shape.
 */
interface UploadedSpreadsheet {
  buffer: Buffer;
  originalname: string;
}

@Controller("imports")
@UseGuards(StaffGuard)
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  /**
   * Upload and preview. Nothing is saved but the preview itself.
   *
   * The file is held in memory rather than on disk: it is parsed immediately
   * and the parsed result is what gets stored, so writing the upload to a
   * filesystem would add a thing to clean up for no gain.
   */
  @Post(":kind/preview")
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async preview(
    @ActingStaff() staff: StaffContext,
    @Param("kind", zodPipe(importKindSchema)) kind: ImportKind,
    @UploadedFile() file: UploadedSpreadsheet | undefined,
    @Body("mapping") rawMapping?: string,
    /** Set when the window was opened from one client's own page. */
    @Query("client") onlyClientCode?: string,
  ) {
    authorise(staff, kind);

    if (!file) {
      throw new BadRequestException({
        code: "invalid_request",
        message: "Choose a file to import.",
      });
    }

    return this.imports.preview(
      kind,
      file.buffer,
      file.originalname,
      staff,
      parseMapping(rawMapping),
      onlyClientCode?.trim() || undefined,
    );
  }

  /**
   * Apply exactly what the preview showed.
   *
   * Gated on the run's kind, not on having previewed it. These three routes
   * once carried nothing but the staff guard, so anyone signed in could apply
   * an addresses import an Administrator had previewed, or a price sheet, or
   * read the rows of either. The permission a kind needs does not change
   * between previewing it and applying it.
   */
  @Post("runs/:runId/confirm")
  @HttpCode(HttpStatus.OK)
  async confirm(
    @ActingStaff() staff: StaffContext,
    @Param("runId") runId: string,
  ) {
    authorise(staff, await this.imports.kindOf(runId));

    return this.imports.confirm(runId, staff);
  }

  @Post("runs/:runId/discard")
  @HttpCode(HttpStatus.OK)
  async discard(
    @ActingStaff() staff: StaffContext,
    @Param("runId") runId: string,
  ) {
    authorise(staff, await this.imports.kindOf(runId));

    return this.imports.discard(runId);
  }

  /** The rows a preview produced, including the ones to fix and re-upload. */
  @Get("runs/:runId/rows")
  async rows(
    @ActingStaff() staff: StaffContext,
    @Param("runId") runId: string,
  ) {
    authorise(staff, await this.imports.kindOf(runId));

    return this.imports.rows(runId);
  }

  /** Import history: file name, who, when and the result. */
  @Get("history")
  async history(@Query("kind") kind?: string) {
    const parsed = kind ? importKindSchema.safeParse(kind) : null;

    return this.imports.history(parsed?.success ? parsed.data : undefined);
  }

  /** The columns an import expects, for the downloadable template. */
  @Get(":kind/template")
  async template(
    @ActingStaff() staff: StaffContext,
    @Param("kind", zodPipe(importKindSchema)) kind: ImportKind,
  ) {
    authorise(staff, kind);

    const importer = this.imports.importerFor(kind);
    return importer.template;
  }
}

/**
 * The tab-to-client mapping, which rides along as a form field because the
 * request is multipart. Previewing again with a corrected mapping is cheap:
 * nothing was saved the first time.
 */
function parseMapping(raw: string | undefined) {
  if (!raw) return {};

  try {
    return priceSheetMappingSchema.parse(JSON.parse(raw));
  } catch {
    throw new BadRequestException({
      code: "invalid_request",
      message: "The tab mapping was not readable.",
    });
  }
}

function authorise(staff: StaffContext, kind: ImportKind): void {
  if (kind === "addresses") {
    requireAddressAdministrator(staff);
    return;
  }

  if (kind === "photos") {
    // Rejected further in with a message pointing at the right route; the
    // permission is the catalogue's either way.
    requirePermission(staff, "manageProducts");
    return;
  }

  requirePermission(staff, PERMISSION[kind]);
}
