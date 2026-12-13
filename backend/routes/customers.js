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
import { toFeCustomer, toDbCustomer } from "../lib/mappers.js";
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
import { validate, customerSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  const cacheKey = storeCacheKey(storeId, "customers");
  try {
    let customers = await getCached(cacheKey);
    if (!customers) {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("customers")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false });
        if (error) throw error;

        customers = (data || []).map(toFeCustomer);
        await setCached(cacheKey, customers);
      } else {
        const db = readLocalDb();
        customers = (db.customers || [])
          .filter((x) => belongsToStore(x, storeId))
          .map((x) => ({ ...x, branch: x.branch || "Asosiy ombor" }));
        await setCached(cacheKey, customers);
      }
    }
    res.json(customers.filter((x) => belongsToBranch(x, activeBranch)));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, validate(customerSchema), async (req, res) => {
  const storeId = getStoreId(req);
  const branch = getWriteBranch(req);
  const c = withStoreId(
    {
      ...req.body,
      branch,
      id: req.body.id || `cust_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const dbObj = { ...toDbCustomer(c), store_id: storeId };
      const data = await safeSupabaseInsertWithBranch("customers", dbObj);

      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(toFeCustomer(data));
    } else {
      const db = readLocalDb();
      if (!db.customers) db.customers = [];
      db.customers.unshift(c);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(c);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/:id", authenticateToken, validate(customerSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const callerBranch = getUserBranch(req);
  const updates = { ...req.body };
  if (callerBranch) updates.branch = callerBranch;
  try {
    if (isSupabaseConfigured) {
      if (callerBranch) {
        const { data: existing } = await supabaseClient
          .from("customers")
          .select("id, branch")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (existing && (existing.branch || "Asosiy ombor") !== callerBranch) {
          return res.status(403).json({ error: "Boshqa filial mijozini tahrirlash ruxsati yo'q" });
        }
      }
      const dbObj = toDbCustomer(updates);
      let { data, error } = await supabaseClient
        .from("customers")
        .update(dbObj)
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (error && isBranchColMissing(error)) {
        delete dbObj.branch;
        const retry = await supabaseClient
          .from("customers")
          .update(dbObj)
          .eq("id", id)
          .eq("store_id", storeId)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(toFeCustomer(data));
    } else {
      const db = readLocalDb();
      const target = (db.customers || []).find((x) => x.id === id && belongsToStore(x, storeId));
      if (target && callerBranch && !belongsToBranch(target, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial mijozini tahrirlash ruxsati yo'q" });
      }
      db.customers = (db.customers || []).map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(db.customers.find((x) => x.id === id && belongsToStore(x, storeId)));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const callerBranch = getUserBranch(req);
  try {
    if (isSupabaseConfigured) {
      if (callerBranch) {
        const { data: existing } = await supabaseClient
          .from("customers")
          .select("id, branch")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (existing && (existing.branch || "Asosiy ombor") !== callerBranch) {
          return res.status(403).json({ error: "Boshqa filial mijozini o'chirish ruxsati yo'q" });
        }
      }
      const { error } = await supabaseClient
        .from("customers")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const target = (db.customers || []).find((x) => x.id === id && belongsToStore(x, storeId));
      if (target && callerBranch && !belongsToBranch(target, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial mijozini o'chirish ruxsati yo'q" });
      }
      db.customers = (db.customers || []).filter(
        (x) => !(x.id === id && belongsToStore(x, storeId)),
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
