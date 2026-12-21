import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { Pool } from "pg";
import { PG_POOL } from "../database/database.module";
import { calculateAvailableSlots } from "./calculate-available-slots";

type ScheduleRow = {
  is_working_day: boolean;
  opens_at: string | null;
  closes_at: string | null;
  slot_interval_minutes: number | null;
};

type BookingRow = {
  start_time: number;
  end_time: number;
  status: string;
};

@Injectable()
export class StaffSlotsService {
  constructor(@Inject(PG_POOL) private readonly database: Pool) {}

  async getAvailableSlots(staffId: number, date: string, serviceId: number) {
    const staffResult = await this.database.query(
      "SELECT id FROM staff WHERE id = $1 AND is_active = TRUE",
      [staffId],
    );
    if (staffResult.rowCount === 0) {
      throw new NotFoundException("Сотрудник не найден.");
    }

    const serviceResult = await this.database.query<{ duration_minutes: number }>(
      `SELECT services.duration_minutes
       FROM services
       INNER JOIN staff_services ON staff_services.service_id = services.id
       WHERE services.id = $1
         AND staff_services.staff_id = $2
         AND services.is_active = TRUE`,
      [serviceId, staffId],
    );
    const service = serviceResult.rows[0];
    if (!service) {
      throw new NotFoundException("Услуга не найдена у этого сотрудника.");
    }

    const dayOfWeek = new Date(`${date}T12:00:00.000Z`).getUTCDay();
    const exceptionResult = await this.database.query<ScheduleRow>(
      `SELECT is_working_day,
              to_char(opens_at, 'HH24:MI') AS opens_at,
              to_char(closes_at, 'HH24:MI') AS closes_at,
              slot_interval_minutes
       FROM staff_schedule_exceptions
       WHERE staff_id = $1 AND work_date = $2::date`,
      [staffId, date],
    );

    let schedule = exceptionResult.rows[0];
    if (!schedule) {
      const weeklyResult = await this.database.query<ScheduleRow>(
        `SELECT TRUE AS is_working_day,
                to_char(opens_at, 'HH24:MI') AS opens_at,
                to_char(closes_at, 'HH24:MI') AS closes_at,
                slot_interval_minutes
         FROM staff_working_hours
         WHERE staff_id = $1 AND day_of_week = $2`,
        [staffId, dayOfWeek],
      );
      schedule = weeklyResult.rows[0];
    }

    if (!schedule?.is_working_day || !schedule.opens_at || !schedule.closes_at) {
      return [];
    }

    const bookingsResult = await this.database.query<BookingRow>(
      `SELECT
         FLOOR(EXTRACT(EPOCH FROM (
           (GREATEST(bookings.start_at, bounds.day_start) AT TIME ZONE 'Asia/Tashkent')
           - bounds.local_start
         )) / 60)::int AS start_time,
         CEIL(EXTRACT(EPOCH FROM (
           (LEAST(bookings.end_at, bounds.day_end) AT TIME ZONE 'Asia/Tashkent')
           - bounds.local_start
         )) / 60)::int AS end_time,
         bookings.status
       FROM bookings
       CROSS JOIN (
         SELECT
           $2::date::timestamp AS local_start,
           ($2::date::timestamp AT TIME ZONE 'Asia/Tashkent') AS day_start,
           (($2::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Tashkent') AS day_end
       ) AS bounds
       WHERE bookings.staff_id = $1
         AND bookings.status IN ('pending', 'confirmed', 'in_progress')
         AND bookings.start_at < bounds.day_end
         AND bookings.end_at > bounds.day_start`,
      [staffId, date],
    );

    const slotIntervalMinutes =
      schedule.slot_interval_minutes ??
      Number(process.env.SLOT_INTERVAL_MINUTES ?? 30);
    if (!Number.isInteger(slotIntervalMinutes) || slotIntervalMinutes <= 0) {
      throw new InternalServerErrorException(
       "Некорректно настроен интервал свободных слотов.",
      );
    }

    return calculateAvailableSlots({
      date,
      workStart: schedule.opens_at,
      workEnd: schedule.closes_at,
      durationMinutes: service.duration_minutes,
      now: new Date(),
      slotIntervalMinutes,
      bookings: bookingsResult.rows.map((booking) => ({
        startTime: this.minuteToTime(booking.start_time),
        endTime: this.minuteToTime(booking.end_time),
        status: booking.status,
      })),
    });
  }

  private minuteToTime(minutes: number) {
    const hours = Math.floor(minutes / 60).toString().padStart(2, "0");
    const remaining = (minutes % 60).toString().padStart(2, "0");
    return `${hours}:${remaining}`;
  }
}
