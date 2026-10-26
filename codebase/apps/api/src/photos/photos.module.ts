import { Module } from "@nestjs/common";
import { MediaModule } from "../media/media.module.js";
import { PhotosController } from "./photos.controller.js";
import { PhotosService } from "./photos.service.js";

@Module({
  imports: [MediaModule],
  controllers: [PhotosController],
  providers: [PhotosService],
})
export class PhotosModule {}
