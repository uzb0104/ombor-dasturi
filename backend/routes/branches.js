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
  DEFAULT_STORE_BRANCHES,
  belongsToStore,
  getLocalStoreConstants,
  getStoreById,
  getStoreId,
  getUserBranch,
  setLocalStoreConstants,
  storeCacheKey,
} from "../lib/tenant.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";

const router = express.Router();

// GET ALL BRANCHES
router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "branches");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("branches")
        .select("name")
        .eq("store_id", storeId);
      if (error) throw error;
      const resData = (data || []).map((br) => br.name);
      await setCached(cacheKey, resData);
      res.json(resData);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      await setCached(cacheKey, list);
      res.json(list);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// CREATE BRANCH
router.post("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  if (getUserBranch(req)) {
    return res.status(403).json({ error: "Filiallarni faqat Bosh do'kon Admini yaratishi mumkin" });
  }
  const storeId = getStoreId(req);
  const { name } = req.body;
  if (!name || !name.trim())
    return res.status(400).json({ error: "Filial nomi kiritilishi shart" });
  try {
    const n = name.trim();
    const store = await getStoreById(storeId);
    const maxBranches = Number(store?.maxBranches || 0);

    if (isSupabaseConfigured) {
      const { data: existingList } = await supabaseClient
        .from("branches")
        .select("name")
        .eq("store_id", storeId);
      if (maxBranches > 0 && (existingList?.length || 0) >= maxBranches) {
        return res.status(403).json({
          error: `Filial limiti to'lgan (maksimum ${maxBranches} ta). Tarifni oshirish uchun Super Adminga murojaat qiling.`,
        });
      }
      const { data, error } = await supabaseClient
        .from("branches")
        .insert([{ store_id: storeId, name: n }])
        .select()
        .single();
      if (error) throw error;

      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);

      res.json(data);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      if (list.includes(n)) return res.status(400).json({ error: "Bu filial mavjud" });
      if (maxBranches > 0 && list.length >= maxBranches) {
        return res.status(403).json({
          error: `Filial limiti to'lgan (maksimum ${maxBranches} ta). Tarifni oshirish uchun Super Adminga murojaat qiling.`,
        });
      }
      setLocalStoreConstants(db, "branches", storeId, [...list, n]);
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);
      res.json({ name: n });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// UPDATE BRANCH
router.put("/:oldName", authenticateToken, requireRole("Admin"), async (req, res) => {
  if (getUserBranch(req)) {
    return res
      .status(403)
      .json({ error: "Filial nomini faqat Bosh do'kon Admini o'zgartira oladi" });
  }
  const storeId = getStoreId(req);
  const oldName = decodeURIComponent(req.params.oldName);
  const { name: newName } = req.body;
  if (!newName || !newName.trim())
    return res.status(400).json({ error: "Yangi nom kiritilishi shart" });
  try {
    const n = newName.trim();
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("branches")
        .update({ name: n })
        .eq("store_id", storeId)
        .eq("name", oldName)
        .select()
        .single();
      if (error) throw error;

      // Mahsulotlarning branch_stock kalitlarini ham yangi nomga o'tkazamiz
      try {
        const { data: prodRows } = await supabaseClient
          .from("products")
          .select("id, branch_stock")
          .eq("store_id", storeId);
        for (const row of prodRows || []) {
          const bs = row.branch_stock;
          if (bs && typeof bs === "object" && Object.prototype.hasOwnProperty.call(bs, oldName)) {
            const nextBs = { ...bs };
            nextBs[n] = (Number(nextBs[n]) || 0) + (Number(nextBs[oldName]) || 0);
            delete nextBs[oldName];
            await supabaseClient
              .from("products")
              .update({ branch_stock: nextBs })
              .eq("id", row.id)
              .eq("store_id", storeId);
          }
        }
      } catch {
        // branch_stock ustuni hali qo'shilmagan bo'lsa e'tiborsiz qoldiramiz
      }

      // Bog'langan jadvallardagi filial nomini ham yangilash
      const branchTables = [
        "app_users",
        "sales",
        "customers",
        "incoming",
        "expenses",
        "debt_payments",
        "cash_shifts",
        "stock_checks",
        "sale_returns",
      ];
      for (const tbl of branchTables) {
        try {
          await supabaseClient
            .from(tbl)
            .update({ branch: n })
            .eq("store_id", storeId)
            .eq("branch", oldName);
        } catch {
          // jadval yoki ustun bo'lmasa o'tkazib yuboriladi
        }
      }
      try {
        await supabaseClient
          .from("stock_transfers")
          .update({ from_branch: n })
          .eq("store_id", storeId)
          .eq("from_branch", oldName);
        await supabaseClient
          .from("stock_transfers")
          .update({ to_branch: n })
          .eq("store_id", storeId)
          .eq("to_branch", oldName);
      } catch {
        // stock_transfers bo'lmasa
      }

      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
        clearCached(storeCacheKey(storeId, "products")),
        clearCached(storeCacheKey(storeId, "users")),
        clearCached(storeCacheKey(storeId, "sales")),
        clearCached(storeCacheKey(storeId, "customers")),
      ]);

      res.json(data);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      setLocalStoreConstants(
        db,
        "branches",
        storeId,
        list.map((b) => (b === oldName ? n : b)),
      );
      if (Array.isArray(db.products)) {
        db.products = db.products.map((p) => {
          if (!belongsToStore(p, storeId) || !p.branchStock || !(oldName in p.branchStock)) {
            return p;
          }
          const nextBs = { ...p.branchStock };
          nextBs[n] = (Number(nextBs[n]) || 0) + (Number(nextBs[oldName]) || 0);
          delete nextBs[oldName];
          return { ...p, branchStock: nextBs };
        });
      }
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
        clearCached(storeCacheKey(storeId, "products")),
      ]);
      res.json({ name: n });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE BRANCH
router.delete(
  "/:name",
  authenticateToken,
  requireRole("Admin"),
  requireDeleteReason,
  async (req, res) => {
    if (getUserBranch(req)) {
      return res.status(403).json({ error: "Filialni faqat Bosh do'kon Admini o'chira oladi" });
    }
    const storeId = getStoreId(req);
    const name = decodeURIComponent(req.params.name);
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabaseClient
          .from("branches")
          .delete()
          .eq("store_id", storeId)
          .eq("name", name);
        if (error) throw error;

        await Promise.all([
          clearCached(storeCacheKey(storeId, "branches")),
          clearCached(storeCacheKey(storeId, "constants")),
        ]);

        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "branch",
          entityId: name,
          label: `Filial: ${name}`,
        });
        res.json({ success: true });
      } else {
        const db = readLocalDb();
        const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
        setLocalStoreConstants(
          db,
          "branches",
          storeId,
          list.filter((b) => b !== name),
        );
        writeLocalDb(db);
        await Promise.all([
          clearCached(storeCacheKey(storeId, "branches")),
          clearCached(storeCacheKey(storeId, "constants")),
        ]);
        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "branch",
          entityId: name,
          label: `Filial: ${name}`,
        });
        res.json({ success: true });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
