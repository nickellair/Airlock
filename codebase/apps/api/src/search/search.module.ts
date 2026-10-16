import { Module } from "@nestjs/common";
import { StaffModule } from "../common/staff/staff.module.js";
import { SearchController } from "./search.controller.js";
import { SearchService } from "./search.service.js";

@Module({
  imports: [StaffModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
