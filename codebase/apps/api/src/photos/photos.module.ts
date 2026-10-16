import { Module } from "@nestjs/common";
import { StaffModule } from "../common/staff/staff.module.js";
import { PhotoStorage } from "../media/photo-storage.js";
import { PhotosController } from "./photos.controller.js";
import { PhotosService } from "./photos.service.js";

@Module({
  imports: [StaffModule],
  controllers: [PhotosController],
  providers: [PhotosService, PhotoStorage],
})
export class PhotosModule {}
