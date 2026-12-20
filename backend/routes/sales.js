import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  fetchAllSupabaseRows,
} from "../lib/db.js";
import { toFeSale, toDbSale } from "../lib/mappers.js";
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
import { applyBranchStockDelta, isBranchColMissing } from "../lib/branchDb.js";
import { validate, saleSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import {
  applyLocalCustomerSaleDelta,
  clearSalesCaches,
  createSaleDirectFallback,
  itemsToDeltas,
  revertSaleInventoryAndDebt,
  triggerBigDiscountAlert,
  triggerSaleDeleteAlert,
} from "../services/salesService.js";

const router = express.Router();

// GET ALL SALES
router.get("/", authenticateToken, requirePermission("/sales"), async (req, res) => {
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  const cacheKey = storeCacheKey(storeId, "sales");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached.filter((x) => belongsToBranch(x, activeBranch)));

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
        return res.json(fullSales.filter((x) => belongsToBranch(x, activeBranch)));
      } catch (supabaseError) {
        console.warn(
          "⚠️ Supabase sales xatosi, mahalliy DB ga qaytilmoqda:",
          supabaseError.message,
        );
      }
    }

    const db = readLocalDb();
    const localSales = (db.sales || [])
      .filter((s) => belongsToStore(s, storeId))
      .map((s) => ({ ...s, branch: s.branch || "Asosiy ombor" }));
    await setCached(cacheKey, localSales);
    return res.json(localSales.filter((x) => belongsToBranch(x, activeBranch)));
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
    const branch = getWriteBranch(req);
    const sale = withStoreId(
      {
        ...req.body,
        branch,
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

        if (transactionSuccess) {
          try {
            await supabaseClient
              .from("sales")
              .update({ branch })
              .eq("id", sale.id)
              .eq("store_id", storeId);
          } catch {
            // branch ustuni hali qo'shilmagan bo'lsa o'tkazib yuboramiz
          }
          await applyBranchStockDelta(storeId, branch, itemsToDeltas(items, -1), {
            alreadyAdjustedTotal: true,
          });
        } else {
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

        await clearSalesCaches(storeId);
        triggerBigDiscountAlert(storeId, req.user, sale, items);
        notifyStoreOperation(storeId, req.user, {
          icon: "🛒",
          title: "Yangi sotuv (Kassa)",
          branch,
          alertKind: "sale_create",
          lines: [
            `💰 Summa: <b>${formatSomPlain(sale.total)}</b> (${sale.paymentType || "Naqd"})`,
            `📦 Tovarlar: <b>${items.length} xil</b>`,
            sale.customerName ? `👤 Mijoz: <b>${sale.customerName}</b>` : "",
          ],
        });
        return res.json(toFeSale(createdSale, createdItems || []));
      }

      const db = readLocalDb();
      await applyBranchStockDelta(storeId, branch, itemsToDeltas(items, -1), {
        alreadyAdjustedTotal: false,
        localDb: db,
      });
      applyLocalCustomerSaleDelta(db, storeId, sale, +1);

      if (!db.sales) db.sales = [];
      db.sales.unshift(sale);
      writeLocalDb(db);
      await clearSalesCaches(storeId);
      triggerBigDiscountAlert(storeId, req.user, sale, items);
      notifyStoreOperation(storeId, req.user, {
        icon: "🛒",
        title: "Yangi sotuv (Kassa)",
        branch,
        alertKind: "sale_create",
        lines: [
          `💰 Summa: <b>${formatSomPlain(sale.total)}</b> (${sale.paymentType || "Naqd"})`,
          `📦 Tovarlar: <b>${items.length} xil</b>`,
          sale.customerName ? `👤 Mijoz: <b>${sale.customerName}</b>` : "",
        ],
      });
      return res.json(sale);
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
    const callerBranch = getUserBranch(req);
    const updates = { ...req.body };
    if (callerBranch) updates.branch = callerBranch;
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
        if (callerBranch && (oldSale.branch || "Asosiy ombor") !== callerBranch) {
          return res.status(403).json({ error: "Boshqa filial sotuvini tahrirlash ruxsati yo'q" });
        }

        const { data: oldItems, error: errOldItems } = await supabaseClient
          .from("sale_items")
          .select("*")
          .eq("sale_id", id);
        if (errOldItems) throw errOldItems;

        await revertSaleInventoryAndDebt(oldSale, oldItems);

        const dbSaleMeta = toDbSale(newMeta);
        delete dbSaleMeta.id;
        let { data: updatedSale, error: errUpdate } = await supabaseClient
          .from("sales")
          .update(dbSaleMeta)
          .eq("id", id)
          .eq("store_id", storeId)
          .select()
          .single();
        if (errUpdate && isBranchColMissing(errUpdate)) {
          delete dbSaleMeta.branch;
          const retry = await supabaseClient
            .from("sales")
            .update(dbSaleMeta)
            .eq("id", id)
            .eq("store_id", storeId)
            .select()
            .single();
          updatedSale = retry.data;
          errUpdate = retry.error;
        }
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
        await applyBranchStockDelta(
          storeId,
          updatedSale.branch || oldSale.branch || "Asosiy ombor",
          itemsToDeltas(activeItems, -1),
          { alreadyAdjustedTotal: true },
        );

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

        await clearSalesCaches(storeId);
        return res.json(toFeSale(updatedSale, finalItems));
      }

      const db = readLocalDb();
      const oldIdx = (db.sales || []).findIndex((x) => x.id === id && belongsToStore(x, storeId));
      if (oldIdx === -1) return res.status(404).json({ error: "Sotuv topilmadi" });

      const oldSale = db.sales[oldIdx];
      if (callerBranch && !belongsToBranch(oldSale, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial sotuvini tahrirlash ruxsati yo'q" });
      }
      const newSale = {
        ...oldSale,
        ...updates,
        branch: updates.branch || oldSale.branch || "Asosiy ombor",
        storeId,
      };

      await applyBranchStockDelta(
        storeId,
        oldSale.branch || "Asosiy ombor",
        itemsToDeltas(oldSale.items, +1),
        { alreadyAdjustedTotal: false, localDb: db },
      );
      applyLocalCustomerSaleDelta(db, storeId, oldSale, -1);

      await applyBranchStockDelta(storeId, newSale.branch, itemsToDeltas(newSale.items, -1), {
        alreadyAdjustedTotal: false,
        localDb: db,
      });
      applyLocalCustomerSaleDelta(db, storeId, newSale, +1);

      db.sales[oldIdx] = newSale;
      writeLocalDb(db);
      await clearSalesCaches(storeId);
      return res.json(newSale);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DELETE SALE
router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/sales"),
  requireDeleteReason,
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    try {
      if (isSupabaseConfigured) {
        const { data: sale } = await supabaseClient
          .from("sales")
          .select("*")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (!sale) return res.status(404).json({ error: "Sotuv topilmadi" });
        if (callerBranch && (sale.branch || "Asosiy ombor") !== callerBranch) {
          return res.status(403).json({ error: "Boshqa filial sotuvini o'chirish ruxsati yo'q" });
        }

        const { data: items } = await supabaseClient
          .from("sale_items")
          .select("*")
          .eq("sale_id", id);
        await revertSaleInventoryAndDebt(sale, items);
        await supabaseClient.from("sales").delete().eq("id", id).eq("store_id", storeId);

        await clearSalesCaches(storeId);
        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "sale",
          entityId: id,
          label: `Sotuv cheki (${id})`,
          amount: sale.total,
          branch: sale.branch || "",
          alertKind: "sale_delete",
        });
        return res.json({ success: true });
      }

      const db = readLocalDb();
      const s = (db.sales || []).find((x) => x.id === id && belongsToStore(x, storeId));
      if (!s) return res.status(404).json({ error: "Sotuv topilmadi" });
      if (callerBranch && !belongsToBranch(s, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial sotuvini o'chirish ruxsati yo'q" });
      }

      await applyBranchStockDelta(storeId, s.branch || "Asosiy ombor", itemsToDeltas(s.items, +1), {
        alreadyAdjustedTotal: false,
        localDb: db,
      });
      applyLocalCustomerSaleDelta(db, storeId, s, -1);

      db.sales = db.sales.filter((x) => !(x.id === id && belongsToStore(x, storeId)));
      writeLocalDb(db);
      await clearSalesCaches(storeId);
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "sale",
        entityId: id,
        label: `Sotuv cheki (${id})`,
        amount: s.total,
        branch: s.branch || "",
        alertKind: "sale_delete",
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
