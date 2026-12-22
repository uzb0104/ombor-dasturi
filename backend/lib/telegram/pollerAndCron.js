import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "../db.js";
import { getStoreById } from "../tenant.js";
import { runSaasExpiryReminders } from "./expiryReminders.js";
import {
  PLATFORM_TG_STORE_ID,
  getPlatformBotToken,
  getRawTelegramConfig,
  getTashkentDateTime,
  pollerState,
  sendTelegramMessage,
  syncPlatformBotCommands,
  toFeTelegramConfig,
} from "./config.js";
import { buildDailyReportMessage } from "./reports.js";
import { handleIncomingTelegramUpdate } from "./updateHandler.js";

export async function checkStoreConnectUpdates(storeId) {
  const { config } = await getRawTelegramConfig(storeId);
  if (config.chatId && config.chatId.trim()) {
    return { connected: true, config: toFeTelegramConfig(config, { maskToken: true }) };
  }
  if (pollerState.active) {
    return { connected: false, config: toFeTelegramConfig(config, { maskToken: true }) };
  }

  const token = await getPlatformBotToken();
  if (!token) {
    return { connected: false, config: toFeTelegramConfig(config, { maskToken: true }) };
  }

  try {
    const whResp = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const whBody = await whResp.json().catch(() => ({}));
    if (whBody?.ok && whBody?.result?.url) {
      return { connected: false, config: toFeTelegramConfig(config, { maskToken: true }) };
    }

    const updResp = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=50`);
    const updBody = await updResp.json().catch(() => ({}));
    if (updBody?.ok && Array.isArray(updBody.result)) {
      let maxUpdateId = 0;
      for (const u of updBody.result) {
        if (u.update_id > maxUpdateId) maxUpdateId = u.update_id;
        await handleIncomingTelegramUpdate(u);
      }
      if (maxUpdateId > 0) {
        await fetch(
          `https://api.telegram.org/bot${token}/getUpdates?offset=${maxUpdateId + 1}&limit=1`,
        ).catch(() => undefined);
      }
    }
  } catch {
    // ignore transient network errors
  }

  const { config: refreshed } = await getRawTelegramConfig(storeId);
  return {
    connected: Boolean(refreshed.chatId && refreshed.chatId.trim()),
    config: toFeTelegramConfig(refreshed, { maskToken: true }),
  };
}

export function startTelegramBotPoller() {
  if (pollerState.started || process.env.NODE_ENV === "test" || process.env.VERCEL) return;
  pollerState.started = true;

  let offset = 0;
  let lastCommandsToken = "";

  const loop = async () => {
    while (pollerState.started) {
      try {
        const token = await getPlatformBotToken();
        if (!token) {
          pollerState.active = false;
          await new Promise((r) => setTimeout(r, 10000));
          continue;
        }

        const whResp = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
        const whBody = await whResp.json().catch(() => ({}));
        if (whBody?.ok && whBody?.result?.url) {
          pollerState.active = false;
          await new Promise((r) => setTimeout(r, 30000));
          continue;
        }

        if (lastCommandsToken !== token) {
          lastCommandsToken = token;
          await syncPlatformBotCommands(token);
        }

        pollerState.active = true;
        const updResp = await fetch(
          `https://api.telegram.org/bot${token}/getUpdates?timeout=25&offset=${offset}&limit=50`,
        );
        const updBody = await updResp.json().catch(() => ({}));
        if (updBody?.ok && Array.isArray(updBody.result)) {
          for (const u of updBody.result) {
            if (u.update_id >= offset) offset = u.update_id + 1;
            await handleIncomingTelegramUpdate(u).catch((err) => {
              console.warn("⚠️ Telegram update qayta ishlash xatosi:", err?.message || err);
            });
          }
        } else if (updResp.status === 409) {
          pollerState.active = false;
          await new Promise((r) => setTimeout(r, 15000));
        } else {
          if (updBody?.description) {
            console.warn("⚠️ Telegram polling javobi:", updBody.description);
          }
          await new Promise((r) => setTimeout(r, 5000));
        }
      } catch {
        pollerState.active = false;
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  };

  void loop();
}

export async function runDailyTelegramCron() {
  const { dateStr, hour, minute = 0 } = getTashkentDateTime();
  const sentStores = [];

  let configs = [];
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient
        .from("telegram_configs")
        .select("*")
        .eq("enabled", true)
        .eq("daily_report_enabled", true);
      if (!error && data) {
        configs = data
          .filter(
            (row) => row.store_id !== PLATFORM_TG_STORE_ID && !row.store_id.startsWith("__chat_"),
          )
          .map((row) => ({
            storeId: row.store_id,
            ...toFeTelegramConfig(row, { maskToken: false }),
          }));
      }
    } catch {
      return [];
    }
  } else {
    const db = readLocalDb();
    const map = db.telegram_configs || {};
    configs = Object.entries(map)
      .filter(
        ([sid, cfg]) =>
          sid !== PLATFORM_TG_STORE_ID &&
          !sid.startsWith("__chat_") &&
          cfg?.enabled &&
          cfg?.dailyReportEnabled !== false,
      )
      .map(([storeId, cfg]) => ({
        storeId,
        ...toFeTelegramConfig(cfg, { maskToken: false }),
      }));
  }

  for (const cfg of configs) {
    if (cfg.lastDailyReportDate === dateStr) continue;
    if (hour * 60 + minute + 10 < cfg.dailyReportHour * 60) continue;

    const store = await getStoreById(cfg.storeId).catch(() => null);
    if (!store || !store.active) continue;
    if (Array.isArray(store.allowedModules) && !store.allowedModules.includes("/telegram")) {
      continue;
    }

    const msg = await buildDailyReportMessage(cfg.storeId, dateStr);
    const res = await sendTelegramMessage(cfg.storeId, msg, "daily");
    if (res.ok) {
      sentStores.push(cfg.storeId);
      if (isSupabaseConfigured) {
        await supabaseClient
          .from("telegram_configs")
          .update({ last_daily_report_date: dateStr })
          .eq("store_id", cfg.storeId);
      } else {
        const db = readLocalDb();
        if (db.telegram_configs?.[cfg.storeId]) {
          db.telegram_configs[cfg.storeId].lastDailyReportDate = dateStr;
          writeLocalDb(db);
        }
      }
    }
  }

  if (hour >= 9) {
    await runSaasExpiryReminders().catch(() => undefined);
  }

  return sentStores;
}
