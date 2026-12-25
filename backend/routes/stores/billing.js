import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../../lib/db.js";
import { toFeStore, clearStoreMetaCache } from "../../lib/tenant.js";
import {
  validate,
  createSaasPaymentSchema,
  updateSaasPaymentSchema,
} from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import {
  extendExpiryDate,
  extendSupabaseStoreAfterPayment,
  isPaymentColMissing,
  toFePayment,
} from "./helpers.js";
import billingPlansRouter from "./billingPlans.js";

const router = express.Router();

router.use("/", billingPlansRouter);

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

export default router;
