// telegram_links jadvali: bir martalik kod -> botga /start <kod> -> chat_id saqlanadi
import crypto from "node:crypto";

export const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 0/O, 1/I yo'q — adashmaslik uchun
export const CODE_LENGTH = 8;
export const CODE_TTL_MIN = 15;

export function generateCode() {
  let code = "";
  for (const b of crypto.randomBytes(CODE_LENGTH)) code += ALPHABET[b % ALPHABET.length];
  return code;
}

export function createLinksRepo(db) {
  async function getByUser(userId) {
    const { rows } = await db.query(
      `SELECT tl.user_id, tl.chat_id, tl.linked_at, u.full_name, u.role
       FROM telegram_links tl JOIN users u ON u.id = tl.user_id
       WHERE tl.user_id = $1`,
      [userId],
    );
    return rows[0] || null;
  }

  return {
    getByUser,

    // Foydalanuvchi topilmasa null
    async createCode(userId, now = new Date()) {
      const user = await db.query("SELECT id FROM users WHERE id = $1", [userId]);
      if (!user.rows.length) return null;
      const expiresAt = new Date(now.getTime() + CODE_TTL_MIN * 60000);
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const { rows } = await db.query(
            `INSERT INTO telegram_links (user_id, link_code, code_expires_at)
             VALUES ($1, $2, $3)
             ON CONFLICT (user_id) DO UPDATE
               SET link_code = EXCLUDED.link_code, code_expires_at = EXCLUDED.code_expires_at
             RETURNING link_code, code_expires_at, chat_id`,
            [userId, generateCode(), expiresAt],
          );
          return rows[0];
        } catch (err) {
          // link_code UNIQUE to'qnashuvi (juda kam ehtimol) — qayta urinamiz
          if (err.code === "23505" && String(err.detail || err.message).includes("link_code")) continue;
          throw err;
        }
      }
      throw new Error("Kod yaratib bo'lmadi");
    },

    // Kod to'g'ri va muddati o'tmagan bo'lsa chat_id saqlanadi, kod o'chiriladi
    async linkByCode(code, chatId, now = new Date()) {
      const { rows } = await db.query(
        `UPDATE telegram_links
         SET chat_id = $1, linked_at = $2, link_code = NULL, code_expires_at = NULL
         WHERE link_code = $3 AND code_expires_at > $2
         RETURNING user_id`,
        [chatId, now, code],
      );
      return rows[0] ? getByUser(rows[0].user_id) : null;
    },

    async unlinkUser(userId) {
      const { rows } = await db.query(
        `UPDATE telegram_links SET chat_id = NULL, linked_at = NULL
         WHERE user_id = $1 AND chat_id IS NOT NULL RETURNING user_id`,
        [userId],
      );
      return rows.length > 0;
    },

    async unlinkChat(chatId) {
      const { rows } = await db.query(
        "UPDATE telegram_links SET chat_id = NULL, linked_at = NULL WHERE chat_id = $1 RETURNING user_id",
        [chatId],
      );
      return rows.length > 0;
    },
  };
}
