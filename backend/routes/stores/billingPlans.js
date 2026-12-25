import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../../lib/db.js";
import { validate, updateSaasPlanSchema } from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { getSaasPlans, toFePlan, DEFAULT_SAAS_PLANS } from "../../lib/saasPlans.js";
import { summarizePayments, toFePayment } from "./helpers.js";

const router = express.Router();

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
    }

    const db = readLocalDb();
    let payments = (db.saas_payments || []).map(toFePayment);
    if (storeFilter) {
      payments = payments.filter((p) => p.storeId === storeFilter);
    }
    payments.sort((a, b) => String(b.paidAt || "").localeCompare(String(a.paidAt || "")));
    return res.json({ payments, summary: summarizePayments(payments) });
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
    const { label, monthlyPrice, maxUsers, maxBranches, description, modules } = req.body;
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
                max_branches: Number(maxBranches ?? 3),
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
      }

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
        maxBranches: Number(maxBranches ?? 3),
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
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
