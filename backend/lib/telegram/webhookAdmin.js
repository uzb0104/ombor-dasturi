import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "../db.js";
import {
  BOT_COMMANDS,
  DEFAULT_TELEGRAM_CONFIG,
  PLATFORM_TG_STORE_ID,
  isTelegramTableMissing,
} from "./constants.js";
import { getPlatformBotToken } from "./storeConfig.js";

let cachedBotInfo = { token: "", username: "", firstName: "", expiresAt: 0 };
let lastVercelWebhookCheckAt = 0;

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
    return Boolean(
      host && host !== "localhost" && host !== "127.0.0.1" && host !== "0.0.0.0" && host !== "::1",
    );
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
  if (process.env.VERCEL_ENV !== "preview") {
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
    db.telegram_configs = db.telegram_configs || {};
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

  if (token) void syncPlatformBotCommands(token);

  return {
    ok: true,
    botUsername: botInfo?.username || "",
    botName: botInfo?.first_name || "",
  };
}
