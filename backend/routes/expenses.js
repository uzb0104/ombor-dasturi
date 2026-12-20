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
import {
  getStoreId,
  getRequestBranch,
  getWriteBranch,
  getUserBranch,
  belongsToStore,
  belongsToBranch,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { safeSupabaseInsertWithBranch, isBranchColMissing } from "../lib/branchDb.js";
import { validate, expenseSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import { escapeTgHtml } from "../lib/telegram.js";

const router = express.Router();

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  const cacheKey = storeCacheKey(storeId, "expenses");
  try {
    let expenses = await getCached(cacheKey);
    if (!expenses) {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("expenses")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false });
        if (error) throw error;

        expenses = (data || []).map((x) => ({ ...x, branch: x.branch || "Asosiy ombor" }));
        await setCached(cacheKey, expenses);
      } else {
        const db = readLocalDb();
        expenses = (db.expenses || [])
          .filter((x) => belongsToStore(x, storeId))
          .map((x) => ({ ...x, branch: x.branch || "Asosiy ombor" }));
        await setCached(cacheKey, expenses);
      }
    }
    res.json(expenses.filter((x) => belongsToBranch(x, activeBranch)));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, validate(expenseSchema), async (req, res) => {
  const storeId = getStoreId(req);
  const branch = getWriteBranch(req);
  const e = withStoreId(
    {
      ...req.body,
      branch,
      id: req.body.id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const { storeId: _sid, ...cleanE } = e;
      const data = await safeSupabaseInsertWithBranch("expenses", { ...cleanE, store_id: storeId });
      await clearCached(storeCacheKey(storeId, "expenses"));
      notifyStoreOperation(storeId, req.user, {
        icon: "💸",
        title: "Yangi xarajat kiritildi",
        branch: data.branch || branch,
        lines: [
          `📂 Kategoriya: <b>${escapeTgHtml(e.category)}</b>`,
          `💰 Summa: <b>${formatSomPlain(e.amount)}</b>`,
          e.note ? `📝 Izoh: ${escapeTgHtml(e.note)}` : "",
        ],
      });
      res.json({ ...data, branch: data.branch || branch });
    } else {
      const db = readLocalDb();
      if (!db.expenses) db.expenses = [];
      const localExpense = {
        ...e,
        createdAt: e.createdAt || new Date().toISOString(),
      };
      db.expenses.unshift(localExpense);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "expenses"));
      notifyStoreOperation(storeId, req.user, {
        icon: "💸",
        title: "Yangi xarajat kiritildi",
        branch: localExpense.branch || branch,
        lines: [
          `📂 Kategoriya: <b>${escapeTgHtml(localExpense.category)}</b>`,
          `💰 Summa: <b>${formatSomPlain(localExpense.amount)}</b>`,
          localExpense.note ? `📝 Izoh: ${escapeTgHtml(localExpense.note)}` : "",
        ],
      });
      res.json(localExpense);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/:id", authenticateToken, validate(expenseSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const callerBranch = getUserBranch(req);
  const updates = { ...req.body };
  if (callerBranch) updates.branch = callerBranch;
  try {
    if (isSupabaseConfigured) {
      if (callerBranch) {
        const { data: existing } = await supabaseClient
          .from("expenses")
          .select("id, branch")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (existing && (existing.branch || "Asosiy ombor") !== callerBranch) {
          return res
            .status(403)
            .json({ error: "Boshqa filial xarajatini tahrirlash ruxsati yo'q" });
        }
      }
      let { data, error } = await supabaseClient
        .from("expenses")
        .update(updates)
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (error && isBranchColMissing(error)) {
        delete updates.branch;
        const retry = await supabaseClient
          .from("expenses")
          .update(updates)
          .eq("id", id)
          .eq("store_id", storeId)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "expenses"));
      notifyStoreOperation(storeId, req.user, {
        icon: "✏️",
        title: "Xarajat tahrirlandi",
        branch: data.branch || callerBranch || "",
        lines: [
          `📂 Kategoriya: <b>${escapeTgHtml(data.category)}</b>`,
          `💰 Summa: <b>${formatSomPlain(data.amount)}</b>`,
        ],
      });
      res.json(data);
    } else {
      const db = readLocalDb();
      const target = (db.expenses || []).find((x) => x.id === id && belongsToStore(x, storeId));
      if (target && callerBranch && !belongsToBranch(target, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial xarajatini tahrirlash ruxsati yo'q" });
      }
      db.expenses = (db.expenses || []).map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "expenses"));
      const updatedExp = db.expenses.find((x) => x.id === id && belongsToStore(x, storeId));
      notifyStoreOperation(storeId, req.user, {
        icon: "✏️",
        title: "Xarajat tahrirlandi",
        branch: updatedExp?.branch || callerBranch || "",
        lines: [
          `📂 Kategoriya: <b>${escapeTgHtml(updatedExp?.category || "")}</b>`,
          `💰 Summa: <b>${formatSomPlain(updatedExp?.amount || 0)}</b>`,
        ],
      });
      res.json(updatedExp);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", authenticateToken, requireDeleteReason, async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const callerBranch = getUserBranch(req);
  try {
    if (isSupabaseConfigured) {
      const { data: existing } = await supabaseClient
        .from("expenses")
        .select("id, category, amount, branch")
        .eq("id", id)
        .eq("store_id", storeId)
        .maybeSingle();
      if (callerBranch && existing && (existing.branch || "Asosiy ombor") !== callerBranch) {
        return res.status(403).json({ error: "Boshqa filial xarajatini o'chirish ruxsati yo'q" });
      }
      const { error } = await supabaseClient
        .from("expenses")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "expenses"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "expense",
        entityId: id,
        label: existing?.category ? `Xarajat: ${existing.category}` : `Xarajat (${id})`,
        amount: existing?.amount,
        branch: existing?.branch || "",
      });
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const target = (db.expenses || []).find((x) => x.id === id && belongsToStore(x, storeId));
      if (target && callerBranch && !belongsToBranch(target, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial xarajatini o'chirish ruxsati yo'q" });
      }
      db.expenses = (db.expenses || []).filter((x) => !(x.id === id && belongsToStore(x, storeId)));
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "expenses"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "expense",
        entityId: id,
        label: target?.category ? `Xarajat: ${target.category}` : `Xarajat (${id})`,
        amount: target?.amount,
        branch: target?.branch || "",
      });
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
