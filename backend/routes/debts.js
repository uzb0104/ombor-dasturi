import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
} from "../lib/db.js";
import { toFeDebtPayment, toDbDebtPayment } from "../lib/mappers.js";
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, debtPaymentSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticateToken, requirePermission("/debts"), async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "debt_payments");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("debt_payments")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const mapped = (data || []).map(toFeDebtPayment);
      await setCached(cacheKey, mapped);
      res.json(mapped);
    } else {
      const db = readLocalDb();
      const filtered = (db.debt_payments || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requirePermission("/debts"),
  validate(debtPaymentSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    const p = withStoreId(
      {
        ...req.body,
        id: req.body.id || `dp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      },
      storeId,
    );
    try {
      if (isSupabaseConfigured) {
        const dbObj = { ...toDbDebtPayment(p), store_id: storeId };
        const { data, error } = await supabaseClient
          .from("debt_payments")
          .insert([dbObj])
          .select()
          .single();
        if (error) throw error;

        if (p.type === "customer") {
          await supabaseClient.rpc("decrement_customer_debt", {
            c_id: p.targetId,
            delta_debt: p.amount,
            delta_purchases: 0,
          });
        } else if (p.type === "supplier") {
          await supabaseClient.rpc("adjust_supplier_debt", { s_id: p.targetId, delta: -p.amount });
        }

        await Promise.all([
          clearCached(storeCacheKey(storeId, "debt_payments")),
          clearCached(storeCacheKey(storeId, "customers")),
          clearCached(storeCacheKey(storeId, "suppliers")),
        ]);

        res.json(toFeDebtPayment(data));
      } else {
        const db = readLocalDb();
        db.customers = (db.customers || []).map((c) => {
          if (p.type === "customer" && c.id === p.targetId && belongsToStore(c, storeId)) {
            return { ...c, debt: Math.max(0, c.debt - p.amount) };
          }
          return c;
        });
        db.suppliers = (db.suppliers || []).map((s) => {
          if (p.type === "supplier" && s.id === p.targetId && belongsToStore(s, storeId)) {
            return { ...s, debt: Math.max(0, s.debt - p.amount) };
          }
          return s;
        });
        if (!db.debt_payments) db.debt_payments = [];
        db.debt_payments.unshift(p);
        writeLocalDb(db);
        await Promise.all([
          clearCached(storeCacheKey(storeId, "debt_payments")),
          clearCached(storeCacheKey(storeId, "customers")),
          clearCached(storeCacheKey(storeId, "suppliers")),
        ]);
        res.json(p);
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
