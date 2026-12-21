// Telegram Bot API (kutubxonasiz, fetch). Token logga yoki xato matniga chiqmaydi.

export class TelegramError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "TelegramError";
    this.code = code; // Telegram error_code (403 = foydalanuvchi botni bloklagan)
  }
}

export function createTelegramClient(token = process.env.TELEGRAM_BOT_TOKEN, fetchImpl = globalThis.fetch) {
  if (!token) return consoleClient();
  const base = `https://api.telegram.org/bot${token}`;

  async function call(method, payload = {}) {
    let res;
    try {
      res = await fetchImpl(`${base}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new TelegramError(`Telegram bilan aloqa yo'q (${method})`, 0);
    }
    const data = await res.json().catch(() => null);
    if (!data?.ok) throw new TelegramError(data?.description || `Telegram ${method} xatosi`, data?.error_code || res.status);
    return data.result;
  }

  return {
    enabled: true,
    sendMessage: (chatId, text) =>
      call("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    getUpdates: (offset, timeout = 25) => call("getUpdates", { offset, timeout, allowed_updates: ["message"] }),
    getMe: () => call("getMe"),
    setWebhook: (url, secret) => call("setWebhook", { url, secret_token: secret || undefined, allowed_updates: ["message"] }),
    deleteWebhook: () => call("deleteWebhook"),
  };
}

// Token yo'q bo'lsa: xabarlar konsolga chiqadi, server ishlayveradi.
function consoleClient() {
  return {
    enabled: false,
    async sendMessage(chatId, text) {
      console.log(`\n[telegram -> ${chatId}]\n${text.replace(/<[^>]+>/g, "")}\n`);
      return { message_id: 0 };
    },
    async getUpdates() { return []; },
    async getMe() { return { username: process.env.TELEGRAM_BOT_USERNAME || "navbat_bot" }; },
    async setWebhook() { return true; },
    async deleteWebhook() { return true; },
  };
}
