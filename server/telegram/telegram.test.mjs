// Unit test: pg-mem (xotiradagi PostgreSQL) + soxta Telegram, haqiqiy DB kerak emas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newDb } from "pg-mem";
import { createLinksRepo } from "./links.mjs";
import { createNotifier } from "./notifier.mjs";
import { createBot } from "./bot.mjs";
import { TelegramError } from "./client.mjs";

const NOW = new Date("2026-12-21T10:00:00Z");
const at = (min) => new Date(NOW.getTime() + min * 60000);
const migration = (f) => readFileSync(new URL(`../migrations/${f}`, import.meta.url), "utf8");

// Biznes/bron modullari hali yo'q — faqat test uchun minimal jadvallar
const OTHER_MODULES = `
  CREATE TABLE businesses (id SERIAL PRIMARY KEY, owner_id INTEGER NOT NULL, name TEXT NOT NULL, address TEXT);
  CREATE TABLE services (id SERIAL PRIMARY KEY, business_id INTEGER NOT NULL, name TEXT NOT NULL, price NUMERIC NOT NULL);
  CREATE TABLE staff (id SERIAL PRIMARY KEY, business_id INTEGER NOT NULL, name TEXT NOT NULL);
  CREATE TABLE bookings (id SERIAL PRIMARY KEY, client_id INTEGER NOT NULL, staff_id INTEGER NOT NULL,
    service_id INTEGER NOT NULL, start_at TIMESTAMPTZ NOT NULL, end_at TIMESTAMPTZ NOT NULL, status TEXT NOT NULL);`;

async function setup() {
  const mem = newDb();
  mem.public.none(migration("001_create_users.sql"));
  mem.public.none(OTHER_MODULES);
  mem.public.none(migration("011_telegram.sql"));
  const { Pool } = mem.adapters.createPg();
  const db = new Pool();
  await db.query(`INSERT INTO users (full_name, phone, password_hash, role) VALUES
    ('Aziz Egasi', '+998901112233', 'x', 'owner'), ('Dilnoza <Mijoz>', '+998935556677', 'x', 'client')`);
  await db.query("INSERT INTO businesses (owner_id, name, address) VALUES (1, 'Barber Chilonzor', 'Chilonzor 9')");
  await db.query("INSERT INTO services (business_id, name, price) VALUES (1, 'Soch olish', 50000)");
  await db.query("INSERT INTO staff (business_id, name) VALUES (1, 'Jasur usta')");
  // 1: 50 daqiqadan keyin, 2: ertaga, 3: 30 daqiqadan keyin lekin bekor qilingan
  await db.query(`INSERT INTO bookings (client_id, staff_id, service_id, start_at, end_at, status) VALUES
    (2,1,1,$1,$2,'confirmed'), (2,1,1,$3,$4,'pending'), (2,1,1,$5,$6,'cancelled')`,
  [at(50), at(80), at(1440), at(1470), at(30), at(60)]);

  const sent = [];
  let fail = null;
  const telegram = {
    async sendMessage(chatId, text) {
      if (fail !== null) throw new TelegramError("x", fail);
      sent.push({ chatId: String(chatId), text });
    },
  };
  const links = createLinksRepo(db);
  const bot = createBot({ telegram, links });
  return {
    links, sent,
    notifier: createNotifier({ db, telegram, links }),
    start: (chatId, text) => bot.handleUpdate({ update_id: 1, message: { text, chat: { id: chatId, type: "private" } } }),
    setFail: (c) => { fail = c; },
    link: async (userId, chatId) => links.linkByCode((await links.createCode(userId)).link_code, chatId),
  };
}

test("/start <kod> chat_id ni saqlaydi, kod bir martalik", async () => {
  const t = await setup();
  const { link_code } = await t.links.createCode(1);
  await t.start(111, `/start ${link_code}`);
  assert.equal(String((await t.links.getByUser(1)).chat_id), "111");
  assert.match(t.sent[0].text, /Ulandi/);
  await t.start(222, `/start ${link_code}`);
  assert.match(t.sent[1].text, /noto'g'ri/);
});

test("muddati o'tgan kod ishlamaydi", async () => {
  const t = await setup();
  const { link_code } = await t.links.createCode(1, new Date(Date.now() - 16 * 60000));
  assert.equal(await t.links.linkByCode(link_code, 111), null);
});

test("yangi bron va bekor qilish egaga boradi", async () => {
  const t = await setup();
  assert.deepEqual(await t.notifier.notifyBookingCreated(1), { sent: false, reason: "owner_not_linked" });
  await t.link(1, 111);
  assert.deepEqual(await t.notifier.notifyBookingCreated(1), { sent: true });
  assert.match(t.sent[0].text, /Yangi bron/);
  assert.match(t.sent[0].text, /Dilnoza &lt;Mijoz&gt;/); // HTML escape
  await t.notifier.notifyBookingCancelled(1, "client");
  assert.match(t.sent[1].text, /bekor qilindi.*mijoz tomonidan/);
});

test("eslatma: faqat 1 soat ichidagi faol bronga, bir marta", async () => {
  const t = await setup();
  await t.link(2, 222);
  assert.deepEqual(await t.notifier.sendDueReminders(NOW), { checked: 1, sent: 1 });
  assert.equal(t.sent[0].chatId, "222");
  assert.match(t.sent[0].text, /Eslatma/);
  assert.deepEqual(await t.notifier.sendDueReminders(NOW), { checked: 0, sent: 0 });
});

test("eslatma: vaqtinchalik xatoda qayta urinadi, bloklasa uziladi", async () => {
  const t = await setup();
  await t.link(2, 222);
  t.setFail(500);
  assert.equal((await t.notifier.sendDueReminders(NOW)).sent, 0);
  t.setFail(null);
  assert.equal((await t.notifier.sendDueReminders(NOW)).sent, 1);

  const t2 = await setup();
  await t2.link(2, 222);
  t2.setFail(403);
  await t2.notifier.sendDueReminders(NOW);
  assert.equal((await t2.links.getByUser(2)).chat_id, null);
});
