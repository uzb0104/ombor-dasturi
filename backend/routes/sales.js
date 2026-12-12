import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
  fetchAllSupabaseRows,
} from "../lib/db.js";
import { toFeSale, toDbSale } from "../lib/mappers.js";
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, saleSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { createSaleDirectFallback, revertSaleInventoryAndDebt } from "../services/salesService.js";
import { escapeTgHtml, getRawTelegramConfig, notifyStoreAlert } from "../lib/telegram.js";

function triggerBigDiscountAlert(storeId, user, sale, items) {
  const gross = (items || []).reduce(
    (s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0),
    0,
  );
  const disc = Number(sale.discount) || 0;
  if (gross <= 0 || disc <= 0) return;
  const pct = Math.round((disc / gross) * 100);
  void getRawTelegramConfig(storeId).then(({ config }) => {
    if (!config.enabled || !config.alertOnBigDiscount || pct < config.bigDiscountPercent) return;
    const fmt = (n) => `${new Intl.NumberFormat("uz-UZ").format(Math.round(n))} so'm`;
    void notifyStoreAlert(
      storeId,
      "big_discount",
      [
        `⚠️ <b>Katta chegirma berildi (${pct}%)</b>`,
        `👤 Xodim: <b>${escapeTgHtml(user?.name || "Sotuvchi")}</b>`,
        `🧾 Sotuv: <code>${escapeTgHtml(sale.id)}</code>`,
        `💰 Jami: <b>${fmt(sale.total)}</b> (Chegirma: ${fmt(disc)})`,
      ].join("\n"),
    );
  });
}

const router = express.Router();

// GET ALL SALES
router.get("/", authenticateToken, requirePermission("/sales"), async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "sales");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      try {
        const { data: sales, error: err1 } = await fetchAllSupabaseRows((from, to) =>
          supabaseClient
            .from("sales")
            .select("*")
            .eq("store_id", storeId)
            .order("created_at", { ascending: false })
            .range(from, to),
        );
        if (err1) throw err1;

        const saleIds = (sales || []).map((s) => s.id);
        const items = [];
        for (let i = 0; i < saleIds.length; i += 200) {
          const chunkIds = saleIds.slice(i, i + 200);
          const { data: itemRows, error: err2 } = await supabaseClient
            .from("sale_items")
            .select("*")
            .in("sale_id", chunkIds);
          if (err2) throw err2;
          if (Array.isArray(itemRows)) items.push(...itemRows);
        }

        const itemsBySale = new Map();
        for (const item of items) {
          const saleItems = itemsBySale.get(item.sale_id) || [];
          saleItems.push(item);
          itemsBySale.set(item.sale_id, saleItems);
        }
        const fullSales = (sales || []).map((sale) =>
          toFeSale(sale, itemsBySale.get(sale.id) || []),
        );

        await setCached(cacheKey, fullSales);
        return res.json(fullSales);
      } catch (supabaseError) {
        console.warn(
          "⚠️ Supabase sales xatosi, mahalliy DB ga qaytilmoqda:",
          supabaseError.message,
        );
      }
    }

    const db = readLocalDb();
    const localSales = (db.sales || []).filter((s) => belongsToStore(s, storeId));
    await setCached(cacheKey, localSales);
    return res.json(localSales);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST NEW SALE
router.post(
  "/",
  authenticateToken,
  requirePermission("/sales"),
  validate(saleSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    const sale = withStoreId(
      {
        ...req.body,
        id: req.body.id || `sale_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      },
      storeId,
    );
    const { items, ...saleMeta } = sale;

    try {
      if (isSupabaseConfigured) {
        const dbSaleMeta = { ...toDbSale(saleMeta), store_id: storeId };
        let transactionSuccess = false;
        try {
          const { error: transactionError } = await supabaseClient.rpc("create_sale_atomic", {
            p_sale: dbSaleMeta,
            p_items: items,
          });
          if (!transactionError) {
            transactionSuccess = true;
          } else {
            console.warn(
              "create_sale_atomic RPC failed, falling back to direct inserts:",
              transactionError.message,
            );
          }
        } catch (rpcErr) {
          console.warn("create_sale_atomic RPC exception:", rpcErr.message);
        }

        if (!transactionSuccess) {
          await createSaleDirectFallback(sale, items, dbSaleMeta, storeId);
        }

        const { data: createdSale, error: saleError } = await supabaseClient
          .from("sales")
          .select("*")
          .eq("id", sale.id)
          .single();
        if (saleError) throw saleError;
        const { data: createdItems, error: itemError } = await supabaseClient
          .from("sale_items")
          .select("*")
          .eq("sale_id", sale.id);
        if (itemError) throw itemError;

        await Promise.all([
          clearCached(storeCacheKey(storeId, "sales")),
          clearCached(storeCacheKey(storeId, "products")),
          clearCached(storeCacheKey(storeId, "customers")),
        ]);

        triggerBigDiscountAlert(storeId, req.user, sale, items);
        res.json(toFeSale(createdSale, createdItems || []));
      } else {
        const db = readLocalDb();

        db.products = (db.products || []).map((p) => {
          if (!belongsToStore(p, storeId)) return p;
          const item = items.find((i) => i.productId === p.id);
          return item ? { ...p, quantity: Math.max(0, (p.quantity || 0) - item.qty) } : p;
        });

        if (sale.customerId) {
          db.customers = (db.customers || []).map((c) => {
            if (c.id !== sale.customerId || !belongsToStore(c, storeId)) return c;
            const debtDelta =
              sale.paymentType === "Qarz" ? Math.max(0, sale.total - (sale.paid || 0)) : 0;
            return {
              ...c,
              debt: (c.debt || 0) + debtDelta,
              totalPurchases: (c.totalPurchases || 0) + sale.total,
            };
          });
        }

        if (!db.sales) db.sales = [];
        db.sales.unshift(sale);
        writeLocalDb(db);
        await Promise.all([
          clearCached(storeCacheKey(storeId, "sales")),
          clearCached(storeCacheKey(storeId, "products")),
          clearCached(storeCacheKey(storeId, "customers")),
        ]);
        triggerBigDiscountAlert(storeId, req.user, sale, items);
        res.json(sale);
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// PUT EDIT SALE
router.put(
  "/:id",
  authenticateToken,
  requirePermission("/sales"),
  validate(saleSchema.partial()),
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    const updates = req.body;
    const { items: newItems, ...newMeta } = updates;

    try {
      if (isSupabaseConfigured) {
        const { data: oldSale, error: errOldSale } = await supabaseClient
          .from("sales")
          .select("*")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (errOldSale || !oldSale) return res.status(404).json({ error: "Sotuv topilmadi" });

        const { data: oldItems, error: errOldItems } = await supabaseClient
          .from("sale_items")
          .select("*")
          .eq("sale_id", id);
        if (errOldItems) throw errOldItems;

        await revertSaleInventoryAndDebt(oldSale, oldItems);

        const dbSaleMeta = toDbSale(newMeta);
        delete dbSaleMeta.id;
        const { data: updatedSale, error: errUpdate } = await supabaseClient
          .from("sales")
          .update(dbSaleMeta)
          .eq("id", id)
          .eq("store_id", storeId)
          .select()
          .single();
        if (errUpdate) throw errUpdate;

        let finalItems = oldItems;
        if (newItems && newItems.length > 0) {
          await supabaseClient.from("sale_items").delete().eq("sale_id", id);

          const itemsToInsert = newItems.map((i) => ({
            sale_id: id,
            product_id: i.productId,
            product_name: i.productName || null,
            qty: i.qty,
            price: i.price,
            buy_price: i.buyPrice,
          }));
          const { error: errInsertItems } = await supabaseClient
            .from("sale_items")
            .insert(itemsToInsert);
          if (errInsertItems) throw errInsertItems;
          finalItems = itemsToInsert;
        }

        const activeItems =
          newItems && newItems.length > 0
            ? newItems
            : oldItems.map((oi) => ({ productId: oi.product_id, qty: oi.qty }));
        for (const ni of activeItems) {
          await supabaseClient.rpc("decrement_product_qty", { p_id: ni.productId, p_qty: ni.qty });
        }

        const activeCustomerId =
          newMeta.customerId !== undefined ? newMeta.customerId : oldSale.customer_id;
        const activePaymentType =
          newMeta.paymentType !== undefined ? newMeta.paymentType : oldSale.payment_type;
        const activeTotal = newMeta.total !== undefined ? newMeta.total : oldSale.total;
        const activePaid = newMeta.paid !== undefined ? newMeta.paid : oldSale.paid || 0;

        if (activeCustomerId) {
          const newDebtDelta =
            activePaymentType === "Qarz" ? Math.max(0, activeTotal - activePaid) : 0;
          await supabaseClient.rpc("increment_customer_debt", {
            c_id: activeCustomerId,
            delta_debt: newDebtDelta,
            delta_purchases: activeTotal,
          });
        }

        await Promise.all([
          clearCached(storeCacheKey(storeId, "sales")),
          clearCached(storeCacheKey(storeId, "products")),
          clearCached(storeCacheKey(storeId, "customers")),
        ]);

        res.json(toFeSale(updatedSale, finalItems));
      } else {
        const db = readLocalDb();
        const oldIdx = (db.sales || []).findIndex((x) => x.id === id && belongsToStore(x, storeId));
        if (oldIdx === -1) return res.status(404).json({ error: "Sotuv topilmadi" });

        const oldSale = db.sales[oldIdx];
        const newSale = { ...oldSale, ...updates, storeId };

        db.products = (db.products || []).map((p) => {
          if (!belongsToStore(p, storeId)) return p;
          const oldItem = oldSale.items.find((oi) => oi.productId === p.id);
          return oldItem ? { ...p, quantity: (p.quantity || 0) + oldItem.qty } : p;
        });

        if (oldSale.customerId) {
          db.customers = (db.customers || []).map((c) => {
            if (c.id !== oldSale.customerId || !belongsToStore(c, storeId)) return c;
            const oldDebtDelta =
              oldSale.paymentType === "Qarz" ? Math.max(0, oldSale.total - (oldSale.paid || 0)) : 0;
            return {
              ...c,
              debt: Math.max(0, (c.debt || 0) - oldDebtDelta),
              totalPurchases: Math.max(0, (c.totalPurchases || 0) - oldSale.total),
            };
          });
        }

        db.products = db.products.map((p) => {
          if (!belongsToStore(p, storeId)) return p;
          const newItem = newSale.items.find((ni) => ni.productId === p.id);
          return newItem ? { ...p, quantity: Math.max(0, (p.quantity || 0) - newItem.qty) } : p;
        });

        if (newSale.customerId) {
          db.customers = db.customers.map((c) => {
            if (c.id !== newSale.customerId || !belongsToStore(c, storeId)) return c;
            const newDebtDelta =
              newSale.paymentType === "Qarz" ? Math.max(0, newSale.total - (newSale.paid || 0)) : 0;
            return {
              ...c,
              debt: (c.debt || 0) + newDebtDelta,
              totalPurchases: (c.totalPurchases || 0) + newSale.total,
            };
          });
        }

        db.sales[oldIdx] = newSale;
        writeLocalDb(db);
        await Promise.all([
          clearCached(storeCacheKey(storeId, "sales")),
          clearCached(storeCacheKey(storeId, "products")),
          clearCached(storeCacheKey(storeId, "customers")),
        ]);
        res.json(newSale);
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DELETE SALE
router.delete("/:id", authenticateToken, requirePermission("/sales"), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  try {
    if (isSupabaseConfigured) {
      const { data: sale } = await supabaseClient
        .from("sales")
        .select("*")
        .eq("id", id)
        .eq("store_id", storeId)
        .maybeSingle();
      if (!sale) return res.status(404).json({ error: "Sotuv topilmadi" });

      const { data: items } = await supabaseClient.from("sale_items").select("*").eq("sale_id", id);

      await revertSaleInventoryAndDebt(sale, items);

      await supabaseClient.from("sales").delete().eq("id", id).eq("store_id", storeId);

      await Promise.all([
        clearCached(storeCacheKey(storeId, "sales")),
        clearCached(storeCacheKey(storeId, "products")),
        clearCached(storeCacheKey(storeId, "customers")),
      ]);

      void notifyStoreAlert(
        storeId,
        "sale_delete",
        [
          `🚨 <b>Shubhali amal: Sotuv o'chirildi</b>`,
          `👤 O'chirdi: <b>${escapeTgHtml(req.user?.name || "Xodim")}</b>`,
          `🧾 Sotuv ID: <code>${escapeTgHtml(id)}</code>`,
          `💰 Summa: <b>${new Intl.NumberFormat("uz-UZ").format(Number(sale.total || 0))} so'm</b>`,
        ].join("\n"),
      );

      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const s = (db.sales || []).find((x) => x.id === id && belongsToStore(x, storeId));
      if (!s) return res.status(404).json({ error: "Sotuv topilmadi" });

      db.products = (db.products || []).map((p) => {
        if (!belongsToStore(p, storeId)) return p;
        const item = s.items.find((i) => i.productId === p.id);
        return item ? { ...p, quantity: p.quantity + item.qty } : p;
      });

      db.customers = (db.customers || []).map((c) => {
        if (c.id !== s.customerId || !belongsToStore(c, storeId)) return c;
        const debtDelta = s.paymentType === "Qarz" ? Math.max(0, s.total - (s.paid || 0)) : 0;
        return {
          ...c,
          debt: Math.max(0, c.debt - debtDelta),
          totalPurchases: Math.max(0, c.totalPurchases - s.total),
        };
      });

      db.sales = db.sales.filter((x) => !(x.id === id && belongsToStore(x, storeId)));
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "sales")),
        clearCached(storeCacheKey(storeId, "products")),
        clearCached(storeCacheKey(storeId, "customers")),
      ]);

      void notifyStoreAlert(
        storeId,
        "sale_delete",
        [
          `🚨 <b>Shubhali amal: Sotuv o'chirildi</b>`,
          `👤 O'chirdi: <b>${escapeTgHtml(req.user?.name || "Xodim")}</b>`,
          `🧾 Sotuv ID: <code>${escapeTgHtml(id)}</code>`,
          `💰 Summa: <b>${new Intl.NumberFormat("uz-UZ").format(Number(s.total || 0))} so'm</b>`,
        ].join("\n"),
      );

      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
