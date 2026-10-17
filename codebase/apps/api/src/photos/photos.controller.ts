import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import {
  photoConfirmSchema,
  photoRecropSchema,
  type PhotoConfirmInput,
  type PhotoRecropInput,
} from "@app/contracts";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../common/staff/staff.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { PhotoStorage } from "../media/photo-storage.js";
import { PhotosService, type UploadedPhoto } from "./photos.service.js";

/** Enough for a large drop: 200 photos at up to 12 MB each. */
const MAX_FILES = 200;
const MAX_FILE_BYTES = 12 * 1024 * 1024;

@Controller()
export class PhotosController {
  constructor(
    private readonly photos: PhotosService,
    private readonly storage: PhotoStorage,
  ) {}

  /**
   * Drop many photos at once, matched by file name to a product code.
   *
   * Nothing is linked to a product yet: the files are stored and sorted, and
   * confirm decides which ones become a product's photo.
   */
  @Post("photos/preview")
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffGuard)
  @UseInterceptors(
    FilesInterceptor("files", MAX_FILES, { limits: { fileSize: MAX_FILE_BYTES } }),
  )
  async preview(
    @ActingStaff() staff: StaffContext,
    @UploadedFiles() files: UploadedPhoto[] | undefined,
  ) {
    requirePermission(staff, "manageProducts");

    if (!files || files.length === 0) {
      throw new BadRequestException({
        code: "invalid_request",
        message: "Choose some photos to upload.",
      });
    }

    return this.photos.preview(files, staff);
  }

  /** Move the square to a different part of the original photo. */
  @Post("photos/:runId/recrop")
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffGuard)
  async recrop(
    @ActingStaff() staff: StaffContext,
    @Param("runId") runId: string,
    @Body(zodPipe(photoRecropSchema)) body: PhotoRecropInput,
  ) {
    requirePermission(staff, "manageProducts");

    return this.photos.recrop(runId, body);
  }

  @Post("photos/:runId/confirm")
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffGuard)
  async confirm(
    @ActingStaff() staff: StaffContext,
    @Param("runId") runId: string,
    @Body(zodPipe(photoConfirmSchema)) body: PhotoConfirmInput,
  ) {
    requirePermission(staff, "manageProducts");

    return this.photos.confirm(runId, body);
  }

  /**
   * Serve a stored photo.
   *
   * Deliberately not behind the staff guard: these are product pictures, the
   * customer app renders them too, and the key is a hash nobody can guess.
   * Cached hard because the key changes whenever the bytes do — a replaced
   * photo is a new URL, so nothing stale is ever served.
   */
  @Get("media/products/*key")
  @Header("cache-control", "public, max-age=31536000, immutable")
  async file(@Param("key") key: string[], @Res() response: Response) {
    const data = await this.storage.read(key.join("/"));

    if (!data) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such photo.",
      });
    }

    response.setHeader("content-type", "image/webp").send(data);
  }
}
