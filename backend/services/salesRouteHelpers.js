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
import { belongsToStore, belongsToBranch, storeCacheKey } from "../lib/tenant.js";
import { applyBranchStockDelta, isBranchColMissing } from "../lib/branchDb.js";
import {
  applyLocalCustomerSaleDelta,
  applySalesCostVisibility,
  clearSalesCaches,
  createSaleDirectFallback,
  itemsToDeltas,
  notifySaleCreated,
  notifySaleEdited,
  revertSaleInventoryAndDebt,
} from "./salesService.js";

async function fetchSaleItemsBySaleIds(saleIds) {
  const itemsBySale = new Map();
  if (!Array.isArray(saleIds) || saleIds.length === 0) return itemsBySale;

  const chunks = [];
  for (let i = 0; i < saleIds.length; i += 300) {
    chunks.push(saleIds.slice(i, i + 300));
  }

  for (let i = 0; i < chunks.length; i += 5) {
    const batch = chunks.slice(i, i + 5);
    const results = await Promise.all(
      batch.map((chunkIds) =>
        supabaseClient.from("sale_items").select("*").in("sale_id", chunkIds),
      ),
    );
    for (const { data: itemRows, error: err2 } of results) {
      if (err2) throw err2;
      if (!Array.isArray(itemRows)) continue;
      for (const item of itemRows) {
        const list = itemsBySale.get(item.sale_id) || [];
        list.push(item);
        itemsBySale.set(item.sale_id, list);
      }
    }
  }
  return itemsBySale;
}

/** Loads all store sales from Supabase (with local fallback) and caches the result. */
export async function fetchAllSalesForStore(storeId) {
  const cacheKey = storeCacheKey(storeId, "sales");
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

      const itemsBySale = await fetchSaleItemsBySaleIds((sales || []).map((s) => s.id));
      const fullSales = (sales || []).map((sale) => toFeSale(sale, itemsBySale.get(sale.id) || []));
      await setCached(cacheKey, fullSales);
      return fullSales;
    } catch (supabaseError) {
      console.warn("⚠️ Supabase sales xatosi, mahalliy DB ga qaytilmoqda:", supabaseError.message);
    }
  }

  const db = readLocalDb();
  const localSales = (db.sales || [])
    .filter((s) => belongsToStore(s, storeId))
    .map((s) => ({ ...s, branch: s.branch || "Asosiy ombor" }));
  await setCached(cacheKey, localSales);
  return localSales;
}

function resolveSalesDateBounds(query = {}) {
  let fromMs = null;
  let toMs = null;

  if (query.from) {
    const parsedFrom = Date.parse(String(query.from));
    if (!Number.isNaN(parsedFrom)) fromMs = parsedFrom;
  } else if (query.period && query.period !== "all") {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (query.period === "week") start.setDate(start.getDate() - 7);
    else if (query.period === "month") start.setDate(start.getDate() - 30);
    if (query.period === "today" || query.period === "week" || query.period === "month") {
      fromMs = start.getTime();
    }
  }

  if (query.to) {
    const parsedTo = Date.parse(String(query.to));
    if (!Number.isNaN(parsedTo)) toMs = parsedTo;
  }

  return {
    fromMs,
    toMs,
    fromIso: fromMs !== null ? new Date(fromMs).toISOString() : null,
    toIso: toMs !== null ? new Date(toMs).toISOString() : null,
  };
}

async function getProductLookupForStore(storeId) {
  const map = new Map();
  const cachedProducts = await getCached(storeCacheKey(storeId, "products"));
  if (Array.isArray(cachedProducts)) {
    for (const p of cachedProducts) map.set(p.id, p);
    return map;
  }
  if (isSupabaseConfigured) {
    try {
      const { data } = await fetchAllSupabaseRows((from, to) =>
        supabaseClient
          .from("products")
          .select("id,name,vehicle")
          .eq("store_id", storeId)
          .range(from, to),
      );
      for (const p of data || []) map.set(p.id, p);
      return map;
    } catch {
      return map;
    }
  }
  const db = readLocalDb();
  for (const p of db.products || []) {
    if (belongsToStore(p, storeId)) map.set(p.id, p);
  }
  return map;
}

function filterAndSummarizeSales(
  sales,
  { activeBranch, paymentType, fromMs, toMs, search, productLookup, canSeeCost },
) {
  const q = String(search || "")
    .trim()
    .toLowerCase();
  const filtered = (sales || []).filter((sale) => {
    if (!belongsToBranch(sale, activeBranch)) return false;
    if (paymentType && paymentType !== "all" && sale.paymentType !== paymentType) return false;

    if (fromMs !== null || toMs !== null) {
      const saleMs = Date.parse(String(sale.date || ""));
      if (Number.isNaN(saleMs)) return false;
      if (fromMs !== null && saleMs < fromMs) return false;
      if (toMs !== null && saleMs > toMs) return false;
    }

    if (q) {
      const matchId = String(sale.id || "")
        .toLowerCase()
        .includes(q);
      const matchVehicle = sale.vehicle ? String(sale.vehicle).toLowerCase().includes(q) : false;
      const matchItems = Array.isArray(sale.items)
        ? sale.items.some((item) => {
            const p = productLookup?.get(item.productId);
            const name = p?.name || item.productName || "";
            const pVeh = p?.vehicle ? String(p.vehicle).toLowerCase() : "";
            return name.toLowerCase().includes(q) || pVeh.includes(q);
          })
        : false;
      if (!matchId && !matchVehicle && !matchItems) return false;
    }

    return true;
  });

  let totalAmount = 0;
  let totalProfit = 0;
  for (const s of filtered) {
    totalAmount += Number(s.total || 0);
    totalProfit += Number(s.profit || 0);
  }

  return {
    filtered: applySalesCostVisibility(filtered, canSeeCost),
    summary: {
      totalAmount,
      totalProfit: canSeeCost ? totalProfit : 0,
    },
  };
}

function applySupabaseSalesFilters(
  sbQuery,
  { storeId, activeBranch, paymentType, fromIso, toIso },
) {
  let q = sbQuery.eq("store_id", storeId);
  if (activeBranch === "Asosiy ombor") {
    q = q.or("branch.eq.Asosiy ombor,branch.is.null");
  } else if (activeBranch) {
    q = q.eq("branch", activeBranch);
  }

  if (paymentType === "Aralash") {
    q = q.like("id", "sale_mix_%");
  } else if (paymentType === "Naqd") {
    q = q.eq("payment_type", "Naqd").not("id", "like", "sale_mix_%");
  } else if (paymentType && paymentType !== "all") {
    q = q.eq("payment_type", paymentType);
  }

  if (fromIso) q = q.gte("date", fromIso);
  if (toIso) q = q.lte("date", toIso);
  return q;
}

/** Fetches filtered and paginated store sales with exact totals. */
export async function queryStoreSales({ storeId, activeBranch, canSeeCost, query = {} }) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 200);
  const search = String(query.search || "").trim();
  const paymentType = String(query.paymentType || "all").trim();
  const { fromMs, toMs, fromIso, toIso } = resolveSalesDateBounds(query);

  const cached = await getCached(storeCacheKey(storeId, "sales"));
  if (cached) {
    const productLookup = search ? await getProductLookupForStore(storeId) : null;
    const { filtered, summary } = filterAndSummarizeSales(cached, {
      activeBranch,
      paymentType,
      fromMs,
      toMs,
      search,
      productLookup,
      canSeeCost,
    });
    const total = filtered.length;
    return {
      items: filtered.slice((page - 1) * limit, page * limit),
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      summary,
    };
  }

  if (isSupabaseConfigured && !search) {
    try {
      const fromIdx = (page - 1) * limit;
      const toIdx = fromIdx + limit - 1;
      const pageRes = await applySupabaseSalesFilters(
        supabaseClient.from("sales").select("*", { count: "exact" }),
        { storeId, activeBranch, paymentType, fromIso, toIso },
      )
        .order("created_at", { ascending: false })
        .range(fromIdx, toIdx);

      if (pageRes.error) throw pageRes.error;

      const pageRows = pageRes.data || [];
      const total = pageRes.count || 0;
      const itemsBySale = await fetchSaleItemsBySaleIds(pageRows.map((s) => s.id));
      const mappedPage = pageRows.map((s) => toFeSale(s, itemsBySale.get(s.id) || []));

      const summaryRes = await fetchAllSupabaseRows((from, to) =>
        applySupabaseSalesFilters(supabaseClient.from("sales").select("total,profit"), {
          storeId,
          activeBranch,
          paymentType,
          fromIso,
          toIso,
        })
          .order("created_at", { ascending: false })
          .range(from, to),
      );
      if (summaryRes.error) throw summaryRes.error;

      let totalAmount = 0;
      let totalProfit = 0;
      for (const row of summaryRes.data || []) {
        totalAmount += Number(row.total || 0);
        totalProfit += Number(row.profit || 0);
      }

      return {
        items: applySalesCostVisibility(mappedPage, canSeeCost),
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        summary: {
          totalAmount,
          totalProfit: canSeeCost ? totalProfit : 0,
        },
      };
    } catch (supabaseError) {
      if (!isBranchColMissing(supabaseError)) {
        console.warn(
          "⚠️ Supabase paged sales xatosi, fallback ishlatilmoqda:",
          supabaseError.message,
        );
      }
    }
  }

  const allSales = await fetchAllSalesForStore(storeId);
  const productLookup = search ? await getProductLookupForStore(storeId) : null;
  const { filtered, summary } = filterAndSummarizeSales(allSales, {
    activeBranch,
    paymentType,
    fromMs,
    toMs,
    search,
    productLookup,
    canSeeCost,
  });
  const total = filtered.length;
  return {
    items: filtered.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    summary,
  };
}

/** Persists a validated sale, updates branch stock and customer balances, and clears caches. */
export async function createSaleRecord({ storeId, branch, sale, items, reqUser }) {
  const { items: _ignoredItems, ...saleMeta } = sale;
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
  notifySaleCreated(storeId, reqUser, sale, items, branch);
  return createdRecord;
}

/** Updates an existing sale while adjusting stock and customer debt deltas safely. */
export async function updateSaleRecord({ storeId, id, callerBranch, updates, reqUser }) {
  const { items: newItems, ...newMeta } = updates;

  if (isSupabaseConfigured) {
    const { data: oldSale, error: errOldSale } = await supabaseClient
      .from("sales")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (errOldSale || !oldSale) return { status: 404, error: "Sotuv topilmadi" };
    if (callerBranch && (oldSale.branch || "Asosiy ombor") !== callerBranch) {
      return { status: 403, error: "Boshqa filial sotuvini tahrirlash ruxsati yo'q" };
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
      const newDebtDelta = activePaymentType === "Qarz" ? Math.max(0, activeTotal - activePaid) : 0;
      await supabaseClient.rpc("increment_customer_debt", {
        c_id: activeCustomerId,
        delta_debt: newDebtDelta,
        delta_purchases: activeTotal,
      });
    }

    await clearSalesCaches(storeId);
    const feEdited = toFeSale(updatedSale, finalItems);
    notifySaleEdited(storeId, reqUser, id, feEdited, feEdited.branch || oldSale.branch);
    return { status: 200, data: feEdited };
  }

  const db = readLocalDb();
  const oldIdx = (db.sales || []).findIndex((x) => x.id === id && belongsToStore(x, storeId));
  if (oldIdx === -1) return { status: 404, error: "Sotuv topilmadi" };

  const oldSale = db.sales[oldIdx];
  if (callerBranch && !belongsToBranch(oldSale, callerBranch)) {
    return { status: 403, error: "Boshqa filial sotuvini tahrirlash ruxsati yo'q" };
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
  notifySaleEdited(storeId, reqUser, id, newSale, newSale.branch);
  return { status: 200, data: newSale };
}

/** Deletes a sale record, restoring inventory and customer balances. */
export async function deleteSaleRecord({ storeId, id, callerBranch }) {
  let deletedSale = null;
  if (isSupabaseConfigured) {
    const { data: sale } = await supabaseClient
      .from("sales")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (!sale) return { status: 404, error: "Sotuv topilmadi" };
    if (callerBranch && (sale.branch || "Asosiy ombor") !== callerBranch) {
      return { status: 403, error: "Boshqa filial sotuvini o'chirish ruxsati yo'q" };
    }
    const { data: items } = await supabaseClient.from("sale_items").select("*").eq("sale_id", id);
    await revertSaleInventoryAndDebt(sale, items);
    await supabaseClient.from("sales").delete().eq("id", id).eq("store_id", storeId);
    deletedSale = sale;
  } else {
    const db = readLocalDb();
    const s = (db.sales || []).find((x) => x.id === id && belongsToStore(x, storeId));
    if (!s) return { status: 404, error: "Sotuv topilmadi" };
    if (callerBranch && !belongsToBranch(s, callerBranch)) {
      return { status: 403, error: "Boshqa filial sotuvini o'chirish ruxsati yo'q" };
    }
    await applyBranchStockDelta(storeId, s.branch || "Asosiy ombor", itemsToDeltas(s.items, +1), {
      alreadyAdjustedTotal: false,
      localDb: db,
    });
    applyLocalCustomerSaleDelta(db, storeId, s, -1);
    db.sales = db.sales.filter((x) => !(x.id === id && belongsToStore(x, storeId)));
    writeLocalDb(db);
    deletedSale = s;
  }

  await clearSalesCaches(storeId);
  return { status: 200, data: deletedSale };
}
