import express from "express";
import bcrypt from "bcryptjs";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  clearCached,
} from "../lib/db.js";
import {
  DEFAULT_STORE_ID,
  DEFAULT_STORE_CATEGORIES,
  DEFAULT_STORE_BRANCHES,
  belongsToStore,
  storeCacheKey,
  toFeStore,
  toDbStore,
  clearStoreMetaCache,
  setLocalStoreConstants,
} from "../lib/tenant.js";
import {
  validate,
  createStoreSchema,
  updateStoreSchema,
  updateStoreUserSchema,
  createSaasPaymentSchema,
  createAnnouncementSchema,
  updateAnnouncementSchema,
  updateSaasPlanSchema,
  updateTicketSchema,
} from "../lib/validators.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import { recordSaasAudit, toFeSaasAudit } from "../lib/saasAudit.js";
import { getSaasPlans, toFePlan, toFeTicket, DEFAULT_SAAS_PLANS } from "../lib/saasPlans.js";

const router = express.Router();

function toFeAnnouncement(a) {
  if (!a) return null;
  return {
    id: a.id,
    title: a.title,
    message: a.message,
    severity: a.severity || "info",
    targetStoreId: a.target_store_id ?? a.targetStoreId ?? null,
    targetStoreName: a.target_store_name ?? a.targetStoreName ?? "Barcha do'konlar",
    active: a.active !== false,
    expiresAt: a.expires_at ?? a.expiresAt ?? null,
    createdBy: a.created_by ?? a.createdBy ?? "",
    createdAt: a.created_at ?? a.createdAt ?? new Date().toISOString(),
  };
}

function toFePayment(p) {
  if (!p) return null;
  return {
    id: p.id,
    storeId: p.store_id ?? p.storeId,
    storeName: p.store_name ?? p.storeName ?? "",
    amount: Number(p.amount || 0),
    months: Number(p.months ?? 1),
    plan: p.plan || "Start",
    paymentMethod: p.payment_method ?? p.paymentMethod ?? "Naqd",
    paidAt: p.paid_at ?? p.paidAt ?? "",
    note: p.note ?? "",
    createdBy: p.created_by ?? p.createdBy ?? "",
    createdAt: p.created_at ?? p.createdAt ?? new Date().toISOString(),
  };
}

function extendExpiryDate(currentExpiresAt, months) {
  if (!months || months <= 0) return currentExpiresAt || null;
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (currentExpiresAt) {
    const cur = new Date(currentExpiresAt);
    if (!Number.isNaN(cur.getTime())) {
      const curDay = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate());
      if (curDay.getTime() > base.getTime()) {
        base.setTime(curDay.getTime());
      }
    }
  }
  base.setMonth(base.getMonth() + Number(months));
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(base.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function summarizePayments(payments) {
  const ym = new Date().toISOString().slice(0, 7);
  let totalAmount = 0;
  let thisMonthAmount = 0;
  for (const p of payments) {
    const amt = Number(p.amount || 0);
    totalAmount += amt;
    if (String(p.paidAt || "").slice(0, 7) === ym) {
      thisMonthAmount += amt;
    }
  }
  return { totalAmount, thisMonthAmount, count: payments.length };
}

// BARCHA DO'KONLAR VA STATISTIKA (SUPER ADMIN)
router.get("/", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  const currentMonth = new Date().toISOString().slice(0, 7);
  try {
    if (isSupabaseConfigured) {
      const [storesRes, usersRes, prodsRes, salesRes, payRes] = await Promise.all([
        supabaseClient.from("stores").select("*").order("created_at", { ascending: false }),
        supabaseClient.from("app_users").select("id, store_id, role"),
        supabaseClient.from("products").select("id, store_id"),
        supabaseClient.from("sales").select("id, store_id, total, date"),
        supabaseClient
          .from("saas_payments")
          .select("store_id, amount, paid_at")
          .order("paid_at", { ascending: false }),
      ]);
      if (storesRes.error) throw storesRes.error;

      const users = usersRes.data || [];
      const prods = prodsRes.data || [];
      const sales = salesRes.data || [];
      const payments = !payRes.error && Array.isArray(payRes.data) ? payRes.data : [];

      const enriched = (storesRes.data || []).map((s) => {
        const sid = s.id;
        const storeSales = sales
          .filter((x) => (x.store_id || DEFAULT_STORE_ID) === sid)
          .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
        const storePayments = payments
          .filter((p) => (p.store_id || DEFAULT_STORE_ID) === sid)
          .sort((a, b) => String(b.paid_at || "").localeCompare(String(a.paid_at || "")));
        const paidThisMonth = storePayments.some(
          (p) => String(p.paid_at || "").slice(0, 7) === currentMonth,
        );
        return {
          ...toFeStore(s),
          usersCount: users.filter(
            (u) => u.role !== "SuperAdmin" && (u.store_id || DEFAULT_STORE_ID) === sid,
          ).length,
          productsCount: prods.filter((p) => (p.store_id || DEFAULT_STORE_ID) === sid).length,
          salesCount: storeSales.length,
          totalSalesAmount: storeSales.reduce((acc, x) => acc + Number(x.total || 0), 0),
          lastSaleDate: storeSales[0]?.date || null,
          paidThisMonth,
          lastPaymentDate: storePayments[0]?.paid_at || null,
          lastPaymentAmount:
            storePayments[0]?.amount !== undefined ? Number(storePayments[0].amount) : null,
        };
      });

      return res.json(enriched);
    } else {
      const db = readLocalDb();
      const stores = Array.isArray(db.stores) ? db.stores : [];
      const users = db.app_users || [];
      const prods = db.products || [];
      const sales = db.sales || [];
      const payments = (db.saas_payments || []).map(toFePayment);

      const enriched = stores.map((s) => {
        const sid = s.id;
        const storeSales = sales
          .filter((x) => belongsToStore(x, sid))
          .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
        const storePayments = payments
          .filter((p) => p.storeId === sid)
          .sort((a, b) => String(b.paidAt || "").localeCompare(String(a.paidAt || "")));
        const paidThisMonth = storePayments.some(
          (p) => String(p.paidAt || "").slice(0, 7) === currentMonth,
        );
        return {
          ...toFeStore(s),
          usersCount: users.filter((u) => u.role !== "SuperAdmin" && belongsToStore(u, sid)).length,
          productsCount: prods.filter((p) => belongsToStore(p, sid)).length,
          salesCount: storeSales.length,
          totalSalesAmount: storeSales.reduce((acc, x) => acc + Number(x.total || 0), 0),
          lastSaleDate: storeSales[0]?.date || null,
          paidThisMonth,
          lastPaymentDate: storePayments[0]?.paidAt || null,
          lastPaymentAmount:
            storePayments[0]?.amount !== undefined ? Number(storePayments[0].amount) : null,
        };
      });

      return res.json(enriched);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// SAAS OBUNA TO'LOVLARI TARIXI (SUPER ADMIN)
router.get("/payments", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const storeFilter = typeof req.query.storeId === "string" ? req.query.storeId.trim() : "";
  try {
    if (isSupabaseConfigured) {
      let query = supabaseClient
        .from("saas_payments")
        .select("*")
        .order("paid_at", { ascending: false })
        .order("created_at", { ascending: false });
      if (storeFilter) {
        query = query.eq("store_id", storeFilter);
      }
      const { data, error } = await query;
      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          String(error.message || "").includes("saas_payments")
        ) {
          return res.json({
            payments: [],
            summary: { totalAmount: 0, thisMonthAmount: 0, count: 0 },
            tableMissing: true,
          });
        }
        throw error;
      }
      const payments = (data || []).map(toFePayment);
      return res.json({ payments, summary: summarizePayments(payments) });
    } else {
      const db = readLocalDb();
      let payments = (db.saas_payments || []).map(toFePayment);
      if (storeFilter) {
        payments = payments.filter((p) => p.storeId === storeFilter);
      }
      payments.sort((a, b) => String(b.paidAt || "").localeCompare(String(a.paidAt || "")));
      return res.json({ payments, summary: summarizePayments(payments) });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// SAAS TO'LOVNI O'CHIRISH (SUPER ADMIN)
router.delete(
  "/payments/:paymentId",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    const { paymentId } = req.params;
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabaseClient.from("saas_payments").delete().eq("id", paymentId);
        if (error) throw error;
      } else {
        const db = readLocalDb();
        db.saas_payments = (db.saas_payments || []).filter((p) => p.id !== paymentId);
        writeLocalDb(db);
      }
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "delete_payment",
        summary: `SaaS to'lov yozuvi o'chirildi (${paymentId})`,
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// SAAS SUPER ADMIN AUDIT JURNALI (DO'KONLARDAN MUTLAQO ALOHIDA)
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
    } else {
      const db = readLocalDb();
      const logs = (db.saas_audit_logs || []).map(toFeSaasAudit);
      return res.json({ logs });
    }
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

// SAAS TARIF SHABLONLARINI KO'RISH VA TAHRIRLASH (SUPER ADMIN)
router.get("/plans", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    const result = await getSaasPlans();
    return res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put(
  "/plans/:planId",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateSaasPlanSchema),
  async (req, res) => {
    const { planId } = req.params;
    const { label, monthlyPrice, maxUsers, description, modules } = req.body;
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("saas_plans")
          .upsert(
            [
              {
                id: planId,
                label: (label || planId).trim(),
                monthly_price: Number(monthlyPrice),
                max_users: Number(maxUsers),
                description: description || "",
                modules: Array.isArray(modules) ? modules : [],
                updated_at: new Date().toISOString(),
              },
            ],
            { onConflict: "id" },
          )
          .select()
          .single();
        if (error) throw error;
        const fePlan = toFePlan(data);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "update_plan",
          summary: `Tarif yangilandi: ${fePlan.label} (${Number(fePlan.monthlyPrice).toLocaleString("uz-UZ")} so'm, max ${fePlan.maxUsers} xodim)`,
        });
        return res.json(fePlan);
      } else {
        const db = readLocalDb();
        if (!Array.isArray(db.saas_plans) || db.saas_plans.length === 0) {
          db.saas_plans = structuredClone(DEFAULT_SAAS_PLANS);
        }
        const idx = db.saas_plans.findIndex((p) => p.id === planId);
        const updatedPlan = {
          id: planId,
          label: (label || planId).trim(),
          monthlyPrice: Number(monthlyPrice),
          maxUsers: Number(maxUsers),
          description: description || "",
          modules: Array.isArray(modules) ? modules : [],
        };
        if (idx === -1) db.saas_plans.push(updatedPlan);
        else db.saas_plans[idx] = updatedPlan;
        writeLocalDb(db);
        const fePlan = toFePlan(updatedPlan);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "update_plan",
          summary: `Tarif yangilandi: ${fePlan.label} (${Number(fePlan.monthlyPrice).toLocaleString("uz-UZ")} so'm, max ${fePlan.maxUsers} xodim)`,
        });
        return res.json(fePlan);
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// MIJOZLARDAN KELGAN MUROJAATLAR (SUPPORT TICKETS - SUPER ADMIN)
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
    } else {
      const db = readLocalDb();
      const tickets = (db.saas_tickets || [])
        .map(toFeTicket)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      return res.json({ tickets });
    }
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
      } else {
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
      }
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

// SAAS E'LONLAR RO'YXATI (SUPER ADMIN)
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
    } else {
      const db = readLocalDb();
      const announcements = (db.saas_announcements || []).map(toFeAnnouncement);
      return res.json({ announcements });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// YANGI E'LON YARATISH (SUPER ADMIN)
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
      } else {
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
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// E'LONNI YANGILASH / FAOLLASHTIRISH (SUPER ADMIN)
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
      } else {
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
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// E'LONNI O'CHIRISH (SUPER ADMIN)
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
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "delete_announcement",
          summary: `E'lon o'chirildi (${annId})`,
        });
        return res.json({ success: true });
      } else {
        const db = readLocalDb();
        db.saas_announcements = (db.saas_announcements || []).filter((a) => a.id !== annId);
        writeLocalDb(db);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "delete_announcement",
          summary: `E'lon o'chirildi (${annId})`,
        });
        return res.json({ success: true });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KON BATAFSIL MA'LUMOTLARI VA XODIMLARI (SUPER ADMIN)
router.get("/:id/details", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { id } = req.params;
  try {
    if (isSupabaseConfigured) {
      const [storeRes, usersRes, prodsRes, salesRes] = await Promise.all([
        supabaseClient.from("stores").select("*").eq("id", id).maybeSingle(),
        supabaseClient
          .from("app_users")
          .select("id, name, email, role, active, store_id")
          .eq("store_id", id)
          .neq("role", "SuperAdmin")
          .order("name", { ascending: true }),
        supabaseClient.from("products").select("id").eq("store_id", id),
        supabaseClient
          .from("sales")
          .select("id, total, date")
          .eq("store_id", id)
          .order("date", { ascending: false }),
      ]);
      if (storeRes.error) throw storeRes.error;
      if (!storeRes.data) return res.status(404).json({ error: "Do'kon topilmadi" });

      const users = (usersRes.data || []).map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        active: u.active !== false,
      }));
      const sales = salesRes.data || [];

      return res.json({
        ...toFeStore(storeRes.data),
        usersCount: users.length,
        productsCount: (prodsRes.data || []).length,
        salesCount: sales.length,
        totalSalesAmount: sales.reduce((acc, x) => acc + Number(x.total || 0), 0),
        lastSaleDate: sales[0]?.date || null,
        users,
      });
    } else {
      const db = readLocalDb();
      const found = (db.stores || []).find((s) => s.id === id);
      if (!found) return res.status(404).json({ error: "Do'kon topilmadi" });

      const users = (db.app_users || [])
        .filter((u) => u.role !== "SuperAdmin" && belongsToStore(u, id))
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          active: u.active !== false,
        }));
      const prods = (db.products || []).filter((p) => belongsToStore(p, id));
      const sales = (db.sales || [])
        .filter((x) => belongsToStore(x, id))
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

      return res.json({
        ...toFeStore(found),
        usersCount: users.length,
        productsCount: prods.length,
        salesCount: sales.length,
        totalSalesAmount: sales.reduce((acc, x) => acc + Number(x.total || 0), 0),
        lastSaleDate: sales[0]?.date || null,
        users,
      });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// YANGI DO'KON VA UNING ADMININI YARATISH (SUPER ADMIN)
router.post(
  "/",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(createStoreSchema),
  async (req, res) => {
    const body = req.body;
    const storeId = body.id || `store_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const adminEmail = body.adminEmail.trim().toLowerCase();
    const adminPasswordHash = bcrypt.hashSync(body.adminPassword, 10);

    const newStore = {
      id: storeId,
      name: body.name.trim(),
      ownerName: (body.ownerName || body.adminName).trim(),
      phone: body.phone || "",
      address: body.address || "",
      active: body.active !== false,
      maxUsers: Number(body.maxUsers ?? 10),
      expiresAt: body.expiresAt || null,
      plan: body.plan || "Start",
      allowedModules: Array.isArray(body.allowedModules) ? body.allowedModules : null,
      note: body.note || "",
      createdAt: new Date().toISOString(),
    };

    const newAdmin = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: body.adminName.trim(),
      email: adminEmail,
      password: adminPasswordHash,
      role: "Admin",
      permissions: [],
      active: true,
      storeId,
    };

    try {
      if (isSupabaseConfigured) {
        const { data: dupUser } = await supabaseClient
          .from("app_users")
          .select("id")
          .ilike("email", adminEmail)
          .maybeSingle();
        if (dupUser) {
          return res.status(409).json({ error: "Bu admin logini tizimda allaqachon mavjud" });
        }

        const { data: createdStore, error: storeErr } = await supabaseClient
          .from("stores")
          .insert([toDbStore(newStore)])
          .select()
          .single();
        if (storeErr) throw storeErr;

        const { error: userErr } = await supabaseClient.from("app_users").insert([
          {
            id: newAdmin.id,
            name: newAdmin.name,
            email: newAdmin.email,
            password: newAdmin.password,
            role: newAdmin.role,
            permissions: newAdmin.permissions,
            active: newAdmin.active,
            store_id: storeId,
          },
        ]);
        if (userErr) {
          await supabaseClient.from("stores").delete().eq("id", storeId);
          throw userErr;
        }

        // Seed default categories and branches for the new store
        await Promise.allSettled([
          supabaseClient
            .from("categories")
            .insert(DEFAULT_STORE_CATEGORIES.map((name) => ({ store_id: storeId, name }))),
          supabaseClient
            .from("branches")
            .insert(DEFAULT_STORE_BRANCHES.map((name) => ({ store_id: storeId, name }))),
          supabaseClient
            .from("app_settings")
            .upsert([{ id: storeId, store_id: storeId, usd_rate: 12835, usd_rate_mode: "cbu" }], {
              onConflict: "id",
            }),
        ]);

        await clearStoreMetaCache(storeId);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_store",
          targetStoreId: storeId,
          targetStoreName: newStore.name,
          summary: `Yangi do'kon yaratildi: "${newStore.name}" (Tarif: ${newStore.plan})`,
        });
        return res.json({
          ...toFeStore(createdStore),
          usersCount: 1,
          productsCount: 0,
          salesCount: 0,
          totalSalesAmount: 0,
        });
      } else {
        const db = readLocalDb();
        if (!db.stores) db.stores = [];
        if (!db.app_users) db.app_users = [];

        if (db.app_users.some((u) => u.email.trim().toLowerCase() === adminEmail)) {
          return res.status(409).json({ error: "Bu admin logini tizimda allaqachon mavjud" });
        }

        db.stores.unshift(newStore);
        db.app_users.unshift(newAdmin);
        setLocalStoreConstants(db, "categories", storeId, [...DEFAULT_STORE_CATEGORIES]);
        setLocalStoreConstants(db, "branches", storeId, [...DEFAULT_STORE_BRANCHES]);
        setLocalStoreConstants(db, "vehicle_brands", storeId, []);
        setLocalStoreConstants(db, "incoming_categories", storeId, []);
        if (!db.store_settings) db.store_settings = {};
        db.store_settings[storeId] = { usdRate: 12835, usdRateMode: "cbu", cbuRate: null };

        writeLocalDb(db);
        await clearStoreMetaCache(storeId);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_store",
          targetStoreId: storeId,
          targetStoreName: newStore.name,
          summary: `Yangi do'kon yaratildi: "${newStore.name}" (Tarif: ${newStore.plan})`,
        });
        return res.json({
          ...newStore,
          usersCount: 1,
          productsCount: 0,
          salesCount: 0,
          totalSalesAmount: 0,
        });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KONNI YANGILASH / BLOKLASH / OBUNANI UZAYTIRISH (SUPER ADMIN)
router.put(
  "/:id",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateStoreSchema),
  async (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("stores")
          .update(toDbStore(updates))
          .eq("id", id)
          .select()
          .single();
        if (error) throw error;
        await clearStoreMetaCache(id);
        const feStore = toFeStore(data);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action:
            updates.active === false
              ? "block_store"
              : updates.active === true
                ? "activate_store"
                : "update_store",
          targetStoreId: id,
          targetStoreName: feStore.name,
          summary:
            updates.active === false
              ? `Do'kon bloklandi: "${feStore.name}"`
              : updates.active === true && Object.keys(updates).length === 1
                ? `Do'kon faollashtirildi: "${feStore.name}"`
                : `Do'kon ma'lumotlari yangilandi: "${feStore.name}"`,
        });
        return res.json(feStore);
      } else {
        const db = readLocalDb();
        if (!db.stores) db.stores = [];
        const idx = db.stores.findIndex((s) => s.id === id);
        if (idx === -1) return res.status(404).json({ error: "Do'kon topilmadi" });
        db.stores[idx] = { ...db.stores[idx], ...updates };
        writeLocalDb(db);
        await clearStoreMetaCache(id);
        const feStore = toFeStore(db.stores[idx]);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action:
            updates.active === false
              ? "block_store"
              : updates.active === true
                ? "activate_store"
                : "update_store",
          targetStoreId: id,
          targetStoreName: feStore.name,
          summary:
            updates.active === false
              ? `Do'kon bloklandi: "${feStore.name}"`
              : updates.active === true && Object.keys(updates).length === 1
                ? `Do'kon faollashtirildi: "${feStore.name}"`
                : `Do'kon ma'lumotlari yangilandi: "${feStore.name}"`,
        });
        return res.json(feStore);
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KON XODIMI PAROLINI TIKLASH YOKI FAOLLIGINI O'ZGARTIRISH (SUPER ADMIN)
router.put(
  "/:storeId/users/:userId",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateStoreUserSchema),
  async (req, res) => {
    const { storeId, userId } = req.params;
    const { password, active } = req.body;
    const patch = {};
    if (password !== undefined) {
      patch.password = bcrypt.hashSync(password, 10);
    }
    if (active !== undefined) {
      patch.active = active;
    }

    try {
      if (isSupabaseConfigured) {
        const { data: existing, error: findErr } = await supabaseClient
          .from("app_users")
          .select("id, role, store_id")
          .eq("id", userId)
          .eq("store_id", storeId)
          .maybeSingle();
        if (findErr) throw findErr;
        if (!existing || existing.role === "SuperAdmin") {
          return res.status(404).json({ error: "Xodim topilmadi" });
        }

        const { data: updated, error: updErr } = await supabaseClient
          .from("app_users")
          .update(patch)
          .eq("id", userId)
          .eq("store_id", storeId)
          .select("id, name, email, role, active")
          .single();
        if (updErr) throw updErr;
        await clearCached(storeCacheKey(storeId, "users"));
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: password !== undefined ? "reset_user_password" : "toggle_store_user",
          targetStoreId: storeId,
          summary:
            password !== undefined
              ? `Xodim paroli tiklandi: ${updated.name} (${updated.email})`
              : `Xodim holati o'zgartirildi: ${updated.name} -> ${updated.active !== false ? "Faol" : "Blok"}`,
        });
        return res.json({
          id: updated.id,
          name: updated.name,
          email: updated.email,
          role: updated.role,
          active: updated.active !== false,
        });
      } else {
        const db = readLocalDb();
        if (!db.app_users) db.app_users = [];
        const idx = db.app_users.findIndex(
          (u) => u.id === userId && u.role !== "SuperAdmin" && belongsToStore(u, storeId),
        );
        if (idx === -1) return res.status(404).json({ error: "Xodim topilmadi" });
        db.app_users[idx] = { ...db.app_users[idx], ...patch };
        writeLocalDb(db);
        await clearCached(storeCacheKey(storeId, "users"));
        const updated = db.app_users[idx];
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: password !== undefined ? "reset_user_password" : "toggle_store_user",
          targetStoreId: storeId,
          summary:
            password !== undefined
              ? `Xodim paroli tiklandi: ${updated.name} (${updated.email})`
              : `Xodim holati o'zgartirildi: ${updated.name} -> ${updated.active !== false ? "Faol" : "Blok"}`,
        });
        return res.json({
          id: updated.id,
          name: updated.name,
          email: updated.email,
          role: updated.role,
          active: updated.active !== false,
        });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KON UCHUN OBUNA TO'LOVI QABUL QILISH (SUPER ADMIN)
router.post(
  "/:id/payments",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(createSaasPaymentSchema),
  async (req, res) => {
    const { id } = req.params;
    const { amount, months, plan, paymentMethod, paidAt, note, extendSubscription } = req.body;
    const paymentDate = paidAt?.trim() || new Date().toISOString().split("T")[0];
    const payId = `spay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    try {
      if (isSupabaseConfigured) {
        const { data: storeRow, error: storeFindErr } = await supabaseClient
          .from("stores")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        if (storeFindErr) throw storeFindErr;
        if (!storeRow) return res.status(404).json({ error: "Do'kon topilmadi" });

        const currentStore = toFeStore(storeRow);
        const chosenPlan = plan || currentStore.plan || "Start";
        const newPaymentDb = {
          id: payId,
          store_id: id,
          store_name: currentStore.name,
          amount: Number(amount),
          months: Number(months ?? 1),
          plan: chosenPlan,
          payment_method: paymentMethod || "Naqd",
          paid_at: paymentDate,
          note: note || "",
          created_by: req.user?.name || "SuperAdmin",
        };

        const { data: createdPay, error: payErr } = await supabaseClient
          .from("saas_payments")
          .insert([newPaymentDb])
          .select()
          .single();
        if (payErr) throw payErr;

        let updatedStore = currentStore;
        if (extendSubscription !== false && Number(months) > 0) {
          const nextExpiry = extendExpiryDate(currentStore.expiresAt, Number(months));
          const { data: updRow, error: updErr } = await supabaseClient
            .from("stores")
            .update(toDbStore({ expiresAt: nextExpiry, active: true, plan: chosenPlan }))
            .eq("id", id)
            .select()
            .single();
          if (updErr) throw updErr;
          updatedStore = toFeStore(updRow);
          await clearStoreMetaCache(id);
        }

        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_payment",
          targetStoreId: id,
          targetStoreName: currentStore.name,
          summary: `Obuna to'lovi qabul qilindi: ${currentStore.name} — ${Number(amount).toLocaleString("uz-UZ")} so'm (${chosenPlan}, +${Number(months ?? 1)} oy)`,
        });
        return res.json({ payment: toFePayment(createdPay), store: updatedStore });
      } else {
        const db = readLocalDb();
        if (!db.stores) db.stores = [];
        if (!db.saas_payments) db.saas_payments = [];
        const idx = db.stores.findIndex((s) => s.id === id);
        if (idx === -1) return res.status(404).json({ error: "Do'kon topilmadi" });

        const currentStore = toFeStore(db.stores[idx]);
        const chosenPlan = plan || currentStore.plan || "Start";
        const newPayment = {
          id: payId,
          storeId: id,
          storeName: currentStore.name,
          amount: Number(amount),
          months: Number(months ?? 1),
          plan: chosenPlan,
          paymentMethod: paymentMethod || "Naqd",
          paidAt: paymentDate,
          note: note || "",
          createdBy: req.user?.name || "SuperAdmin",
          createdAt: new Date().toISOString(),
        };
        db.saas_payments.unshift(newPayment);

        if (extendSubscription !== false && Number(months) > 0) {
          const nextExpiry = extendExpiryDate(currentStore.expiresAt, Number(months));
          db.stores[idx] = {
            ...db.stores[idx],
            expiresAt: nextExpiry,
            active: true,
            plan: chosenPlan,
          };
          await clearStoreMetaCache(id);
        }

        writeLocalDb(db);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_payment",
          targetStoreId: id,
          targetStoreName: currentStore.name,
          summary: `Obuna to'lovi qabul qilindi: ${currentStore.name} — ${Number(amount).toLocaleString("uz-UZ")} so'm (${chosenPlan}, +${Number(months ?? 1)} oy)`,
        });
        return res.json({
          payment: toFePayment(newPayment),
          store: toFeStore(db.stores[idx]),
        });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KONNI O'CHIRISH (SUPER ADMIN)
router.delete("/:id", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { id } = req.params;
  if (id === DEFAULT_STORE_ID) {
    return res.status(400).json({ error: "Asosiy do'konni o'chirib bo'lmaydi" });
  }
  try {
    if (isSupabaseConfigured) {
      const tables = [
        "saas_tickets",
        "saas_payments",
        "audit_logs",
        "debt_payments",
        "used_batteries",
        "incoming",
        "expenses",
        "sales",
        "products",
        "customers",
        "suppliers",
        "employees",
        "app_users",
        "categories",
        "vehicle_brands",
        "branches",
        "incoming_categories",
        "app_settings",
      ];
      for (const tbl of tables) {
        await supabaseClient.from(tbl).delete().eq("store_id", id);
      }
      const { error } = await supabaseClient.from("stores").delete().eq("id", id);
      if (error) throw error;
      await clearStoreMetaCache(id);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "delete_store",
        targetStoreId: id,
        summary: `Do'kon butunlay o'chirildi (${id})`,
      });
      return res.json({ success: true });
    } else {
      const db = readLocalDb();
      const target = (db.stores || []).find((s) => s.id === id);
      db.stores = (db.stores || []).filter((s) => s.id !== id);
      const listKeys = [
        "saas_tickets",
        "saas_payments",
        "app_users",
        "products",
        "customers",
        "suppliers",
        "employees",
        "sales",
        "expenses",
        "incoming",
        "debt_payments",
        "audit_logs",
        "price_history",
        "used_batteries",
      ];
      for (const k of listKeys) {
        if (Array.isArray(db[k])) {
          db[k] = db[k].filter((x) => x.storeId !== id);
        }
      }
      if (db.store_constants) delete db.store_constants[id];
      if (db.store_settings) delete db.store_settings[id];
      writeLocalDb(db);
      await clearStoreMetaCache(id);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "delete_store",
        targetStoreId: id,
        targetStoreName: target?.name || "",
        summary: `Do'kon butunlay o'chirildi: ${target?.name || id}`,
      });
      return res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
