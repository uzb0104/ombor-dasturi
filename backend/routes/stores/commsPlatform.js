import express from "express";
import { validate, platformContactSchema } from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { getPlatformContact, savePlatformContact } from "../../lib/platformSettings.js";
import {
  getPlatformBotInfo,
  getPlatformBotToken,
  maskBotToken,
  savePlatformBotToken,
} from "../../lib/telegram.js";

const router = express.Router();

// PLATFORMA UMUMIY TELEGRAM BOTI SOZLAMALARI
router.get(
  "/telegram-platform",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (_req, res) => {
    try {
      const [token, info] = await Promise.all([getPlatformBotToken(), getPlatformBotInfo(true)]);
      let webhookUrl = "";
      if (token) {
        try {
          const whRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
          const whBody = await whRes.json().catch(() => ({}));
          if (whBody?.ok) webhookUrl = whBody.result?.url || "";
        } catch {
          // ignore
        }
      }
      return res.json({
        hasPlatformBot: info.hasPlatformBot,
        botToken: maskBotToken(token),
        botUsername: info.botUsername,
        botName: info.botName,
        webhookUrl,
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.put("/telegram-platform", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { botToken, webhookBaseUrl } = req.body || {};
  try {
    const current = await getPlatformBotToken();
    const incoming = typeof botToken === "string" ? botToken.trim() : "";
    const tokenToSave = incoming && !incoming.includes("...") ? incoming : current;

    const saved = await savePlatformBotToken(tokenToSave);
    if (!saved.ok) {
      return res.status(400).json({ error: saved.error || "Bot Token saqlanmadi" });
    }

    let webhookUrl = "";
    if (tokenToSave && typeof webhookBaseUrl === "string" && webhookBaseUrl.trim()) {
      const cleanBase = webhookBaseUrl.trim().replace(/\/+$/, "");
      const targetUrl = cleanBase.endsWith("/api/telegram/webhook")
        ? cleanBase
        : `${cleanBase}/api/telegram/webhook`;
      const whPayload = { url: targetUrl };
      if (process.env.TELEGRAM_WEBHOOK_SECRET) {
        whPayload.secret_token = process.env.TELEGRAM_WEBHOOK_SECRET;
      }
      const whResp = await fetch(`https://api.telegram.org/bot${tokenToSave}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(whPayload),
      });
      const whBody = await whResp.json().catch(() => ({}));
      if (!whResp.ok || !whBody.ok) {
        return res.status(400).json({
          error: `Bot saqlandi, lekin Webhook xatosi: ${whBody?.description || "nomalum xato"}`,
        });
      }
      webhookUrl = targetUrl;
    }

    await recordSaasAudit({
      actorId: req.user?.id,
      actorName: req.user?.name,
      action: "update_telegram_platform",
      summary: saved.botUsername
        ? `Platforma Telegram boti yangilandi: @${saved.botUsername}`
        : "Platforma Telegram boti sozlamalari yangilandi",
    });

    return res.json({
      hasPlatformBot: Boolean(tokenToSave),
      botToken: maskBotToken(tokenToSave),
      botUsername: saved.botUsername,
      botName: saved.botName,
      webhookUrl,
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

export default router;
