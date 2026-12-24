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
  isHeadStorePrivileged,
  belongsToStore,
  belongsToBranch,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { applyBranchStockDelta, isBranchColMissing } from "../lib/branchDb.js";
import { validate, saleSchema, customerOrderSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";
import { listCustomerOrders, persistCustomerOrders } from "../services/ordersService.js";
import {
  applyLocalCustomerSaleDelta,
  applySaleCostGuard,
  applySalesCostVisibility,
  clearSalesCaches,
  createSaleDirectFallback,
  itemsToDeltas,
  notifySaleCreated,
  notifySaleEdited,
  revertSaleInventoryAndDebt,
} from "../services/salesService.js";

const router = express.Router();

// CUSTOMER ORDERS (ZAKAZ / REZERV)
router.get("/orders", authenticateToken, requirePermission("/sales"), async (req, res) => {
  try {
    const orders = await listCustomerOrders(getStoreId(req));
    return res.json(orders);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post(
  "/orders",
  authenticateToken,
  requirePermission("/sales"),
  validate(customerOrderSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    const branch = getWriteBranch(req);
    try {
      const current = await listCustomerOrders(storeId);
      const nextOrder = {
        ...req.body,
        id: req.body.id || `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: req.body.createdAt || new Date().toISOString(),
        branch: req.body.branch || branch,
        status: req.body.status || "Band qilingan",
      };
      await persistCustomerOrders(storeId, [nextOrder, ...current]);
      return res.json(nextOrder);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.put(
  "/orders/:orderId",
  authenticateToken,
  requirePermission("/sales"),
  validate(customerOrderSchema.partial()),
  async (req, res) => {
    const storeId = getStoreId(req);
    const { orderId } = req.params;
    try {
      const current = await listCustomerOrders(storeId);
      const found = current.find((o) => o.id === orderId);
      if (!found) return res.status(404).json({ error: "Buyurtma topilmadi" });
      const updatedOrder = { ...found, ...req.body, id: orderId };
      const nextList = current.map((o) => (o.id === orderId ? updatedOrder : o));
      await persistCustomerOrders(storeId, nextList);
      return res.json(updatedOrder);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/orders/:orderId",
  authenticateToken,
  requirePermission("/sales"),
  async (req, res) => {
    const storeId = getStoreId(req);
    const { orderId } = req.params;
    try {
      const current = await listCustomerOrders(storeId);
      const nextList = current.filter((o) => o.id !== orderId);
      await persistCustomerOrders(storeId, nextList);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

// GET ALL SALES
router.get("/", authenticateToken, requirePermission("/sales"), async (req, res) => {
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  const canSeeCost = isHeadStorePrivileged(req.user);
  const cacheKey = storeCacheKey(storeId, "sales");
  try {
    const cached = await getCached(cacheKey);
    if (cached) {
      return res.json(
        applySalesCostVisibility(
          cached.filter((x) => belongsToBranch(x, activeBranch)),
          canSeeCost,
        ),
      );
    }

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
        return res.json(
          applySalesCostVisibility(
            fullSales.filter((x) => belongsToBranch(x, activeBranch)),
            canSeeCost,
          ),
        );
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
    return res.json(
      applySalesCostVisibility(
        localSales.filter((x) => belongsToBranch(x, activeBranch)),
        canSeeCost,
      ),
    );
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
    const isMixed = req.body.paymentType === "Aralash";
    const defaultId = `${isMixed ? "sale_mix" : "sale"}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const normalizedId =
      req.body.id && (!isMixed || String(req.body.id).startsWith("sale_mix_"))
        ? req.body.id
        : defaultId;
    const rawSale = withStoreId(
      {
        ...req.body,
        branch,
        id: normalizedId,
        ...(isMixed
          ? {
              cashPaid: Math.min(
                Number(req.body.total || 0),
                Math.max(0, Number(req.body.cashPaid || 0)),
              ),
              cardPaid: Math.max(
                0,
                Number(req.body.total || 0) -
                  Math.min(
                    Number(req.body.total || 0),
                    Math.max(0, Number(req.body.cashPaid || 0)),
                  ),
              ),
              paid: Number(req.body.total || 0),
            }
          : {}),
      },
      storeId,
    );
    const guard = await applySaleCostGuard(storeId, req.user, rawSale, rawSale.items);
    if (guard.error) {
      return res.status(400).json({ error: guard.error });
    }
    const items = guard.items;
    const sale = { ...guard.sale, items };
    const { items: _ignoredItems, ...saleMeta } = sale;

    try {
      let createdRecord = sale;
      if (isSupabaseConfigured) {
        const dbSaleMeta = { ...toDbSale(saleMeta), store_id: storeId };
        let transactionSuccess = false;
        try {
          const { error: transactionError } = await supabaseClient.rpc("create_sale_atomic", {
            p_sale: dbSaleMeta,
            p_items: items,
          });
          transactionSuccess = !transactionError;
        } catch {
          transactionSuccess = false;
        }

        if (transactionSuccess) {
          try {
            await supabaseClient
              .from("sales")
              .update({ branch })
              .eq("id", sale.id)
              .eq("store_id", storeId);
          } catch {
            // branch ustuni hali qo'shilmagan bo'lishi mumkin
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
        createdRecord = toFeSale(createdSale, createdItems || []);
      } else {
        const db = readLocalDb();
        await applyBranchStockDelta(storeId, branch, itemsToDeltas(items, -1), {
          alreadyAdjustedTotal: false,
          localDb: db,
        });
        applyLocalCustomerSaleDelta(db, storeId, sale, +1);
        db.sales = db.sales || [];
        db.sales.unshift(sale);
        writeLocalDb(db);
      }

      await clearSalesCaches(storeId);
      notifySaleCreated(storeId, req.user, sale, items, branch);
      return res.json(
        applySalesCostVisibility([createdRecord], isHeadStorePrivileged(req.user))[0],
      );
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
    if (!isHeadStorePrivileged(req.user)) {
      return res.status(403).json({
        error:
          "Sotuv chekini faqat Bosh do'kon Admini tahrirlashi mumkin. Qaytarish uchun Vozvrat bo'limidan foydalaning.",
      });
    }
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
        const feEdited = toFeSale(updatedSale, finalItems);
        notifySaleEdited(storeId, req.user, id, feEdited, feEdited.branch || oldSale.branch);
        return res.json(feEdited);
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
      notifySaleEdited(storeId, req.user, id, newSale, newSale.branch);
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
      let deletedSale = null;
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
        deletedSale = sale;
      } else {
        const db = readLocalDb();
        const s = (db.sales || []).find((x) => x.id === id && belongsToStore(x, storeId));
        if (!s) return res.status(404).json({ error: "Sotuv topilmadi" });
        if (callerBranch && !belongsToBranch(s, callerBranch)) {
          return res.status(403).json({ error: "Boshqa filial sotuvini o'chirish ruxsati yo'q" });
        }
        await applyBranchStockDelta(
          storeId,
          s.branch || "Asosiy ombor",
          itemsToDeltas(s.items, +1),
          {
            alreadyAdjustedTotal: false,
            localDb: db,
          },
        );
        applyLocalCustomerSaleDelta(db, storeId, s, -1);
        db.sales = db.sales.filter((x) => !(x.id === id && belongsToStore(x, storeId)));
        writeLocalDb(db);
        deletedSale = s;
      }

      await clearSalesCaches(storeId);
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "sale",
        entityId: id,
        label: `Sotuv cheki (${id})`,
        amount: deletedSale.total,
        branch: deletedSale.branch || "",
        alertKind: "sale_delete",
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
