// Modul 11: Telegram bildirishnomalar.
//
// Bron moduli shunchaki chaqiradi (xato bo'lsa ham bron to'xtamaydi):
//   import { notifyBookingCreated, notifyBookingCancelled } from "../telegram/index.mjs";
//   await notifyBookingCreated(booking.id);
//   await notifyBookingCancelled(booking.id, "client"); // yoki "owner"
import crypto from "node:crypto";
import { Router } from "express";
import cron from "node-cron";
import { pool } from "../db.mjs";
import { authRequired } from "../auth/middleware.mjs";
import { createTelegramClient } from "./client.mjs";
import { createLinksRepo } from "./links.mjs";
import { createNotifier } from "./notifier.mjs";
import { createBot } from "./bot.mjs";
import { BOT_TEXT } from "./messages.mjs";

const client = createTelegramClient();
const links = createLinksRepo(pool);
const notifier = createNotifier({
  db: pool, telegram: client, links, minutesBefore: Number(process.env.REMINDER_MINUTES_BEFORE) || 60,
});
const bot = createBot({ telegram: client, links });

let username = process.env.TELEGRAM_BOT_USERNAME || "";
async function getBotUsername() {
  if (!username) username = await client.getMe().then((m) => m.username, () => "");
  return username || "navbat_bot";
}

const safe = (p) => p.catch((err) => {
  console.error("[telegram]", err.message);
  return { sent: false, reason: "error" };
});
export const notifyBookingCreated = (bookingId) => safe(notifier.notifyBookingCreated(bookingId));
export const notifyBookingCancelled = (bookingId, cancelledBy) => safe(notifier.notifyBookingCancelled(bookingId, cancelledBy));

const safeEqual = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const telegramRouter = Router();

// Telegram webhook (WEBHOOK_URL rejimida). Auth — maxfiy header.
telegramRouter.post("/webhook", async (req, res) => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || !safeEqual(req.get("x-telegram-bot-api-secret-token") || "", secret))
    return res.status(401).json({ error: "Ruxsat yo'q" });
  await bot.handleUpdate(req.body).catch((err) => console.error("[webhook]", err.message));
  res.sendStatus(200); // Telegram qayta yubormasligi uchun doim 200
});

telegramRouter.use(authRequired);

// Bir martalik ulash kodi + deep link (t.me/bot?start=KOD)
telegramRouter.post("/link-code", async (req, res) => {
  const row = await links.createCode(req.user.id);
  if (!row) return res.status(404).json({ error: "Foydalanuvchi topilmadi" });
  const name = await getBotUsername();
  res.status(201).json({
    code: row.link_code,
    expiresAt: row.code_expires_at,
    botUsername: name,
    deepLink: `https://t.me/${name}?start=${row.link_code}`,
    alreadyLinked: row.chat_id !== null,
  });
});

telegramRouter.get("/status", async (req, res) => {
  const link = await links.getByUser(req.user.id);
  res.json({ linked: Boolean(link?.chat_id), linkedAt: link?.linked_at ?? null, botUsername: await getBotUsername() });
});

telegramRouter.delete("/link", async (req, res) => {
  const link = await links.getByUser(req.user.id);
  if (!link?.chat_id || !(await links.unlinkUser(req.user.id)))
    return res.status(404).json({ error: "Telegram ulanmagan" });
  client.sendMessage(link.chat_id, BOT_TEXT.unlinkedFromSite).catch(() => {});
  res.json({ message: "Telegram uzildi" });
});

telegramRouter.post("/test", async (req, res) => {
  const link = await links.getByUser(req.user.id);
  if (!link?.chat_id) return res.status(409).json({ error: "Avval Telegram'ni ulang" });
  try {
    await client.sendMessage(link.chat_id, BOT_TEXT.test(link.full_name));
    res.json({ message: "Test xabar yuborildi" });
  } catch (err) {
    if (err.code === 403) {
      await links.unlinkUser(req.user.id);
      return res.status(409).json({ error: "Bot bloklangan. Qayta ulang" });
    }
    res.status(502).json({ error: "Telegram'ga yuborib bo'lmadi" });
  }
});

// Server ishga tushganda (server/index.mjs): eslatma cron'i + bot
export async function startTelegram() {
  let busy = false;
  cron.schedule(process.env.REMINDER_CRON || "* * * * *", async () => {
    if (busy) return; // oldingi tekshiruv tugamagan bo'lsa o'tkazib yuboramiz
    busy = true;
    try {
      const { sent } = await notifier.sendDueReminders();
      if (sent) console.log(`[cron] ${sent} ta eslatma yuborildi`);
    } catch (err) {
      console.error("[cron] eslatma xatosi:", err.message);
    } finally {
      busy = false;
    }
  });

  if (!client.enabled) return console.log("[telegram] TELEGRAM_BOT_TOKEN yo'q — xabarlar konsolga chiqariladi");
  try {
    if (process.env.WEBHOOK_URL) {
      await client.setWebhook(process.env.WEBHOOK_URL, process.env.TELEGRAM_WEBHOOK_SECRET);
      console.log("[telegram] webhook o'rnatildi");
    } else {
      await client.deleteWebhook().catch(() => {});
      bot.startPolling();
    }
  } catch (err) {
    console.error("[telegram] bot ishga tushmadi:", err.message);
  }
}
