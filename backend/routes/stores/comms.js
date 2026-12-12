import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../../lib/db.js";
import {
  validate,
  createAnnouncementSchema,
  updateAnnouncementSchema,
  updateTicketSchema,
} from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit, toFeSaasAudit } from "../../lib/saasAudit.js";
import { toFeTicket } from "../../lib/saasPlans.js";
import {
  getPlatformBotInfo,
  getPlatformBotToken,
  maskBotToken,
  savePlatformBotToken,
} from "../../lib/telegram.js";
import { toFeAnnouncement } from "./helpers.js";

const router = express.Router();

// SAAS SUPER ADMIN AUDIT JURNALI
router.get("/audit-logs", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("saas_audit_logs")
        .select("*")
        .order("ts", { ascending: false })
        .limit(1000);
      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          String(error.message || "").includes("saas_audit_logs")
        ) {
          return res.json({ logs: [], tableMissing: true });
        }
        throw error;
      }
      return res.json({ logs: (data || []).map(toFeSaasAudit) });
    }
    const db = readLocalDb();
    return res.json({ logs: (db.saas_audit_logs || []).map(toFeSaasAudit) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/audit-logs", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    if (isSupabaseConfigured) {
      await supabaseClient.from("saas_audit_logs").delete().neq("id", "");
    } else {
      const db = readLocalDb();
      db.saas_audit_logs = [];
      writeLocalDb(db);
    }
    return res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// MIJOZLARDAN KELGAN MUROJAATLAR (SUPPORT TICKETS)
router.get("/tickets", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("saas_tickets")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          String(error.message || "").includes("saas_tickets")
        ) {
          return res.json({ tickets: [], tableMissing: true });
        }
        throw error;
      }
      return res.json({ tickets: (data || []).map(toFeTicket) });
    }
    const db = readLocalDb();
    const tickets = (db.saas_tickets || [])
      .map(toFeTicket)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return res.json({ tickets });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put(
  "/tickets/:ticketId",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateTicketSchema),
  async (req, res) => {
    const { ticketId } = req.params;
    const { status, adminReply } = req.body;
    try {
      if (isSupabaseConfigured) {
        const patch = {};
        if (status !== undefined) patch.status = status;
        if (adminReply !== undefined) {
          patch.admin_reply = adminReply;
          patch.replied_by = req.user?.name || "SuperAdmin";
          patch.replied_at = new Date().toISOString();
        }
        const { data, error } = await supabaseClient
          .from("saas_tickets")
          .update(patch)
          .eq("id", ticketId)
          .select()
          .single();
        if (error) throw error;
        const ticket = toFeTicket(data);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "update_ticket",
          targetStoreId: ticket.storeId,
          targetStoreName: ticket.storeName,
          summary: `Murojaat yangilandi (${ticket.storeName}): "${ticket.subject}" -> ${ticket.status}`,
        });
        return res.json(ticket);
      }

      const db = readLocalDb();
      if (!db.saas_tickets) db.saas_tickets = [];
      const idx = db.saas_tickets.findIndex((t) => t.id === ticketId);
      if (idx === -1) return res.status(404).json({ error: "Murojaat topilmadi" });
      const patch = {};
      if (status !== undefined) patch.status = status;
      if (adminReply !== undefined) {
        patch.adminReply = adminReply;
        patch.repliedBy = req.user?.name || "SuperAdmin";
        patch.repliedAt = new Date().toISOString();
      }
      db.saas_tickets[idx] = { ...db.saas_tickets[idx], ...patch };
      writeLocalDb(db);
      const ticket = toFeTicket(db.saas_tickets[idx]);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "update_ticket",
        targetStoreId: ticket.storeId,
        targetStoreName: ticket.storeName,
        summary: `Murojaat yangilandi (${ticket.storeName}): "${ticket.subject}" -> ${ticket.status}`,
      });
      return res.json(ticket);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/tickets/:ticketId",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    const { ticketId } = req.params;
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabaseClient.from("saas_tickets").delete().eq("id", ticketId);
        if (error) throw error;
      } else {
        const db = readLocalDb();
        db.saas_tickets = (db.saas_tickets || []).filter((t) => t.id !== ticketId);
        writeLocalDb(db);
      }
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "delete_ticket",
        summary: `Murojaat o'chirildi (${ticketId})`,
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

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

// SAAS E'LONLAR
router.get("/announcements", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("saas_announcements")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          String(error.message || "").includes("saas_announcements")
        ) {
          return res.json({ announcements: [], tableMissing: true });
        }
        throw error;
      }
      return res.json({ announcements: (data || []).map(toFeAnnouncement) });
    }
    const db = readLocalDb();
    return res.json({ announcements: (db.saas_announcements || []).map(toFeAnnouncement) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post(
  "/announcements",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(createAnnouncementSchema),
  async (req, res) => {
    const { title, message, severity, targetStoreId, expiresAt, active } = req.body;
    const annId = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanTargetId = targetStoreId && targetStoreId.trim() ? targetStoreId.trim() : null;

    try {
      let targetStoreName = "Barcha do'konlar";
      if (isSupabaseConfigured) {
        if (cleanTargetId) {
          const { data: st } = await supabaseClient
            .from("stores")
            .select("name")
            .eq("id", cleanTargetId)
            .maybeSingle();
          if (st?.name) targetStoreName = st.name;
        }
        const { data, error } = await supabaseClient
          .from("saas_announcements")
          .insert([
            {
              id: annId,
              title: title.trim(),
              message: message.trim(),
              severity: severity || "info",
              target_store_id: cleanTargetId,
              target_store_name: targetStoreName,
              active: active !== false,
              expires_at: expiresAt?.trim() ? expiresAt.trim() : null,
              created_by: req.user?.name || "SuperAdmin",
            },
          ])
          .select()
          .single();
        if (error) throw error;
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_announcement",
          targetStoreId: cleanTargetId,
          targetStoreName,
          summary: `Yangi e'lon yuborildi: "${title.trim()}" (${targetStoreName})`,
        });
        return res.json(toFeAnnouncement(data));
      }

      const db = readLocalDb();
      if (!db.saas_announcements) db.saas_announcements = [];
      if (cleanTargetId) {
        const st = (db.stores || []).find((s) => s.id === cleanTargetId);
        if (st?.name) targetStoreName = st.name;
      }
      const item = {
        id: annId,
        title: title.trim(),
        message: message.trim(),
        severity: severity || "info",
        targetStoreId: cleanTargetId,
        targetStoreName,
        active: active !== false,
        expiresAt: expiresAt?.trim() ? expiresAt.trim() : null,
        createdBy: req.user?.name || "SuperAdmin",
        createdAt: new Date().toISOString(),
      };
      db.saas_announcements.unshift(item);
      writeLocalDb(db);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "create_announcement",
        targetStoreId: cleanTargetId,
        targetStoreName,
        summary: `Yangi e'lon yuborildi: "${title.trim()}" (${targetStoreName})`,
      });
      return res.json(toFeAnnouncement(item));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.put(
  "/announcements/:annId",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateAnnouncementSchema),
  async (req, res) => {
    const { annId } = req.params;
    const body = req.body;
    try {
      if (isSupabaseConfigured) {
        const dbPatch = {};
        if (body.title !== undefined) dbPatch.title = body.title.trim();
        if (body.message !== undefined) dbPatch.message = body.message.trim();
        if (body.severity !== undefined) dbPatch.severity = body.severity;
        if (body.active !== undefined) dbPatch.active = body.active;
        if (body.expiresAt !== undefined) {
          dbPatch.expires_at = body.expiresAt?.trim() ? body.expiresAt.trim() : null;
        }
        if (body.targetStoreId !== undefined) {
          const cleanTargetId =
            body.targetStoreId && body.targetStoreId.trim() ? body.targetStoreId.trim() : null;
          let targetStoreName = "Barcha do'konlar";
          if (cleanTargetId) {
            const { data: st } = await supabaseClient
              .from("stores")
              .select("name")
              .eq("id", cleanTargetId)
              .maybeSingle();
            if (st?.name) targetStoreName = st.name;
          }
          dbPatch.target_store_id = cleanTargetId;
          dbPatch.target_store_name = targetStoreName;
        }
        const { data, error } = await supabaseClient
          .from("saas_announcements")
          .update(dbPatch)
          .eq("id", annId)
          .select()
          .single();
        if (error) throw error;
        const mapped = toFeAnnouncement(data);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "update_announcement",
          targetStoreId: mapped.targetStoreId,
          targetStoreName: mapped.targetStoreName,
          summary: `E'lon yangilandi: "${mapped.title}"`,
        });
        return res.json(mapped);
      }

      const db = readLocalDb();
      if (!db.saas_announcements) db.saas_announcements = [];
      const idx = db.saas_announcements.findIndex((a) => a.id === annId);
      if (idx === -1) return res.status(404).json({ error: "E'lon topilmadi" });

      const patch = { ...body };
      if (patch.title !== undefined) patch.title = patch.title.trim();
      if (patch.message !== undefined) patch.message = patch.message.trim();
      if (patch.expiresAt !== undefined) {
        patch.expiresAt = patch.expiresAt?.trim() ? patch.expiresAt.trim() : null;
      }
      if (patch.targetStoreId !== undefined) {
        const cleanTargetId =
          patch.targetStoreId && patch.targetStoreId.trim() ? patch.targetStoreId.trim() : null;
        let targetStoreName = "Barcha do'konlar";
        if (cleanTargetId) {
          const st = (db.stores || []).find((s) => s.id === cleanTargetId);
          if (st?.name) targetStoreName = st.name;
        }
        patch.targetStoreId = cleanTargetId;
        patch.targetStoreName = targetStoreName;
      }
      db.saas_announcements[idx] = { ...db.saas_announcements[idx], ...patch };
      writeLocalDb(db);
      const mapped = toFeAnnouncement(db.saas_announcements[idx]);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "update_announcement",
        targetStoreId: mapped.targetStoreId,
        targetStoreName: mapped.targetStoreName,
        summary: `E'lon yangilandi: "${mapped.title}"`,
      });
      return res.json(mapped);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/announcements/:annId",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    const { annId } = req.params;
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabaseClient.from("saas_announcements").delete().eq("id", annId);
        if (error) throw error;
      } else {
        const db = readLocalDb();
        db.saas_announcements = (db.saas_announcements || []).filter((a) => a.id !== annId);
        writeLocalDb(db);
      }
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "delete_announcement",
        summary: `E'lon o'chirildi (${annId})`,
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
