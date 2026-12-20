import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../../lib/db.js";
import { toFeStore, clearStoreMetaCache } from "../../lib/tenant.js";
import {
  validate,
  createSaasPaymentSchema,
  updateSaasPaymentSchema,
  updateSaasPlanSchema,
} from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { getSaasPlans, toFePlan, DEFAULT_SAAS_PLANS } from "../../lib/saasPlans.js";
import {
  extendExpiryDate,
  extendSupabaseStoreAfterPayment,
  isPaymentColMissing,
  summarizePayments,
  toFePayment,
} from "./helpers.js";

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
    const {
      amount,
      months,
      plan,
      paymentMethod,
      paidAt,
      billingMonth,
      status,
      note,
      extendSubscription,
    } = req.body;
    const paymentDate =
      paidAt?.trim() || new Date(Date.now() + 5 * 3600000).toISOString().split("T")[0];
    const targetMonth = billingMonth?.trim() || paymentDate.slice(0, 7);
    const payStatus = status || "To'langan";
    const payId = `spay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const shouldExtend =
      extendSubscription !== false && Number(months) > 0 && payStatus === "To'langan";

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
          billing_month: targetMonth,
          status: payStatus,
          note: note || "",
          created_by: req.user?.name || "SuperAdmin",
        };

        let { data: createdPay, error: payErr } = await supabaseClient
          .from("saas_payments")
          .insert([newPaymentDb])
          .select()
          .single();
        if (payErr && isPaymentColMissing(payErr)) {
          const { billing_month: _bm, status: _st, ...legacyDb } = newPaymentDb;
          ({ data: createdPay, error: payErr } = await supabaseClient
            .from("saas_payments")
            .insert([legacyDb])
            .select()
            .single());
        }
        if (payErr) throw payErr;

        let updatedStore = currentStore;
        if (shouldExtend) {
          updatedStore = await extendSupabaseStoreAfterPayment(
            id,
            currentStore,
            months,
            chosenPlan,
          );
        }

        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_payment",
          targetStoreId: id,
          targetStoreName: currentStore.name,
          summary: `Obuna to'lovi (${payStatus}): ${currentStore.name} — ${Number(amount).toLocaleString("uz-UZ")} so'm (${chosenPlan}, ${targetMonth}, +${Number(months ?? 1)} oy)`,
        });
        return res.json({
          payment: toFePayment({ ...createdPay, billing_month: targetMonth, status: payStatus }),
          store: updatedStore,
        });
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
        billingMonth: targetMonth,
        status: payStatus,
        note: note || "",
        createdBy: req.user?.name || "SuperAdmin",
        createdAt: new Date().toISOString(),
      };
      db.saas_payments.unshift(newPayment);

      if (shouldExtend) {
        const nextExpiry = extendExpiryDate(currentStore.expiresAt, Number(months));
        db.stores[idx] = {
          ...db.stores[idx],
          expiresAt: nextExpiry,
          active: true,
          plan: chosenPlan,
          graceUntil: null,
          graceNote: "",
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
        summary: `Obuna to'lovi (${payStatus}): ${currentStore.name} — ${Number(amount).toLocaleString("uz-UZ")} so'm (${chosenPlan}, ${targetMonth}, +${Number(months ?? 1)} oy)`,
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

// TO'LOV STATUSINI YANGILASH (MASALAN: KUTILMOQDA -> TO'LANGAN)
router.put(
  "/payments/:paymentId",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateSaasPaymentSchema),
  async (req, res) => {
    const { paymentId } = req.params;
    const { status, amount, billingMonth, note, extendSubscription } = req.body;
    try {
      if (isSupabaseConfigured) {
        const { data: existing, error: findErr } = await supabaseClient
          .from("saas_payments")
          .select("*")
          .eq("id", paymentId)
          .maybeSingle();
        if (findErr) throw findErr;
        if (!existing) return res.status(404).json({ error: "To'lov topilmadi" });

        const updPayload = {};
        if (status !== undefined) updPayload.status = status;
        if (amount !== undefined) updPayload.amount = Number(amount);
        if (billingMonth !== undefined) updPayload.billing_month = billingMonth;
        if (note !== undefined) updPayload.note = note;

        let { data: updated, error: updErr } = await supabaseClient
          .from("saas_payments")
          .update(updPayload)
          .eq("id", paymentId)
          .select()
          .single();
        if (updErr && isPaymentColMissing(updErr)) {
          const { status: _st, billing_month: _bm, ...legacyUpd } = updPayload;
          if (Object.keys(legacyUpd).length > 0) {
            ({ data: updated, error: updErr } = await supabaseClient
              .from("saas_payments")
              .update(legacyUpd)
              .eq("id", paymentId)
              .select()
              .single());
          } else {
            updated = existing;
            updErr = null;
          }
        }
        if (updErr) throw updErr;

        let updatedStore = null;
        if (
          extendSubscription &&
          status === "To'langan" &&
          existing.status !== "To'langan" &&
          Number(existing.months || 0) > 0
        ) {
          const { data: stRow } = await supabaseClient
            .from("stores")
            .select("*")
            .eq("id", existing.store_id)
            .maybeSingle();
          if (stRow) {
            updatedStore = await extendSupabaseStoreAfterPayment(
              existing.store_id,
              toFeStore(stRow),
              existing.months,
            );
          }
        }

        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "update_payment",
          targetStoreId: existing.store_id,
          targetStoreName: existing.store_name,
          summary: `To'lov holati yangilandi (${existing.store_name}): ${status || existing.status}`,
        });
        return res.json({ payment: toFePayment(updated), store: updatedStore });
      }

      const db = readLocalDb();
      if (!db.saas_payments) db.saas_payments = [];
      const pIdx = db.saas_payments.findIndex((p) => p.id === paymentId);
      if (pIdx === -1) return res.status(404).json({ error: "To'lov topilmadi" });

      const existing = db.saas_payments[pIdx];
      const nextPayment = {
        ...existing,
        ...(status !== undefined ? { status } : {}),
        ...(amount !== undefined ? { amount: Number(amount) } : {}),
        ...(billingMonth !== undefined ? { billingMonth } : {}),
        ...(note !== undefined ? { note } : {}),
      };
      db.saas_payments[pIdx] = nextPayment;

      let updatedStore = null;
      if (
        extendSubscription &&
        status === "To'langan" &&
        existing.status !== "To'langan" &&
        Number(existing.months || 0) > 0
      ) {
        const sIdx = (db.stores || []).findIndex((s) => s.id === existing.storeId);
        if (sIdx !== -1) {
          const cur = toFeStore(db.stores[sIdx]);
          const nextExpiry = extendExpiryDate(cur.expiresAt, Number(existing.months));
          db.stores[sIdx] = {
            ...db.stores[sIdx],
            expiresAt: nextExpiry,
            active: true,
            graceUntil: null,
            graceNote: "",
          };
          updatedStore = toFeStore(db.stores[sIdx]);
          await clearStoreMetaCache(existing.storeId);
        }
      }

      writeLocalDb(db);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "update_payment",
        targetStoreId: existing.storeId,
        targetStoreName: existing.storeName,
        summary: `To'lov holati yangilandi (${existing.storeName}): ${status || existing.status}`,
      });
      return res.json({ payment: toFePayment(nextPayment), store: updatedStore });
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
