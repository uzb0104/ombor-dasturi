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
  lastDailyReportDate: "",
};

export const CONNECTED_KEYBOARD = {
  keyboard: [
    [{ text: "📊 Bugungi hisobot" }, { text: "💰 Kassa va Foyda" }],
    [{ text: "📦 Kam qolgan tovarlar" }, { text: "💳 Qarzlar" }],
    [{ text: "↩️ Vozvratlar" }, { text: "🔄 Filiallar holati" }],
    [{ text: "🏪 Boshqa do'kon ulash" }, { text: "🔓 Chiqish (Uzish)" }],
  ],
  resize_keyboard: true,
};

export const UNLINKED_KEYBOARD = {
  inline_keyboard: [[{ text: "🔐 Login orqali ulash", callback_data: "tg_login_start" }]],
};

export const BOT_COMMANDS = [
  { command: "start", description: "Botni ishga tushirish / asosiy menyu" },
  { command: "hisobot", description: "Bugungi sotuv, kassa va foyda hisoboti" },
  { command: "kassa", description: "Kassa va foyda tafsiloti" },
  { command: "ombor", description: "Kam qolgan va tugagan tovarlar" },
  { command: "qarzlar", description: "Qarzdor mijozlar ro'yxati" },
  { command: "vozvrat", description: "Bugungi qaytarishlar (Vozvrat)" },
  { command: "filiallar", description: "Filiallar kesimidagi ombor qoldig'i" },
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
  };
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
    botName: envUsername || "OmborX Bot",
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

export async function sendRawTelegramApi(token, chatId, text, extra = {}) {
  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        ...extra,
      }),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok || !body.ok) {
      return { ok: false, error: body?.description || `Telegram HTTP ${resp.status}` };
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

export async function notifyStoreAlert(storeId, alertKind, text) {
  try {
    const store = await getStoreById(storeId).catch(() => null);
    if (Array.isArray(store?.allowedModules) && !store.allowedModules.includes("/telegram")) {
      return { ok: false, skipped: true };
    }
    const { config } = await getRawTelegramConfig(storeId);
    if (!config.enabled) return { ok: false, skipped: true };

    if (alertKind === "sale_delete" && !config.alertOnSaleDelete)
      return { ok: false, skipped: true };
    if (alertKind === "return" && !config.alertOnReturn) return { ok: false, skipped: true };
    if (alertKind === "big_discount" && !config.alertOnBigDiscount)
      return { ok: false, skipped: true };
    if (alertKind === "product_delete" && !config.alertOnProductDelete)
      return { ok: false, skipped: true };

    return await sendTelegramMessage(storeId, text, alertKind);
  } catch {
    return { ok: false };
  }
}
