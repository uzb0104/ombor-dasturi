import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../../lib/db.js";
import { toFeStore, toDbStore, clearStoreMetaCache } from "../../lib/tenant.js";
import { validate, createSaasPaymentSchema, updateSaasPlanSchema } from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { getSaasPlans, toFePlan, DEFAULT_SAAS_PLANS } from "../../lib/saasPlans.js";
import { extendExpiryDate, summarizePayments, toFePayment } from "./helpers.js";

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
      }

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
