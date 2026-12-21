import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { StaffSlotsModule } from "./staff-slots/staff-slots.module";

@Module({
  imports: [DatabaseModule, StaffSlotsModule],
})
export class AppModule {}
