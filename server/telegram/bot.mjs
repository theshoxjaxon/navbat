// Botga kelgan xabarlar: /start <kod>, /stop, /help. Webhook yoki long polling.
import { ALPHABET, CODE_LENGTH } from "./links.mjs";
import { BOT_TEXT } from "./messages.mjs";

const CODE_RE = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);

export function createBot({ telegram, links }) {
  const reply = (chatId, text) =>
    telegram.sendMessage(chatId, text).catch((err) => console.error(`[bot] javob yuborilmadi: ${err.message}`));

  async function tryLink(chatId, rawCode) {
    const code = rawCode.trim().toUpperCase();
    const user = CODE_RE.test(code) ? await links.linkByCode(code, chatId) : null;
    await reply(chatId, user ? BOT_TEXT.linked(user.full_name, user.role) : BOT_TEXT.badCode);
    return user;
  }

  async function handleUpdate(update) {
    const msg = update?.message;
    if (!msg || typeof msg.text !== "string" || msg.chat?.type !== "private") return;
    const chatId = msg.chat.id;
    const text = msg.text.trim();

    const start = text.match(/^\/start(?:@\w+)?(?:\s+(\S+))?$/i);
    if (start) return start[1] ? tryLink(chatId, start[1]) : reply(chatId, BOT_TEXT.welcome);

    if (/^\/stop(?:@\w+)?$/i.test(text))
      return reply(chatId, (await links.unlinkChat(chatId)) ? BOT_TEXT.stopped : BOT_TEXT.notLinked);

    // Kodni /start'siz yuborsa ham qabul qilamiz
    if (CODE_RE.test(text.toUpperCase())) return tryLink(chatId, text);

    return reply(chatId, BOT_TEXT.help);
  }

  let running = false;
  async function startPolling() {
    running = true;
    let offset;
    console.log("[bot] long polling boshlandi");
    while (running) {
      try {
        for (const u of await telegram.getUpdates(offset, 25)) {
          offset = u.update_id + 1;
          await handleUpdate(u).catch((err) => console.error(`[bot] update xatosi: ${err.message}`));
        }
      } catch (err) {
        console.error(`[bot] polling xatosi: ${err.message}`);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }

  return { handleUpdate, startPolling, stopPolling: () => { running = false; } };
}
