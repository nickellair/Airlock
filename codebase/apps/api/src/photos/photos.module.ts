import { Module } from "@nestjs/common";
import { PhotoStorage } from "../media/photo-storage.js";
import { PhotosController } from "./photos.controller.js";
import { PhotosService } from "./photos.service.js";

@Module({
    controllers: [PhotosController],
  providers: [PhotosService, PhotoStorage],
})
export class PhotosModule {}
