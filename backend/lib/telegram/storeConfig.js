import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "../db.js";
import { getStoreById } from "../tenant.js";
import {
  DEFAULT_TELEGRAM_CONFIG,
  PLATFORM_TG_STORE_ID,
  isTelegramTableMissing,
  toFeTelegramConfig,
} from "./constants.js";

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

const ALERT_FLAG_MAP = {
  sale_delete: "alertOnSaleDelete",
  return: "alertOnReturn",
  big_discount: "alertOnBigDiscount",
  product_delete: "alertOnProductDelete",
  entity_delete: "alertOnAnyDelete",
  operation: "alertOnOperations",
  sale_create: "alertOnEverySale",
};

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

    const flagKey = ALERT_FLAG_MAP[alertKind];
    if (flagKey && !config[flagKey]) {
      return { ok: false, skipped: true };
    }

    return await sendTelegramMessage(storeId, text, alertKind);
  } catch {
    return { ok: false };
  }
}
