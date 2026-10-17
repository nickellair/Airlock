import { Module } from "@nestjs/common";
import { ImportsModule } from "../imports/imports.module.js";
import { ExportsController } from "./exports.controller.js";

/**
 * Exports lean on the importers for their columns, so the round trip the spec
 * promises — export, edit in Excel, import back — holds by construction.
 */
@Module({
  imports: [ImportsModule],
  controllers: [ExportsController],
})
export class ExportsModule {}
