// Xabar matnlari (Telegram HTML parse_mode)

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

export const escapeHtml = (v) =>
  String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function tashkent(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent", month: "numeric", day: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(date));
  const get = (t) => parts.find((p) => p.type === t).value;
  return { day: Number(get("day")), month: Number(get("month")), hour: get("hour"), minute: get("minute") };
}

export const formatTime = (d) => { const p = tashkent(d); return `${p.hour}:${p.minute}`; };
export const formatDate = (d) => { const p = tashkent(d); return `${p.day}-${MONTHS[p.month - 1]}`; };
export const formatPrice = (price) =>
  `${String(Math.round(Number(price))).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so'm`;

const bookingLines = (b) => [
  `🏪 <b>${escapeHtml(b.business_name)}</b>`,
  `💇 ${escapeHtml(b.service_name)} — ${formatPrice(b.price)}`,
  `👤 Usta: ${escapeHtml(b.staff_name)}`,
  `🕒 ${formatDate(b.start_at)}, ${formatTime(b.start_at)}–${formatTime(b.end_at)}`,
];
const clientLine = (b) => `🙋 Mijoz: ${escapeHtml(b.client_name)}, ${escapeHtml(b.client_phone)}`;

export const newBookingMessage = (b) =>
  ["🆕 <b>Yangi bron!</b>", "", ...bookingLines(b), clientLine(b), "", `#bron${b.id}`].join("\n");

export function cancelledMessage(b, cancelledBy) {
  const who = cancelledBy === "owner" ? " (biznes tomonidan)" : cancelledBy === "client" ? " (mijoz tomonidan)" : "";
  return [`❌ <b>Bron bekor qilindi</b>${who}`, "", ...bookingLines(b), clientLine(b), "", `#bron${b.id}`].join("\n");
}

export const reminderMessage = (b) => [
  "⏰ <b>Eslatma: broningizga 1 soatdan kam qoldi</b>",
  "",
  ...bookingLines(b),
  b.business_address ? `📍 ${escapeHtml(b.business_address)}` : null,
  "",
  "Kechikmang! Bora olmasangiz, saytda bronni bekor qiling.",
].filter((l) => l !== null).join("\n");

export const BOT_TEXT = {
  welcome:
    "👋 <b>Navbat</b> botiga xush kelibsiz!\n\n" +
    "Bildirishnomalarni olish uchun saytda <b>Profil → Telegram</b> bo'limidan kod oling " +
    "va shu yerga <code>/start KOD</code> deb yuboring.",
  linked: (name, role) =>
    `✅ Ulandi, <b>${escapeHtml(name)}</b>!\n\n` +
    (role === "client"
      ? "Endi bron boshlanishidan 1 soat oldin shu yerga eslatma keladi."
      : "Endi yangi va bekor qilingan bronlar haqida shu yerga xabar keladi.") +
    "\n\nO'chirish uchun: /stop",
  badCode: "⚠️ Kod noto'g'ri yoki muddati o'tgan. Saytdan yangi kod oling.",
  stopped: "🔕 Bildirishnomalar o'chirildi. Qayta ulash uchun saytdan yangi kod oling.",
  notLinked: "Bu chat hech qaysi akkauntga ulanmagan.",
  help: "Buyruqlar:\n<code>/start KOD</code> — akkauntni ulash\n/stop — bildirishnomalarni o'chirish\n/help — yordam",
  test: (name) => `🔔 Test xabar. Salom, <b>${escapeHtml(name)}</b>! Bildirishnomalar ishlayapti.`,
  unlinkedFromSite: "🔕 Akkauntingiz saytdan uzildi. Bildirishnomalar endi kelmaydi.",
};
