import { DEFAULT_STORE_ID } from "../tenant.js";

export const PLATFORM_TG_STORE_ID = "__platform__";

export const DEFAULT_TELEGRAM_CONFIG = {
  botToken: "",
  chatId: "",
  chatLabel: "",
  connectCode: "",
  enabled: false,
  dailyReportEnabled: true,
  dailyReportHour: 21,
  alertOnSaleDelete: true,
  alertOnReturn: true,
  alertOnBigDiscount: true,
  bigDiscountPercent: 15,
  alertOnProductDelete: true,
  alertOnAnyDelete: true,
  alertOnBranchActions: true,
  alertOnOperations: false,
  alertOnEverySale: false,
  lastDailyReportDate: "",
};

export const CONNECTED_KEYBOARD = {
  keyboard: [
    [{ text: "📊 Bugungi hisobot" }, { text: "📅 Kechagi / Haftalik" }],
    [{ text: "💰 Kassa va Foyda" }, { text: "🔍 Tovar qidirish" }],
    [{ text: "📦 Kam qolgan tovarlar" }, { text: "💳 Qarzlar" }],
    [{ text: "🛡 Nazorat / Smena" }, { text: "🔄 Filiallar holati" }],
    [{ text: "↩️ Vozvratlar" }, { text: "🏪 Boshqa do'kon ulash" }],
    [{ text: "💬 Adminga murojaat" }, { text: "❓ Yordam" }],
    [{ text: "🔓 Chiqish (Uzish)" }],
  ],
  resize_keyboard: true,
};

export const SUPPORT_MODE_KEYBOARD = {
  keyboard: [[{ text: "⬅️ Asosiy menyu" }]],
  resize_keyboard: true,
};

export const UNLINKED_REPLY_KEYBOARD = {
  keyboard: [[{ text: "💬 Adminga murojaat" }]],
  resize_keyboard: true,
};

export const UNLINKED_KEYBOARD = {
  inline_keyboard: [[{ text: "💬 Adminga murojaat", callback_data: "tg_support_start" }]],
};

export const REPORT_QUICK_INLINE = {
  inline_keyboard: [
    [
      { text: "📊 Bugungi", callback_data: "rep:today" },
      { text: "⬅️ Kechagi", callback_data: "rep:yesterday" },
      { text: "📅 7 kunlik", callback_data: "rep:weekly" },
    ],
    [
      { text: "🗓 30 kunlik", callback_data: "rep:monthly" },
      { text: "💰 Kassa tafsiloti", callback_data: "rep:cashbox" },
      { text: "🛡 Nazorat", callback_data: "rep:audit" },
    ],
  ],
};

export const BOT_COMMANDS = [
  { command: "start", description: "Botni ishga tushirish / asosiy menyu" },
  { command: "hisobot", description: "Bugungi sotuv, kassa va foyda hisoboti" },
  { command: "kecha", description: "Kechagi kunlik hisobot" },
  { command: "hafta", description: "Oxirgi 7 kunlik jamlanma hisobot" },
  { command: "oylik", description: "Oxirgi 30 kunlik oylik hisobot" },
  { command: "kassa", description: "Kassa va foyda tafsiloti" },
  { command: "qidir", description: "Tovar narxi va filial qoldig'ini qidirish" },
  { command: "ombor", description: "Kam qolgan va tugagan tovarlar" },
  { command: "qarzlar", description: "Qarzdor mijozlar ro'yxati" },
  { command: "nazorat", description: "Ochiq smenalar, kamomad va audit nazorati" },
  { command: "vozvrat", description: "Bugungi qaytarishlar (Vozvrat)" },
  { command: "filiallar", description: "Filiallar kesimidagi ombor qoldig'i" },
  { command: "yordam", description: "Bot buyruqlari bo'yicha yo'riqnoma" },
  { command: "murojaat", description: "Adminga savol yoki xatolik haqida yozish" },
  { command: "ulash", description: "Yana boshqa do'konni ulash" },
  { command: "uzish", description: "Do'konni botdan uzish" },
];

export const pollerState = { started: false, active: false };

export function maskBotToken(token) {
  if (!token || typeof token !== "string") return "";
  const t = token.trim();
  if (t.length <= 10) return "***";
  return `${t.slice(0, 6)}...${t.slice(-4)}`;
}

export function escapeTgHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function formatSomPlain(n) {
  return `${new Intl.NumberFormat("uz-UZ").format(Math.round(Number(n) || 0))} so'm`;
}

export function getTashkentDateTime(date = new Date()) {
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
  const tz = new Date(utcMs + 5 * 3600000);
  const y = tz.getFullYear();
  const m = String(tz.getMonth() + 1).padStart(2, "0");
  const d = String(tz.getDate()).padStart(2, "0");
  return {
    dateStr: `${y}-${m}-${d}`,
    hour: tz.getHours(),
    minute: tz.getMinutes(),
  };
}

export function getTashkentOffsetDateStr(daysOffset = 0) {
  const base = new Date(Date.now() + daysOffset * 86400000);
  return getTashkentDateTime(base).dateStr;
}

export function toTashkentDateStr(rawDate) {
  const raw = String(rawDate || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  return getTashkentDateTime(parsed).dateStr;
}

export function formatDisplayDate(dateStr) {
  const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(dateStr || "");
}

export function isTelegramTableMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("telegram_configs") ||
    msg.includes("telegram_logs")
  );
}

export function isSharedColsMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    msg.includes("connect_code") ||
    msg.includes("chat_label")
  );
}

export function isActivityColsMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    msg.includes("alert_on_any_delete") ||
    msg.includes("alert_on_branch_actions") ||
    msg.includes("alert_on_operations") ||
    msg.includes("alert_on_every_sale")
  );
}

export function toFeTelegramConfig(row, { maskToken = true } = {}) {
  const rawToken = row?.bot_token ?? row?.botToken ?? "";
  return {
    botToken: maskToken ? maskBotToken(rawToken) : rawToken,
    hasBotToken: Boolean(rawToken && rawToken.trim()),
    chatId: row?.chat_id ?? row?.chatId ?? "",
    chatLabel: row?.chat_label ?? row?.chatLabel ?? "",
    connectCode: row?.connect_code ?? row?.connectCode ?? "",
    enabled: Boolean(row?.enabled),
    dailyReportEnabled: (row?.daily_report_enabled ?? row?.dailyReportEnabled) !== false,
    dailyReportHour: Number(row?.daily_report_hour ?? row?.dailyReportHour ?? 21),
    alertOnSaleDelete: (row?.alert_on_sale_delete ?? row?.alertOnSaleDelete) !== false,
    alertOnReturn: (row?.alert_on_return ?? row?.alertOnReturn) !== false,
    alertOnBigDiscount: (row?.alert_on_big_discount ?? row?.alertOnBigDiscount) !== false,
    bigDiscountPercent: Number(row?.big_discount_percent ?? row?.bigDiscountPercent ?? 15),
    alertOnProductDelete: (row?.alert_on_product_delete ?? row?.alertOnProductDelete) !== false,
    alertOnAnyDelete: (row?.alert_on_any_delete ?? row?.alertOnAnyDelete) !== false,
    alertOnBranchActions: (row?.alert_on_branch_actions ?? row?.alertOnBranchActions) !== false,
    alertOnOperations: Boolean(row?.alert_on_operations ?? row?.alertOnOperations),
    alertOnEverySale: Boolean(row?.alert_on_every_sale ?? row?.alertOnEverySale),
    lastDailyReportDate: row?.last_daily_report_date ?? row?.lastDailyReportDate ?? "",
  };
}

export function toFeTelegramLog(row) {
  return {
    id: row.id,
    storeId: row.store_id ?? row.storeId ?? DEFAULT_STORE_ID,
    type: row.type || "manual",
    message: row.message || "",
    status: row.status || "sent",
    errorText: row.error_text ?? row.errorText ?? "",
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}
