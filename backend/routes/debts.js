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
import {
  getStoreId,
  getRequestBranch,
  getWriteBranch,
  belongsToStore,
  belongsToBranch,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { safeSupabaseInsertWithBranch } from "../lib/branchDb.js";
import { validate, debtPaymentSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { formatSomPlain, notifyStoreOperation } from "../lib/storeActivity.js";
import { escapeTgHtml } from "../lib/telegram.js";

const router = express.Router();

router.get("/", authenticateToken, requirePermission("/debts"), async (req, res) => {
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  const cacheKey = storeCacheKey(storeId, "debt_payments");
  try {
    let payments = await getCached(cacheKey);
    if (!payments) {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("debt_payments")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false });
        if (error) throw error;

        payments = (data || []).map(toFeDebtPayment);
        await setCached(cacheKey, payments);
      } else {
        const db = readLocalDb();
        payments = (db.debt_payments || [])
          .filter((x) => belongsToStore(x, storeId))
          .map((x) => ({ ...x, branch: x.branch || "Asosiy ombor" }));
        await setCached(cacheKey, payments);
      }
    }
    res.json(payments.filter((x) => belongsToBranch(x, activeBranch)));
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
    const branch = getWriteBranch(req);
    const p = withStoreId(
      {
        ...req.body,
        branch,
        id: req.body.id || `dp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      },
      storeId,
    );
    try {
      if (isSupabaseConfigured) {
        if (p.type === "customer" || p.type === "supplier") {
          const table = p.type === "customer" ? "customers" : "suppliers";
          const { data: targetRow, error: targetErr } = await supabaseClient
            .from(table)
            .select("id")
            .eq("id", p.targetId)
            .eq("store_id", storeId)
            .maybeSingle();
          if (targetErr) throw targetErr;
          if (!targetRow) {
            return res.status(404).json({
              error: p.type === "customer" ? "Mijoz topilmadi" : "Ta'minotchi topilmadi",
            });
          }
        }

        const dbObj = { ...toDbDebtPayment(p), store_id: storeId };
        const data = await safeSupabaseInsertWithBranch("debt_payments", dbObj);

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

        const fePay = toFeDebtPayment(data);
        notifyStoreOperation(storeId, req.user, {
          icon: "💳",
          title: p.type === "supplier" ? "Ta'minotchiga qarz to'landi" : "Mijozdan qarz to'lovi",
          branch: fePay.branch || branch,
          lines: [
            `👤 Shaxs: <b>${escapeTgHtml(fePay.targetName || p.targetId)}</b>`,
            `💰 Summa: <b>${formatSomPlain(fePay.amount)}</b> (${fePay.paymentMethod || "Naqd"})`,
          ],
        });
        res.json(fePay);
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
        notifyStoreOperation(storeId, req.user, {
          icon: "💳",
          title: p.type === "supplier" ? "Ta'minotchiga qarz to'landi" : "Mijozdan qarz to'lovi",
          branch: p.branch || branch,
          lines: [
            `👤 Shaxs: <b>${escapeTgHtml(p.targetName || p.targetId)}</b>`,
            `💰 Summa: <b>${formatSomPlain(p.amount)}</b> (${p.paymentMethod || "Naqd"})`,
          ],
        });
        res.json(p);
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
