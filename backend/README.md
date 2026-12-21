# Расчёт свободных слотов

NestJS API для расписания сотрудников Navbat. Даты и время интерпретируются в часовом поясе `Asia/Tashkent`.

## Запуск

Нужны Node.js 20+, npm и PostgreSQL. Из папки `backend` скопируйте `.env.example` в `.env`, задайте `DATABASE_URL`, затем установите зависимости и примените SQL-миграцию:

```bash
npm install
psql "$DATABASE_URL" -f migrations/001_staff_slots.sql
npm run start:dev
```

Для Windows PowerShell используйте `psql $env:DATABASE_URL -f migrations/001_staff_slots.sql`.
В `.env` фронтенда задайте `NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api`.
В development при включённом `MOCK_AUTH_ENABLED=true` guard использует пользователя
`{ id: 1, role: 'owner' }`. Mock-авторизация автоматически отключена в production.

## API

```http
GET /api/staff/1/slots?date=2026-12-22&serviceId=3
```

Успешный ответ — массив локального времени: `["10:00", "10:30", "11:00"]`.
Для смен используются `staff_working_hours` и приоритетные исключения
`staff_schedule_exceptions`; услуга должна быть связана с сотрудником через
`staff_services`. Брони со статусами `pending`, `confirmed` и `in_progress`
блокируют пересекающиеся слоты. Отменённые и завершённые брони не учитываются.

HTTP-статусы: `200` — слоты (включая пустой массив для выходного), `400` —
некорректные параметры, `401` — нет пользователя при выключенном mock-auth,
`403` — недопустимая роль, `404` — сотрудник или услуга не найдены. GET расчёта
не создаёт бронь и не выдаёт `409`; конфликт относится к будущей операции записи.

Добавить данные можно обычными INSERT-запросами, например:

```sql
INSERT INTO staff (id, full_name) VALUES (1, 'Shoxrux Yigitaliyev');
INSERT INTO services (id, name, duration_minutes) VALUES (3, 'Стрижка', 60);
INSERT INTO staff_services (staff_id, service_id) VALUES (1, 3);
INSERT INTO staff_working_hours (staff_id, day_of_week, opens_at, closes_at)
VALUES (1, 1, '09:00', '18:00');
```

`day_of_week`: `0` — воскресенье, `1` — понедельник, ..., `6` — суббота.

## Проверки

```bash
npm test
npm run build
```

Postman collection: `postman/staff-slots.postman_collection.json`. Для ошибок
`401` и `403` отключите `MOCK_AUTH_ENABLED` и передайте/смоделируйте пользователя
с запрещённой ролью соответственно.
