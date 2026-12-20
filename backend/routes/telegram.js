import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../lib/db.js";
import { belongsToStore, getStoreId } from "../lib/tenant.js";
import {
  buildDailyReportMessage,
  checkStoreConnectUpdates,
  disconnectStoreTelegram,
  ensurePlatformWebhookOnVercel,
  escapeTgHtml,
  generateConnectCodeForStore,
  getPlatformBotInfo,
  getRawTelegramConfig,
  handleIncomingTelegramUpdate,
  isActivityColsMissing,
  isTelegramTableMissing,
  runDailyTelegramCron,
  sendTelegramMessage,
  toFeTelegramConfig,
  toFeTelegramLog,
} from "../lib/telegram.js";
import { validate, telegramConfigSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";

const router = express.Router();

// ─────────────── GET TELEGRAM CONFIG, PLATFORM BOT INFO & LOGS ───────────────
router.get("/config", authenticateToken, requirePermission("/telegram"), async (req, res) => {
  const storeId = getStoreId(req);
  try {
    const [{ config, tableMissing }, botInfo] = await Promise.all([
      getRawTelegramConfig(storeId),
      getPlatformBotInfo(),
    ]);
    const maskedConfig = toFeTelegramConfig(config, { maskToken: true });

    let logs = [];
    if (isSupabaseConfigured) {
      if (!tableMissing) {
        const { data, error } = await supabaseClient
          .from("telegram_logs")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(30);
        if (!error && data) {
          logs = data.map(toFeTelegramLog);
        }
      }
    } else {
      const db = readLocalDb();
      logs = (db.telegram_logs || [])
        .filter((l) => belongsToStore(l, storeId))
        .slice(0, 30)
        .map(toFeTelegramLog);
    }

    return res.json({
      config: maskedConfig,
      logs,
      tableMissing,
      platformBot: botInfo,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─────────────── GENERATE 1-CLICK TELEGRAM CONNECT LINK ───────────────
router.post(
  "/connect-link",
  authenticateToken,
  requirePermission("/telegram"),
  async (req, res) => {
    const storeId = getStoreId(req);
    try {
      await ensurePlatformWebhookOnVercel(req).catch(() => undefined);
      const result = await generateConnectCodeForStore(storeId);
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// ─────────────── CHECK / SYNC TELEGRAM CONNECTION ───────────────
router.post(
  "/check-connect",
  authenticateToken,
  requirePermission("/telegram"),
  async (req, res) => {
    const storeId = getStoreId(req);
    try {
      const result = await checkStoreConnectUpdates(storeId);
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// ─────────────── DISCONNECT STORE TELEGRAM ───────────────
router.post("/disconnect", authenticateToken, requirePermission("/telegram"), async (req, res) => {
  const storeId = getStoreId(req);
  try {
    await disconnectStoreTelegram(storeId);
    const { config } = await getRawTelegramConfig(storeId);
    return res.json({ config: toFeTelegramConfig(config, { maskToken: true }) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─────────────── UPDATE TELEGRAM CONFIG ───────────────
router.put(
  "/config",
  authenticateToken,
  requirePermission("/telegram"),
  validate(telegramConfigSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    try {
      const { config: current, tableMissing } = await getRawTelegramConfig(storeId);
      if (tableMissing) {
        return res.status(400).json({
          error:
            "Supabase bazasida telegram_configs jadvali topilmadi. Avval 10_returns_and_telegram.sql migratsiyasini ishga tushiring.",
        });
      }

      const incomingToken = req.body.botToken !== undefined ? req.body.botToken.trim() : undefined;
      const nextToken =
        incomingToken === undefined || incomingToken.includes("...")
          ? current.botToken
          : incomingToken;

      const nextPayload = {
        store_id: storeId,
        bot_token: nextToken,
        chat_id: req.body.chatId ?? current.chatId,
        enabled: req.body.enabled ?? current.enabled,
        daily_report_enabled: req.body.dailyReportEnabled ?? current.dailyReportEnabled,
        daily_report_hour: req.body.dailyReportHour ?? current.dailyReportHour,
        alert_on_sale_delete: req.body.alertOnSaleDelete ?? current.alertOnSaleDelete,
        alert_on_return: req.body.alertOnReturn ?? current.alertOnReturn,
        alert_on_big_discount: req.body.alertOnBigDiscount ?? current.alertOnBigDiscount,
        big_discount_percent: req.body.bigDiscountPercent ?? current.bigDiscountPercent,
        alert_on_product_delete: req.body.alertOnProductDelete ?? current.alertOnProductDelete,
        alert_on_any_delete: req.body.alertOnAnyDelete ?? current.alertOnAnyDelete,
        alert_on_branch_actions: req.body.alertOnBranchActions ?? current.alertOnBranchActions,
        alert_on_operations: req.body.alertOnOperations ?? current.alertOnOperations,
        alert_on_every_sale: req.body.alertOnEverySale ?? current.alertOnEverySale,
        updated_at: new Date().toISOString(),
      };

      if (isSupabaseConfigured) {
        let { data, error } = await supabaseClient
          .from("telegram_configs")
          .upsert([nextPayload], { onConflict: "store_id" })
          .select()
          .single();
        if (error && isActivityColsMissing(error)) {
          delete nextPayload.alert_on_any_delete;
          delete nextPayload.alert_on_branch_actions;
          delete nextPayload.alert_on_operations;
          delete nextPayload.alert_on_every_sale;
          const retry = await supabaseClient
            .from("telegram_configs")
            .upsert([nextPayload], { onConflict: "store_id" })
            .select()
            .single();
          data = retry.data;
          error = retry.error;
        }
        if (error) {
          if (isTelegramTableMissing(error)) {
            return res.status(400).json({
              error:
                "Supabase bazasida telegram_configs jadvali topilmadi. Avval 10_returns_and_telegram.sql migratsiyasini ishga tushiring.",
            });
          }
          throw error;
        }
        return res.json({ config: toFeTelegramConfig(data, { maskToken: true }) });
      } else {
        const db = readLocalDb();
        if (!db.telegram_configs) db.telegram_configs = {};
        const saved = {
          ...current,
          botToken: nextToken,
          chatId: nextPayload.chat_id,
          enabled: nextPayload.enabled,
          dailyReportEnabled: nextPayload.daily_report_enabled,
          dailyReportHour: nextPayload.daily_report_hour,
          alertOnSaleDelete: nextPayload.alert_on_sale_delete,
          alertOnReturn: nextPayload.alert_on_return,
          alertOnBigDiscount: nextPayload.alert_on_big_discount,
          bigDiscountPercent: nextPayload.big_discount_percent,
          alertOnProductDelete: nextPayload.alert_on_product_delete,
          alertOnAnyDelete: nextPayload.alert_on_any_delete,
          alertOnBranchActions: nextPayload.alert_on_branch_actions,
          alertOnOperations: nextPayload.alert_on_operations,
          alertOnEverySale: nextPayload.alert_on_every_sale,
        };
        db.telegram_configs[storeId] = saved;
        writeLocalDb(db);
        return res.json({ config: toFeTelegramConfig(saved, { maskToken: true }) });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// ─────────────── SEND TEST MESSAGE ───────────────
router.post("/test", authenticateToken, requirePermission("/telegram"), async (req, res) => {
  const storeId = getStoreId(req);
  const { botToken, chatId } = req.body || {};
  const override =
    botToken && !String(botToken).includes("...")
      ? { botToken: String(botToken).trim(), chatId: String(chatId || "").trim() }
      : chatId
        ? { chatId: String(chatId).trim() }
        : null;

  const text = [
    `✅ <b>AvtoStock — Test xabar</b>`,
    `Do'kon: <b>${escapeTgHtml(req.user?.storeName || storeId)}</b>`,
    `Telegram bot muvaffaqiyatli ulandi!`,
  ].join("\n");

  const result = await sendTelegramMessage(storeId, text, "test", override);
  if (!result.ok) {
    return res.status(400).json({ error: result.error || "Xabar yuborib bo'lmadi" });
  }
  return res.json({ success: true });
});

// ─────────────── SEND DAILY REPORT NOW ───────────────
router.post("/send-daily", authenticateToken, requirePermission("/telegram"), async (req, res) => {
  const storeId = getStoreId(req);
  const { date } = req.body || {};
  try {
    const message = await buildDailyReportMessage(storeId, date);
    const result = await sendTelegramMessage(storeId, message, "daily");
    if (!result.ok) {
      return res.status(400).json({
        error: result.error || "Telegram'ga yuborib bo'lmadi",
        preview: message,
      });
    }
    return res.json({ success: true, preview: message });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─────────────── TELEGRAM BOT WEBHOOK (SHARED BOT) ───────────────
router.get("/webhook", (_req, res) => {
  res.json({ ok: true, mode: "webhook" });
});

function parseWebhookBody(raw) {
  if (!raw) return {};
  if (Buffer.isBuffer(raw)) {
    try {
      return JSON.parse(raw.toString("utf-8"));
    } catch {
      return {};
    }
  }
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? raw : {};
}

router.post("/webhook", async (req, res) => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret) {
    const hdr = req.headers["x-telegram-bot-api-secret-token"];
    if (hdr !== secret) {
      return res.status(401).json({ ok: false });
    }
  }
  try {
    const payload = parseWebhookBody(req.body);
    if (payload && (payload.message || payload.edited_message || payload.callback_query)) {
      await handleIncomingTelegramUpdate(payload);
    }
  } catch (err) {
    console.error("❌ Telegram webhook xatosi:", err?.message || err);
    // Always return 200 to Telegram so it doesn't retry forever
  }
  if (!res.headersSent) {
    return res.status(200).json({ ok: true });
  }
});

// ─────────────── VERCEL / EXTERNAL CRON TRIGGER ───────────────
async function handleTelegramCron(req, res) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = String(req.headers["authorization"] || "");
    const bearerToken = authHeader.replace(/^Bearer\s+/i, "").trim();
    const querySecret = String(req.query?.secret || "").trim();
    if (bearerToken !== cronSecret && querySecret !== cronSecret) {
      return res.status(401).json({ error: "Ruxsat yo'q" });
    }
  }
  try {
    const webhookEnsured = await ensurePlatformWebhookOnVercel(req).catch(() => ({
      ensured: false,
      webhookUrl: "",
    }));
    const sentStores = await runDailyTelegramCron();
    return res.json({ ok: true, sentStores, webhookEnsured });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

router.get("/cron", handleTelegramCron);
router.post("/cron", handleTelegramCron);

export default router;
