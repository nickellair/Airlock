import { Module } from "@nestjs/common";
import { ClientsModule } from "../clients/clients.module.js";
import { CatalogueController } from "./catalogue.controller.js";
import { ProductsRepository } from "./products.repository.js";
import { ProductsService } from "./products.service.js";

@Module({
  // The client-access route answers a question about the approved range, which
  // the clients repository owns.
  imports: [ClientsModule],
  controllers: [CatalogueController],
  providers: [ProductsRepository, ProductsService],
  exports: [ProductsRepository],
})
export class CatalogueModule {}
