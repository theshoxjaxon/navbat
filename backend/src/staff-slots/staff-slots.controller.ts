import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from "@nestjs/common";
import { DevelopmentAuthGuard } from "../auth/development-auth.guard";
import { StaffSlotsQueryDto } from "./staff-slots.dto";
import { StaffSlotsService } from "./staff-slots.service";

@Controller("staff")
@UseGuards(DevelopmentAuthGuard)
export class StaffSlotsController {
  constructor(private readonly staffSlots: StaffSlotsService) {}

  @Get(":id/slots")
  getSlots(
    @Param("id", new ParseIntPipe({ errorHttpStatusCode: 400 })) staffId: number,
    @Query() query: StaffSlotsQueryDto,
  ) {
    if (staffId < 1) {
      throw new BadRequestException("ID сотрудника должен быть положительным числом.");
    }

    return this.staffSlots.getAvailableSlots(staffId, query.date, query.serviceId);
  }
}
