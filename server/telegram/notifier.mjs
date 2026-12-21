// Bildirishnomalar: yangi bron va bekor qilish (egaga), eslatma (mijozga)
import { newBookingMessage, cancelledMessage, reminderMessage } from "./messages.mjs";

// bookings/services/staff/businesses jadvallari bron va biznes modullariniki
const BOOKING_SELECT = `
  SELECT b.id, b.client_id, b.start_at, b.end_at, b.status,
         s.name AS service_name, s.price,
         st.name AS staff_name,
         bz.name AS business_name, bz.address AS business_address, bz.owner_id,
         c.full_name AS client_name, c.phone AS client_phone
  FROM bookings b
  JOIN services s    ON s.id = b.service_id
  JOIN staff st      ON st.id = b.staff_id
  JOIN businesses bz ON bz.id = st.business_id
  JOIN users c       ON c.id = b.client_id`;

export function createNotifier({ db, telegram, links, minutesBefore = 60 }) {
  async function getBooking(bookingId) {
    const { rows } = await db.query(`${BOOKING_SELECT} WHERE b.id = $1`, [bookingId]);
    return rows[0] || null;
  }

  async function chatOf(userId) {
    const { rows } = await db.query(
      "SELECT chat_id FROM telegram_links WHERE user_id = $1 AND chat_id IS NOT NULL", [userId]);
    return rows[0]?.chat_id ?? null;
  }

  // Foydalanuvchi botni bloklagan bo'lsa (403) — bog'lanishni o'chiramiz
  async function send(chatId, text) {
    try {
      await telegram.sendMessage(chatId, text);
      return { sent: true };
    } catch (err) {
      if (err.code === 403) {
        await links.unlinkChat(chatId);
        console.warn(`[telegram] chat ${chatId} botni bloklagan — uzildi`);
        return { sent: false, reason: "bot_blocked" };
      }
      console.error(`[telegram] yuborilmadi: ${err.message}`);
      return { sent: false, reason: "telegram_error" };
    }
  }

  async function notifyOwner(bookingOrId, makeText) {
    const b = typeof bookingOrId === "object" ? bookingOrId : await getBooking(bookingOrId);
    if (!b) return { sent: false, reason: "booking_not_found" };
    const chatId = await chatOf(b.owner_id);
    if (!chatId) return { sent: false, reason: "owner_not_linked" };
    return send(chatId, makeText(b));
  }

  return {
    getBooking,
    notifyBookingCreated: (booking) => notifyOwner(booking, newBookingMessage),
    notifyBookingCancelled: (booking, cancelledBy) => notifyOwner(booking, (b) => cancelledMessage(b, cancelledBy)),

    // Cron har daqiqada chaqiradi: boshlanishiga <= minutesBefore qolgan, eslatma ketmagan faol bronlar
    async sendDueReminders(now = new Date()) {
      const until = new Date(now.getTime() + minutesBefore * 60000);
      const { rows } = await db.query(
        `${BOOKING_SELECT}
         JOIN telegram_links tl ON tl.user_id = b.client_id
         LEFT JOIN booking_reminders r ON r.booking_id = b.id
         WHERE b.status IN ('pending', 'confirmed')
           AND b.start_at > $1 AND b.start_at <= $2
           AND tl.chat_id IS NOT NULL
           AND r.booking_id IS NULL
         ORDER BY b.start_at`,
        [now, until],
      );

      let sent = 0;
      for (const b of rows) {
        // Avval "band qilamiz": ikkita server bo'lsa ham bitta xabar ketadi
        const claim = await db.query(
          `INSERT INTO booking_reminders (booking_id, sent_at) VALUES ($1, $2)
           ON CONFLICT (booking_id) DO NOTHING RETURNING booking_id`,
          [b.id, now],
        );
        if (!claim.rows.length) continue;

        const chatId = await chatOf(b.client_id);
        const result = chatId ? await send(chatId, reminderMessage(b)) : { sent: false, reason: "telegram_error" };
        if (result.sent) sent++;
        // vaqtinchalik xato — keyingi daqiqada qayta urinish uchun belgini olib tashlaymiz
        else if (result.reason === "telegram_error") await db.query("DELETE FROM booking_reminders WHERE booking_id = $1", [b.id]);
      }
      return { checked: rows.length, sent };
    },
  };
}
