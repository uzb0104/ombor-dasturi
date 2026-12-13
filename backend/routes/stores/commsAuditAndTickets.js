import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../../lib/db.js";
import { validate, updateTicketSchema, updateDemoRequestSchema } from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit, toFeSaasAudit } from "../../lib/saasAudit.js";
import { toFeTicket } from "../../lib/saasPlans.js";
import {
  deleteDemoRequest,
  listDemoRequests,
  updateDemoRequestStatus,
} from "../../lib/demoRequests.js";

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

// VEB-SAYTDAN KELGAN DEMO ARIZALAR (SUPER ADMIN)
router.get("/demo-requests", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    const result = await listDemoRequests();
    return res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put(
  "/demo-requests/:id",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateDemoRequestSchema),
  async (req, res) => {
    try {
      const updated = await updateDemoRequestStatus(req.params.id, req.body.status);
      if (!updated) return res.status(404).json({ error: "Ariza topilmadi" });
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/demo-requests/:id",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    try {
      await deleteDemoRequest(req.params.id);
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
