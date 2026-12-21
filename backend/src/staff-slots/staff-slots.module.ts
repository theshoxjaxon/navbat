import { Module } from "@nestjs/common";
import { DevelopmentAuthGuard } from "../auth/development-auth.guard";
import { DatabaseModule } from "../database/database.module";
import { StaffSlotsController } from "./staff-slots.controller";
import { StaffSlotsService } from "./staff-slots.service";

@Module({
  imports: [DatabaseModule],
  controllers: [StaffSlotsController],
  providers: [DevelopmentAuthGuard, StaffSlotsService],
})
export class StaffSlotsModule {}
