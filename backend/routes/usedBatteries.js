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
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, usedBatterySchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import { escapeTgHtml } from "../lib/telegram.js";

const router = express.Router();

function toSnakeCase(item) {
  if (!item) return item;
  const res = { ...item };
  delete res.storeId;
  if (item.customerName !== undefined) {
    res.customer_name = item.customerName;
    delete res.customerName;
  }
  if (item.factoryName !== undefined) {
    res.factory_name = item.factoryName;
    delete res.factoryName;
  }
  if (item.batteryType !== undefined) {
    res.battery_type = item.batteryType;
    delete res.batteryType;
  }
  if (item.weightKg !== undefined) {
    res.weight_kg = item.weightKg;
    delete res.weightKg;
  }
  if (item.pricePerKg !== undefined) {
    res.price_per_kg = item.pricePerKg;
    delete res.pricePerKg;
  }
  if (item.totalAmount !== undefined) {
    res.total_amount = item.totalAmount;
    delete res.totalAmount;
  }
  if (item.paymentMethod !== undefined) {
    res.payment_method = item.paymentMethod;
    delete res.paymentMethod;
  }
  return res;
}

function toCamelCase(item) {
  if (!item) return item;
  return {
    id: item.id,
    date: item.date,
    type: item.type,
    customerName: item.customer_name || item.customerName,
    factoryName: item.factory_name || item.factoryName,
    batteryType: item.battery_type || item.batteryType,
    weightKg: item.weight_kg !== undefined ? Number(item.weight_kg) : Number(item.weightKg || 0),
    pricePerKg:
      item.price_per_kg !== undefined && item.price_per_kg !== null
        ? Number(item.price_per_kg)
        : item.pricePerKg
          ? Number(item.pricePerKg)
          : undefined,
    totalAmount:
      item.total_amount !== undefined ? Number(item.total_amount) : Number(item.totalAmount || 0),
    paymentMethod: item.payment_method || item.paymentMethod,
    status: item.status,
    note: item.note,
  };
}

// GET all used batteries
router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "used_batteries");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("used_batteries")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });

      if (error) {
        console.warn(
          "⚠️ Supabase used_batteries o'qishda xatolik (jadval yaratilganini tekshiring):",
          error.message,
        );
        throw error;
      }

      const formatted = (data || []).map(toCamelCase);
      await setCached(cacheKey, formatted);
      res.json(formatted);
    } else {
      const db = readLocalDb();
      const filtered = (db.used_batteries || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST new used battery entry
router.post("/", authenticateToken, validate(usedBatterySchema), async (req, res) => {
  const storeId = getStoreId(req);
  const body = withStoreId(
    {
      ...req.body,
      id: req.body.id || `ub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const snakeData = { ...toSnakeCase(body), store_id: storeId };
      const { data, error } = await supabaseClient
        .from("used_batteries")
        .insert([snakeData])
        .select()
        .single();

      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "used_batteries"));
      const feBat = toCamelCase(data);
      notifyStoreOperation(storeId, req.user, {
        icon: "🔋",
        title: "Eski akkumulyator qabul qilindi",
        lines: [
          `⚡ Turi: <b>${escapeTgHtml(feBat.batteryType || "")}</b> (${Number(feBat.weightKg || 0)} kg)`,
          `💰 Narx: <b>${formatSomPlain(feBat.totalAmount || 0)}</b>`,
        ],
      });
      res.json(feBat);
    } else {
      const db = readLocalDb();
      if (!db.used_batteries) db.used_batteries = [];
      db.used_batteries.unshift(body);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "used_batteries"));
      notifyStoreOperation(storeId, req.user, {
        icon: "🔋",
        title: "Eski akkumulyator qabul qilindi",
        lines: [
          `⚡ Turi: <b>${escapeTgHtml(body.batteryType || "")}</b> (${Number(body.weightKg || 0)} kg)`,
          `💰 Narx: <b>${formatSomPlain(body.totalAmount || 0)}</b>`,
        ],
      });
      res.json(body);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update used battery entry
router.put("/:id", authenticateToken, validate(usedBatterySchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const updates = req.body;
  try {
    if (isSupabaseConfigured) {
      const snakeData = toSnakeCase(updates);
      const { data, error } = await supabaseClient
        .from("used_batteries")
        .update(snakeData)
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();

      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "used_batteries"));
      res.json(toCamelCase(data));
    } else {
      const db = readLocalDb();
      if (!db.used_batteries) db.used_batteries = [];
      db.used_batteries = db.used_batteries.map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "used_batteries"));
      res.json(db.used_batteries.find((x) => x.id === id && belongsToStore(x, storeId)));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE used battery entry
router.delete("/:id", authenticateToken, requireDeleteReason, async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  try {
    if (isSupabaseConfigured) {
      const { data: existing } = await supabaseClient
        .from("used_batteries")
        .select("id, battery_type, customer_name, total_amount")
        .eq("id", id)
        .eq("store_id", storeId)
        .maybeSingle();
      const { error } = await supabaseClient
        .from("used_batteries")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "used_batteries"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "used_battery",
        entityId: id,
        label: existing?.battery_type
          ? `Eski akkumulyator: ${existing.battery_type}`
          : `Eski akkumulyator (${id})`,
        amount: existing?.total_amount,
      });
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      if (!db.used_batteries) db.used_batteries = [];
      const target = db.used_batteries.find((x) => x.id === id && belongsToStore(x, storeId));
      db.used_batteries = db.used_batteries.filter(
        (x) => !(x.id === id && belongsToStore(x, storeId)),
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "used_batteries"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "used_battery",
        entityId: id,
        label: target?.batteryType
          ? `Eski akkumulyator: ${target.batteryType}`
          : `Eski akkumulyator (${id})`,
        amount: target?.totalAmount,
      });
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
