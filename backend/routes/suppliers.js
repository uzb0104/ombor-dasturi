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
import { toDbSupplier, toFeSupplier } from "../lib/mappers.js";
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { authenticateToken } from "../middleware/auth.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import { validate, supplierSchema, supplierCreditSchema } from "../lib/validators.js";
import { escapeTgHtml } from "../lib/telegram.js";
import { adjustSupplierDebtSafe } from "../services/incomingService.js";

const router = express.Router();

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "suppliers");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("suppliers")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const mapped = (data || []).map(toFeSupplier);
      await setCached(cacheKey, mapped);
      res.json(mapped);
    } else {
      const db = readLocalDb();
      const filtered = (db.suppliers || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, validate(supplierSchema), async (req, res) => {
  const storeId = getStoreId(req);
  const s = withStoreId(
    {
      ...req.body,
      id: req.body.id || `sup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("suppliers")
        .insert([{ ...toDbSupplier(s), store_id: storeId }])
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "suppliers"));
      const feSup = toFeSupplier(data);
      notifyStoreOperation(storeId, req.user, {
        icon: "🚚",
        title:
          Number(feSup.debt || 0) > 0
            ? "Ta'minotchidan qarzga tovar olindi"
            : "Yangi ta'minotchi qo'shildi",
        lines: [
          `🏢 Nomi: <b>${escapeTgHtml(feSup.name)}</b>`,
          feSup.deliveredProduct ? `📦 Tovar: <b>${escapeTgHtml(feSup.deliveredProduct)}</b>` : "",
          Number(feSup.debt || 0) > 0 ? `📌 Qarz: <b>${formatSomPlain(feSup.debt)}</b>` : "",
        ],
      });
      res.json(feSup);
    } else {
      const db = readLocalDb();
      if (!db.suppliers) db.suppliers = [];
      db.suppliers.unshift(s);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "suppliers"));
      notifyStoreOperation(storeId, req.user, {
        icon: "🚚",
        title:
          Number(s.debt || 0) > 0
            ? "Ta'minotchidan qarzga tovar olindi"
            : "Yangi ta'minotchi qo'shildi",
        lines: [
          `🏢 Nomi: <b>${escapeTgHtml(s.name)}</b>`,
          s.deliveredProduct ? `📦 Tovar: <b>${escapeTgHtml(s.deliveredProduct)}</b>` : "",
          Number(s.debt || 0) > 0 ? `📌 Qarz: <b>${formatSomPlain(s.debt)}</b>` : "",
        ],
      });
      res.json(s);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post(
  "/:id/add-debt",
  authenticateToken,
  validate(supplierCreditSchema),
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    const { amount, product, quantity, note } = req.body;
    try {
      let supplierName = id;
      let nextSupplier = null;
      const desc = [product?.trim(), note?.trim()].filter(Boolean).join(" — ");

      if (isSupabaseConfigured) {
        const { data: existing, error: fetchErr } = await supabaseClient
          .from("suppliers")
          .select("*")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (fetchErr) throw fetchErr;
        if (!existing) return res.status(404).json({ error: "Ta'minotchi topilmadi" });

        supplierName = existing.name;
        await adjustSupplierDebtSafe(id, amount, storeId);

        const metaUpdate = {};
        if (desc) metaUpdate.delivered_product = desc;
        if (quantity !== undefined) metaUpdate.delivered_quantity = quantity;
        if (Object.keys(metaUpdate).length > 0) {
          await supabaseClient
            .from("suppliers")
            .update(metaUpdate)
            .eq("id", id)
            .eq("store_id", storeId);
        }

        const { data: refreshed, error: refreshErr } = await supabaseClient
          .from("suppliers")
          .select("*")
          .eq("id", id)
          .eq("store_id", storeId)
          .single();
        if (refreshErr) throw refreshErr;
        await clearCached(storeCacheKey(storeId, "suppliers"));
        nextSupplier = toFeSupplier(refreshed);
      } else {
        const db = readLocalDb();
        const target = (db.suppliers || []).find((x) => x.id === id && belongsToStore(x, storeId));
        if (!target) return res.status(404).json({ error: "Ta'minotchi topilmadi" });

        supplierName = target.name;
        await adjustSupplierDebtSafe(id, amount, storeId, db);
        db.suppliers = (db.suppliers || []).map((x) => {
          if (x.id === id && belongsToStore(x, storeId)) {
            return {
              ...x,
              deliveredProduct: desc || x.deliveredProduct || "",
              deliveredQuantity: quantity !== undefined ? quantity : x.deliveredQuantity || 0,
              storeId,
            };
          }
          return x;
        });
        writeLocalDb(db);
        await clearCached(storeCacheKey(storeId, "suppliers"));
        nextSupplier = db.suppliers.find((x) => x.id === id && belongsToStore(x, storeId));
      }

      notifyStoreOperation(storeId, req.user, {
        icon: "📌",
        title: "Ta'minotchidan qarzga tovar olindi",
        lines: [
          `🏢 Ta'minotchi: <b>${escapeTgHtml(supplierName)}</b>`,
          desc ? `📦 Tovar / izoh: <b>${escapeTgHtml(desc)}</b>` : "",
          `➕ Qo'shilgan qarz: <b>${formatSomPlain(amount)}</b>`,
          nextSupplier ? `💳 Jami qarz: <b>${formatSomPlain(nextSupplier.debt || 0)}</b>` : "",
        ],
      });
      res.json(nextSupplier);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.put("/:id", authenticateToken, validate(supplierSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const updates = req.body;
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("suppliers")
        .update(toDbSupplier(updates))
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json(toFeSupplier(data));
    } else {
      const db = readLocalDb();
      db.suppliers = (db.suppliers || []).map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json(db.suppliers.find((x) => x.id === id && belongsToStore(x, storeId)));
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
        .from("suppliers")
        .select("id, name, debt")
        .eq("id", id)
        .eq("store_id", storeId)
        .maybeSingle();
      const { error } = await supabaseClient
        .from("suppliers")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "suppliers"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "supplier",
        entityId: id,
        label: existing?.name ? `Ta'minotchi: ${existing.name}` : `Ta'minotchi (${id})`,
        amount: existing?.debt,
      });
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const target = (db.suppliers || []).find((x) => x.id === id && belongsToStore(x, storeId));
      db.suppliers = (db.suppliers || []).filter(
        (x) => !(x.id === id && belongsToStore(x, storeId)),
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "suppliers"));
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "supplier",
        entityId: id,
        label: target?.name ? `Ta'minotchi: ${target.name}` : `Ta'minotchi (${id})`,
        amount: target?.debt,
      });
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
