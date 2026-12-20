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
import { toFeEmployee, toDbEmployee } from "../lib/mappers.js";
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, employeeSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";
import {
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import { escapeTgHtml } from "../lib/telegram.js";

const router = express.Router();

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "employees");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("employees")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const mapped = (data || []).map(toFeEmployee);
      await setCached(cacheKey, mapped);
      res.json(mapped);
    } else {
      const db = readLocalDb();
      const filtered = (db.employees || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, validate(employeeSchema), async (req, res) => {
  const storeId = getStoreId(req);
  const e = withStoreId(
    {
      ...req.body,
      id: req.body.id || `emp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const dbObj = { ...toDbEmployee(e), store_id: storeId };
      const { data, error } = await supabaseClient
        .from("employees")
        .insert([dbObj])
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "employees"));
      const feEmp = toFeEmployee(data);
      notifyStoreOperation(storeId, req.user, {
        icon: "👷",
        title: "Yangi xodim qo'shildi",
        lines: [
          `🧑 Ism: <b>${escapeTgHtml(feEmp.name)}</b>`,
          `💼 Lavozim: <b>${escapeTgHtml(feEmp.role)}</b>`,
        ],
      });
      res.json(feEmp);
    } else {
      const db = readLocalDb();
      if (!db.employees) db.employees = [];
      db.employees.unshift(e);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "employees"));
      notifyStoreOperation(storeId, req.user, {
        icon: "👷",
        title: "Yangi xodim qo'shildi",
        lines: [
          `🧑 Ism: <b>${escapeTgHtml(e.name)}</b>`,
          `💼 Lavozim: <b>${escapeTgHtml(e.role)}</b>`,
        ],
      });
      res.json(e);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/:id", authenticateToken, validate(employeeSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const updates = req.body;
  try {
    if (isSupabaseConfigured) {
      const dbObj = toDbEmployee(updates);
      const { data, error } = await supabaseClient
        .from("employees")
        .update(dbObj)
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "employees"));
      res.json(toFeEmployee(data));
    } else {
      const db = readLocalDb();
      db.employees = (db.employees || []).map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "employees"));
      res.json(db.employees.find((x) => x.id === id && belongsToStore(x, storeId)));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", authenticateToken, requireDeleteReason, async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  try {
    if (isSupabaseConfigured) {
      const { data: existing } = await supabaseClient
        .from("employees")
        .select("id, name, role")
        .eq("id", id)
        .eq("store_id", storeId)
        .maybeSingle();
      const { error } = await supabaseClient
        .from("employees")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "employees"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "employee",
        entityId: id,
        label: existing?.name ? `Xodim: ${existing.name}` : `Xodim (${id})`,
      });
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const target = (db.employees || []).find((x) => x.id === id && belongsToStore(x, storeId));
      db.employees = (db.employees || []).filter(
        (x) => !(x.id === id && belongsToStore(x, storeId)),
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "employees"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "employee",
        entityId: id,
        label: target?.name ? `Xodim: ${target.name}` : `Xodim (${id})`,
      });
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
