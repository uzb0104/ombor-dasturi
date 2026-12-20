import express from "express";
import { validate, platformContactSchema } from "../../lib/validators.js";
import { authenticateToken, requireRole, requireSaasPermission } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { getPlatformContact, savePlatformContact } from "../../lib/platformSettings.js";
import {
  deletePlatformWebhook,
  getPlatformBotInfo,
  getPlatformBotToken,
  getPlatformWebhookStatus,
  isPublicHttpsUrl,
  listExpiringStoresForReminder,
  maskBotToken,
  registerPlatformWebhook,
  resolvePublicWebhookBaseUrl,
  runSaasExpiryReminders,
  savePlatformBotToken,
  syncPlatformBotCommands,
} from "../../lib/telegram.js";

const router = express.Router();

// PLATFORMA UMUMIY TELEGRAM BOTI SOZLAMALARI
router.get("/telegram-platform", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  try {
    const [token, info] = await Promise.all([getPlatformBotToken(), getPlatformBotInfo(true)]);
    const suggestedWebhookUrl = resolvePublicWebhookBaseUrl(req);
    let status = token
      ? await getPlatformWebhookStatus(token)
      : { url: "", pendingCount: 0, lastError: "" };

    // Vercel serverless muhitida webhook hali yoqilmagan bo'lsa, avtomatik yoqib beramiz
    if (process.env.VERCEL && token && !status.url && suggestedWebhookUrl) {
      const reg = await registerPlatformWebhook(token, suggestedWebhookUrl);
      if (reg.ok) {
        status = await getPlatformWebhookStatus(token);
      }
    }

    return res.json({
      hasPlatformBot: info.hasPlatformBot,
      botToken: maskBotToken(token),
      botUsername: info.botUsername,
      botName: info.botName,
      webhookUrl: status.url,
      webhookLastError: status.lastError,
      webhookPendingCount: status.pendingCount,
      suggestedWebhookUrl,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/telegram-platform", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { botToken, webhookBaseUrl, disableWebhook } = req.body || {};
  try {
    const current = await getPlatformBotToken();
    const incoming = typeof botToken === "string" ? botToken.trim() : "";
    const tokenToSave = incoming && !incoming.includes("...") ? incoming : current;

    const saved = await savePlatformBotToken(tokenToSave);
    if (!saved.ok) {
      return res.status(400).json({ error: saved.error || "Bot Token saqlanmadi" });
    }

    const suggestedWebhookUrl = resolvePublicWebhookBaseUrl(req);
    let webhookUrl = "";
    let webhookLastError = "";
    let webhookPendingCount = 0;

    if (tokenToSave && disableWebhook) {
      const del = await deletePlatformWebhook(tokenToSave);
      if (!del.ok) {
        return res.status(400).json({
          error: `Bot saqlandi, lekin Webhook o'chirilmadi: ${del.error}`,
        });
      }
      await syncPlatformBotCommands(tokenToSave);
    } else if (tokenToSave) {
      const explicitBase = typeof webhookBaseUrl === "string" ? webhookBaseUrl.trim() : "";
      const targetBase = explicitBase || suggestedWebhookUrl;

      if (targetBase) {
        if (explicitBase && !isPublicHttpsUrl(explicitBase)) {
          return res.status(400).json({
            error:
              "Bot saqlandi, lekin Webhook uchun faqat public HTTPS manzil kerak (masalan: https://sizning-sayt.vercel.app)",
          });
        }
        if (isPublicHttpsUrl(targetBase)) {
          const whReg = await registerPlatformWebhook(tokenToSave, targetBase, {
            resetStale: true,
          });
          if (!whReg.ok) {
            return res.status(400).json({
              error: `Bot saqlandi, lekin Webhook xatosi: ${whReg.error}`,
            });
          }
          const st = await getPlatformWebhookStatus(tokenToSave);
          webhookUrl = st.url || whReg.webhookUrl;
          webhookLastError = st.lastError;
          webhookPendingCount = st.pendingCount;
        }
      } else {
        await syncPlatformBotCommands(tokenToSave);
        const st = await getPlatformWebhookStatus(tokenToSave);
        webhookUrl = st.url;
        webhookLastError = st.lastError;
        webhookPendingCount = st.pendingCount;
      }
    }

    await recordSaasAudit({
      actorId: req.user?.id,
      actorName: req.user?.name,
      action: "update_telegram_platform",
      summary: saved.botUsername
        ? `Platforma Telegram boti yangilandi: @${saved.botUsername}${webhookUrl ? " (24/7 Webhook)" : ""}`
        : "Platforma Telegram boti sozlamalari yangilandi",
    });

    return res.json({
      hasPlatformBot: Boolean(tokenToSave),
      botToken: maskBotToken(tokenToSave),
      botUsername: saved.botUsername,
      botName: saved.botName,
      webhookUrl,
      webhookLastError,
      webhookPendingCount,
      suggestedWebhookUrl,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PLATFORMA ALOQA, YORDAM VA TO'LOV REKVIZITLARI (SUPER ADMIN)
router.get("/platform-contact", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    const result = await getPlatformContact();
    return res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put(
  "/platform-contact",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(platformContactSchema),
  async (req, res) => {
    try {
      const result = await savePlatformContact(req.body, req.user?.name || "SuperAdmin");
      if (result.tableMissing) {
        return res.status(503).json({
          error:
            "Supabase'da saas_platform_settings jadvali topilmadi. backend/migrations/14_platform_contact_settings.sql ni ishga tushiring.",
          tableMissing: true,
        });
      }
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "update_platform_contact",
        summary: "Platforma aloqa va to'lov rekvizitlari yangilandi",
      });
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// OBUNA MUDDATI ESLATMASI (SUPER ADMIN)
router.get(
  "/expiry-reminders",
  authenticateToken,
  requireRole("SuperAdmin"),
  requireSaasPermission("saas:payments"),
  async (req, res) => {
    try {
      const daysParam = req.query?.days ? Number(req.query.days) : null;
      const result = await listExpiringStoresForReminder(daysParam);
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.put(
  "/expiry-reminders",
  authenticateToken,
  requireRole("SuperAdmin"),
  requireSaasPermission("saas:payments"),
  async (req, res) => {
    const enabled = req.body?.enabled !== false;
    const rawDays = Number(req.body?.days ?? 3);
    const days = Number.isFinite(rawDays) ? Math.max(1, Math.min(30, Math.round(rawDays))) : 3;
    try {
      const saved = await savePlatformContact(
        { expiryReminderEnabled: enabled, expiryReminderDays: days },
        req.user?.name || "SuperAdmin",
      );
      if (saved.tableMissing) {
        return res.status(503).json({
          error:
            "Supabase'da saas_platform_settings jadvali topilmadi. backend/migrations/14_platform_contact_settings.sql ni ishga tushiring.",
          tableMissing: true,
        });
      }
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "update_expiry_reminders",
        summary: `Obuna eslatma sozlamasi yangilandi: ${enabled ? "Yoqilgan" : "O'chiq"} (${days} kun oldin)`,
      });
      const preview = await listExpiringStoresForReminder(days);
      return res.json({
        enabled: saved.contact.expiryReminderEnabled,
        days: saved.contact.expiryReminderDays,
        stores: preview.stores,
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.post(
  "/expiry-reminders/send",
  authenticateToken,
  requireRole("SuperAdmin"),
  requireSaasPermission("saas:payments"),
  async (req, res) => {
    const storeId = typeof req.body?.storeId === "string" ? req.body.storeId.trim() : null;
    try {
      const result = await runSaasExpiryReminders({
        forceStoreId: storeId || null,
        manual: true,
        actorName: req.user?.name || "SuperAdmin",
      });
      if (!result.ok) {
        return res.status(400).json({ error: result.error || "Eslatma yuborib bo'lmadi" });
      }
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
