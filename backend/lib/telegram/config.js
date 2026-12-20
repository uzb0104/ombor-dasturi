import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../db.js";
import { getStoreById, DEFAULT_STORE_ID } from "../tenant.js";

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
    [{ text: "❓ Yordam" }, { text: "🔓 Chiqish (Uzish)" }],
  ],
  resize_keyboard: true,
};

export const UNLINKED_KEYBOARD = {
  inline_keyboard: [[{ text: "🔐 Login orqali ulash", callback_data: "tg_login_start" }]],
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
  { command: "ulash", description: "Yana boshqa do'konni ulash" },
  { command: "uzish", description: "Do'konni botdan uzish" },
];

let cachedBotInfo = { token: "", username: "", firstName: "", expiresAt: 0 };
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

export async function getRawTelegramConfig(storeId) {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient
        .from("telegram_configs")
        .select("*")
        .eq("store_id", storeId)
        .maybeSingle();
      if (error) {
        if (isTelegramTableMissing(error)) {
          return { config: { ...DEFAULT_TELEGRAM_CONFIG }, tableMissing: true };
        }
        throw error;
      }
      return {
        config: data
          ? toFeTelegramConfig(data, { maskToken: false })
          : { ...DEFAULT_TELEGRAM_CONFIG },
        tableMissing: false,
      };
    } catch {
      return { config: { ...DEFAULT_TELEGRAM_CONFIG }, tableMissing: false };
    }
  }
  const db = readLocalDb();
  const raw = db.telegram_configs?.[storeId];
  return {
    config: raw ? toFeTelegramConfig(raw, { maskToken: false }) : { ...DEFAULT_TELEGRAM_CONFIG },
    tableMissing: false,
  };
}

export async function getPlatformBotToken() {
  const { config } = await getRawTelegramConfig(PLATFORM_TG_STORE_ID);
  if (config?.botToken && config.botToken.trim()) {
    return config.botToken.trim();
  }
  return (process.env.TELEGRAM_BOT_TOKEN || "").trim();
}

export async function syncPlatformBotCommands(token) {
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commands: BOT_COMMANDS }),
    });
  } catch {
    // ignore
  }
}

export function isPublicHttpsUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return false;
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function normalizeBaseUrl(raw) {
  return String(raw || "")
    .trim()
    .replace(/\/api\/telegram\/webhook\/?$/i, "")
    .replace(/\/+$/, "");
}

export function resolvePublicWebhookBaseUrl(req) {
  const candidates = [];
  if (process.env.TELEGRAM_WEBHOOK_BASE_URL) {
    candidates.push(process.env.TELEGRAM_WEBHOOK_BASE_URL);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    const raw = process.env.VERCEL_PROJECT_PRODUCTION_URL.trim().replace(/^https?:\/\//i, "");
    if (raw) candidates.push(`https://${raw}`);
  }
  // Preview deploymentlar asosiy production webhook ni o'ziga og'dirib olmasligi uchun
  const isPreview = process.env.VERCEL_ENV === "preview";
  if (!isPreview) {
    if (req) {
      const fwdProto = String(req.headers?.["x-forwarded-proto"] || "")
        .split(",")[0]
        .trim()
        .toLowerCase();
      const proto = fwdProto || (req.secure ? "https" : "");
      const fwdHost = String(req.headers?.["x-forwarded-host"] || req.get?.("host") || "")
        .split(",")[0]
        .trim();
      if (proto === "https" && fwdHost) {
        candidates.push(`https://${fwdHost}`);
      }
    }
    if (process.env.VERCEL_URL) {
      const raw = process.env.VERCEL_URL.trim().replace(/^https?:\/\//i, "");
      if (raw) candidates.push(`https://${raw}`);
    }
  }
  if (process.env.FRONTEND_URL) {
    candidates.push(process.env.FRONTEND_URL);
  }

  for (const cand of candidates) {
    const base = normalizeBaseUrl(cand);
    if (isPublicHttpsUrl(base)) return base;
  }
  return "";
}

export async function getPlatformWebhookStatus(token) {
  if (!token) return { url: "", pendingCount: 0, lastError: "" };
  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const body = await resp.json().catch(() => ({}));
    if (resp.ok && body?.ok && body.result) {
      return {
        url: body.result.url || "",
        pendingCount: Number(body.result.pending_update_count || 0),
        lastError: body.result.last_error_message || "",
      };
    }
  } catch {
    // ignore network error
  }
  return { url: "", pendingCount: 0, lastError: "" };
}

export async function registerPlatformWebhook(token, baseUrl, { resetStale = false } = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!token) return { ok: false, webhookUrl: "", error: "Bot token topilmadi" };
  if (!isPublicHttpsUrl(cleanBase)) {
    return {
      ok: false,
      webhookUrl: "",
      error:
        "Webhook uchun faqat public HTTPS manzil (masalan https://sizning-sayt.vercel.app) kerak",
    };
  }
  const targetUrl = `${cleanBase}/api/telegram/webhook`;
  const payload = {
    url: targetUrl,
    allowed_updates: ["message", "edited_message", "callback_query"],
  };
  if (process.env.TELEGRAM_WEBHOOK_SECRET) {
    payload.secret_token = process.env.TELEGRAM_WEBHOOK_SECRET;
  }
  try {
    if (resetStale) {
      await deletePlatformWebhook(token).catch(() => undefined);
    }
    const resp = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok || !body.ok) {
      return {
        ok: false,
        webhookUrl: "",
        error: body?.description || "Webhook o'rnatib bo'lmadi",
      };
    }
    await syncPlatformBotCommands(token);
    return { ok: true, webhookUrl: targetUrl };
  } catch (err) {
    return { ok: false, webhookUrl: "", error: err.message || "Tarmoq xatosi" };
  }
}

export async function deletePlatformWebhook(token) {
  if (!token) return { ok: true };
  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ drop_pending_updates: false }),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok || !body.ok) {
      return { ok: false, error: body?.description || "Webhook o'chirib bo'lmadi" };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message || "Tarmoq xatosi" };
  }
}

let lastVercelWebhookCheckAt = 0;

export async function ensurePlatformWebhookOnVercel(req) {
  if (!process.env.VERCEL) return { ensured: false, webhookUrl: "" };
  const now = Date.now();
  if (now - lastVercelWebhookCheckAt < 5 * 60 * 1000) {
    return { ensured: false, webhookUrl: "" };
  }
  lastVercelWebhookCheckAt = now;

  const token = await getPlatformBotToken();
  if (!token) return { ensured: false, webhookUrl: "" };

  const baseUrl = resolvePublicWebhookBaseUrl(req);
  const status = await getPlatformWebhookStatus(token);
  const expectedUrl = baseUrl ? `${baseUrl}/api/telegram/webhook` : "";

  if (status.url && (!expectedUrl || (status.url === expectedUrl && !status.lastError))) {
    return { ensured: false, webhookUrl: status.url };
  }
  if (!baseUrl) return { ensured: false, webhookUrl: status.url || "" };

  const res = await registerPlatformWebhook(token, baseUrl);
  return { ensured: res.ok, webhookUrl: res.webhookUrl || status.url || "" };
}

export async function getPlatformBotInfo(forceRefresh = false) {
  const token = await getPlatformBotToken();
  const envUsername = (process.env.TELEGRAM_BOT_USERNAME || "").replace(/^@/, "").trim();
  if (!token) {
    return { hasPlatformBot: false, botUsername: "", botName: "" };
  }

  if (
    !forceRefresh &&
    cachedBotInfo.token === token &&
    cachedBotInfo.expiresAt > Date.now() &&
    cachedBotInfo.username
  ) {
    return {
      hasPlatformBot: true,
      botUsername: cachedBotInfo.username,
      botName: cachedBotInfo.firstName,
    };
  }

  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const body = await resp.json().catch(() => ({}));
    if (resp.ok && body.ok && body.result?.username) {
      cachedBotInfo = {
        token,
        username: body.result.username,
        firstName: body.result.first_name || body.result.username,
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
      return {
        hasPlatformBot: true,
        botUsername: cachedBotInfo.username,
        botName: cachedBotInfo.firstName,
      };
    }
  } catch {
    // fallback below
  }

  return {
    hasPlatformBot: true,
    botUsername: envUsername,
    botName: envUsername || "AvtoStock Bot",
  };
}

export async function savePlatformBotToken(rawToken) {
  const token = String(rawToken || "").trim();
  let botInfo = null;
  if (token) {
    try {
      const resp = await fetch(`https://api.telegram.org/bot${token}/getMe`);
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok || !body.ok) {
        return { ok: false, error: body?.description || "Bot Token yaroqsiz" };
      }
      botInfo = body.result;
    } catch {
      return { ok: false, error: "Telegram serveriga ulanib bo'lmadi" };
    }
  }

  if (isSupabaseConfigured) {
    const { error } = await supabaseClient.from("telegram_configs").upsert(
      [
        {
          store_id: PLATFORM_TG_STORE_ID,
          bot_token: token,
          enabled: Boolean(token),
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: "store_id" },
    );
    if (error) {
      if (isTelegramTableMissing(error)) {
        return {
          ok: false,
          error:
            "Supabase bazasida telegram_configs jadvali topilmadi. Avval 10_returns_and_telegram.sql migratsiyasini ishga tushiring.",
        };
      }
      throw error;
    }
  } else {
    const db = readLocalDb();
    if (!db.telegram_configs) db.telegram_configs = {};
    db.telegram_configs[PLATFORM_TG_STORE_ID] = {
      ...DEFAULT_TELEGRAM_CONFIG,
      botToken: token,
      enabled: Boolean(token),
    };
    writeLocalDb(db);
  }

  cachedBotInfo = {
    token,
    username: botInfo?.username || "",
    firstName: botInfo?.first_name || "",
    expiresAt: Date.now() + 5 * 60 * 1000,
  };

  if (token) {
    void syncPlatformBotCommands(token);
  }

  return {
    ok: true,
    botUsername: botInfo?.username || "",
    botName: botInfo?.first_name || "",
  };
}

export async function appendTelegramLog(storeId, entry) {
  const log = {
    id: `tgl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    storeId,
    type: entry.type || "manual",
    message: entry.message,
    status: entry.status || "sent",
    errorText: entry.errorText || "",
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured) {
    try {
      await supabaseClient.from("telegram_logs").insert([
        {
          id: log.id,
          store_id: storeId,
          type: log.type,
          message: log.message,
          status: log.status,
          error_text: log.errorText,
        },
      ]);
    } catch {
      // ignore log error
    }
  } else {
    const db = readLocalDb();
    if (!db.telegram_logs) db.telegram_logs = [];
    db.telegram_logs.unshift(log);
    if (db.telegram_logs.length > 500) db.telegram_logs = db.telegram_logs.slice(0, 500);
    writeLocalDb(db);
  }
  return log;
}

function splitTelegramText(text, maxLen = 4000) {
  const raw = String(text || "");
  if (raw.length <= maxLen) return [raw];
  const chunks = [];
  let rest = raw;
  while (rest.length > maxLen) {
    let splitIdx = rest.lastIndexOf("\n", maxLen);
    if (splitIdx < maxLen * 0.4) splitIdx = maxLen;
    chunks.push(rest.slice(0, splitIdx));
    rest = rest.slice(splitIdx).replace(/^\n/, "");
  }
  if (rest) chunks.push(rest);
  return chunks;
}

async function postTelegramSendMessage(token, payload) {
  const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await resp.json().catch(() => ({}));
  return {
    ok: resp.ok && Boolean(body?.ok),
    status: resp.status,
    description: body?.description || "",
  };
}

export async function sendRawTelegramApi(token, chatId, text, extra = {}) {
  try {
    const parts = splitTelegramText(text, 4000);
    for (let i = 0; i < parts.length; i += 1) {
      const isLast = i === parts.length - 1;
      const basePayload = {
        chat_id: chatId,
        text: parts[i],
        parse_mode: "HTML",
        disable_web_page_preview: true,
        ...(isLast ? extra : {}),
      };
      let res = await postTelegramSendMessage(token, basePayload);
      if (!res.ok && String(res.description).toLowerCase().includes("parse entities")) {
        const plainPayload = { ...basePayload };
        delete plainPayload.parse_mode;
        res = await postTelegramSendMessage(token, plainPayload);
      }
      if (!res.ok) {
        const errMsg = res.description || `Telegram HTTP ${res.status}`;
        console.warn("⚠️ Telegram sendMessage xatosi:", errMsg);
        return { ok: false, error: errMsg };
      }
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "Telegram serveriga ulanib bo'lmadi" };
  }
}

export async function sendTelegramMessage(storeId, text, type = "manual", overrideCreds = null) {
  const { config } = await getRawTelegramConfig(storeId);
  const platformToken = await getPlatformBotToken();
  const token = (overrideCreds?.botToken || config.botToken || platformToken || "").trim();
  const chatId = (overrideCreds?.chatId || config.chatId || "").trim();

  if (!token) {
    return {
      ok: false,
      error: "Telegram bot token sozlanmagan (Super Admin panelidan kiriting)",
    };
  }
  if (!chatId) {
    return {
      ok: false,
      error: "Telegram chat ulanmagan (botga kirib /start bosing yoki dasturdan ulang)",
    };
  }

  const res = await sendRawTelegramApi(token, chatId, text);
  if (!res.ok) {
    await appendTelegramLog(storeId, {
      type,
      message: text,
      status: "failed",
      errorText: res.error,
    });
    return res;
  }
  await appendTelegramLog(storeId, { type, message: text, status: "sent", errorText: "" });
  return { ok: true };
}

export async function notifyStoreAlert(storeId, alertKind, text, options = {}) {
  try {
    const store = await getStoreById(storeId).catch(() => null);
    if (Array.isArray(store?.allowedModules) && !store.allowedModules.includes("/telegram")) {
      return { ok: false, skipped: true };
    }
    const { config } = await getRawTelegramConfig(storeId);
    if (!config.enabled) return { ok: false, skipped: true };

    if (options.forceBranchActivity && config.alertOnBranchActions !== false) {
      return await sendTelegramMessage(storeId, text, alertKind);
    }

    if (alertKind === "sale_delete" && !config.alertOnSaleDelete)
      return { ok: false, skipped: true };
    if (alertKind === "return" && !config.alertOnReturn) return { ok: false, skipped: true };
    if (alertKind === "big_discount" && !config.alertOnBigDiscount)
      return { ok: false, skipped: true };
    if (alertKind === "product_delete" && !config.alertOnProductDelete)
      return { ok: false, skipped: true };
    if (alertKind === "entity_delete" && !config.alertOnAnyDelete)
      return { ok: false, skipped: true };
    if (alertKind === "operation" && !config.alertOnOperations) return { ok: false, skipped: true };
    if (alertKind === "sale_create" && !config.alertOnEverySale)
      return { ok: false, skipped: true };

    return await sendTelegramMessage(storeId, text, alertKind);
  } catch {
    return { ok: false };
  }
}
