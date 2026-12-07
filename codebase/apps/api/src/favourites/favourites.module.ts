import { Module } from "@nestjs/common";
import { FavouritesService } from "./favourites.service.js";

/**
 * A client's favourite products. Its own module so MeModule can use the one
 * write without being handed PrismaService, the same way it uses
 * DevicesService.
 */
@Module({
  providers: [FavouritesService],
  exports: [FavouritesService],
})
export class FavouritesModule {}
