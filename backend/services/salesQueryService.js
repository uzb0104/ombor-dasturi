import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  getCached,
  setCached,
  fetchAllSupabaseRows,
} from "../lib/db.js";
import { toFeSale } from "../lib/mappers.js";
import { belongsToStore, belongsToBranch, storeCacheKey } from "../lib/tenant.js";
import { isBranchColMissing } from "../lib/branchDb.js";
import { applySalesCostVisibility } from "./salesService.js";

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
