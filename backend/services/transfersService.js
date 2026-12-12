import {
  clearCached,
  getCached,
  isSupabaseConfigured,
  readLocalDb,
  setCached,
  supabaseClient,
  writeLocalDb,
} from "../lib/db.js";
import { toFeProduct } from "../lib/mappers.js";
import {
  DEFAULT_STORE_BRANCHES,
  belongsToStore,
  getLocalStoreConstants,
  storeCacheKey,
} from "../lib/tenant.js";
import { applyBranchStockMove, toFeTransfer } from "../lib/branchStock.js";

function isTransfersTableMissing(error) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    String(error.message || "").includes("stock_transfers")
  );
}

function isBranchStockColMissing(error) {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    String(error.message || "").includes("branch_stock")
  );
}

async function clearTransferCaches(storeId) {
  await Promise.all([
    clearCached(storeCacheKey(storeId, "transfers")),
    clearCached(storeCacheKey(storeId, "products")),
  ]);
}

async function getStoreBranches(storeId) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("branches")
      .select("name")
      .eq("store_id", storeId);
    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map((b) => b.name);
    }
    return [...DEFAULT_STORE_BRANCHES];
  }
  const db = readLocalDb();
  return getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
}

function aggregateItems(items) {
  const byProduct = new Map();
  for (const item of items) {
    const prev = byProduct.get(item.productId);
    if (prev) {
      prev.qty += Number(item.qty) || 0;
    } else {
      byProduct.set(item.productId, {
        productId: item.productId,
        productName: item.productName || "",
        sku: item.sku || null,
        qty: Number(item.qty) || 0,
      });
    }
  }
  return Array.from(byProduct.values());
}

async function findTransferById(storeId, id) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_transfers")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (error) throw error;
    return toFeTransfer(data);
  }
  const db = readLocalDb();
  const found = (db.stock_transfers || []).find((x) => x.id === id && belongsToStore(x, storeId));
  return toFeTransfer(found);
}

async function enrichPendingItems(storeId, items) {
  const finalItems = aggregateItems(items);
  if (isSupabaseConfigured) {
    const ids = finalItems.map((x) => x.productId);
    const { data: prodRows } = await supabaseClient
      .from("products")
      .select("id,name,sku")
      .eq("store_id", storeId)
      .in("id", ids);
    const pMap = new Map((prodRows || []).map((r) => [r.id, r]));
    return finalItems.map((it) => {
      const p = pMap.get(it.productId);
      return {
        ...it,
        productName: it.productName || p?.name || "",
        sku: it.sku ?? p?.sku ?? null,
      };
    });
  }
  const db = readLocalDb();
  const pMap = new Map(
    (db.products || []).filter((p) => belongsToStore(p, storeId)).map((p) => [p.id, p]),
  );
  return finalItems.map((it) => {
    const p = pMap.get(it.productId);
    return {
      ...it,
      productName: it.productName || p?.name || "",
      sku: it.sku ?? p?.sku ?? null,
    };
  });
}

async function executeStockMovement(storeId, items, fromBranch, toBranch) {
  const branches = await getStoreBranches(storeId);
  const grouped = aggregateItems(items);

  if (isSupabaseConfigured) {
    const ids = grouped.map((x) => x.productId);
    const { data: prodRows, error: prodErr } = await supabaseClient
      .from("products")
      .select("*")
      .eq("store_id", storeId)
      .in("id", ids);
    if (prodErr) throw prodErr;

    const prodMap = new Map((prodRows || []).map((r) => [r.id, toFeProduct(r)]));
    const plannedUpdates = [];

    for (const item of grouped) {
      const product = prodMap.get(item.productId);
      if (!product) {
        return {
          status: 404,
          error: `Tovar topilmadi (${item.productName || item.productId})`,
        };
      }
      if (!item.productName) item.productName = product.name;
      if (!item.sku && product.sku) item.sku = product.sku;

      const moved = applyBranchStockMove(product, branches, fromBranch, toBranch, item.qty);
      if (!moved.ok) {
        return { status: 400, error: moved.error };
      }
      plannedUpdates.push({ id: product.id, branchStock: moved.branchStock });
    }

    const updatedProducts = [];
    for (const upd of plannedUpdates) {
      const { data: savedRow, error: updErr } = await supabaseClient
        .from("products")
        .update({ branch_stock: upd.branchStock })
        .eq("id", upd.id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (updErr) {
        if (isBranchStockColMissing(updErr)) {
          return {
            status: 400,
            error:
              "products jadvalida branch_stock ustuni topilmadi. Avval 09_transfers_and_branch_stock.sql migratsiyasini ishga tushiring.",
          };
        }
        throw updErr;
      }
      updatedProducts.push(toFeProduct(savedRow));
    }

    return { ok: true, items: grouped, updatedProducts };
  }

  const db = readLocalDb();
  if (!db.products) db.products = [];
  const plannedUpdates = [];

  for (const item of grouped) {
    const idx = db.products.findIndex((p) => p.id === item.productId && belongsToStore(p, storeId));
    if (idx === -1) {
      return {
        status: 404,
        error: `Tovar topilmadi (${item.productName || item.productId})`,
      };
    }
    const product = db.products[idx];
    if (!item.productName) item.productName = product.name;
    if (!item.sku && product.sku) item.sku = product.sku;

    const moved = applyBranchStockMove(product, branches, fromBranch, toBranch, item.qty);
    if (!moved.ok) {
      return { status: 400, error: moved.error };
    }
    plannedUpdates.push({ idx, branchStock: moved.branchStock });
  }

  const updatedProducts = [];
  for (const upd of plannedUpdates) {
    db.products[upd.idx] = {
      ...db.products[upd.idx],
      branchStock: upd.branchStock,
    };
    updatedProducts.push(db.products[upd.idx]);
  }
  writeLocalDb(db);
  return { ok: true, items: grouped, updatedProducts };
}

export async function listTransfers(storeId) {
  const cacheKey = storeCacheKey(storeId, "transfers");
  const cached = await getCached(cacheKey);
  if (cached) return { transfers: cached };

  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_transfers")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });
    if (error) {
      if (isTransfersTableMissing(error)) {
        return { transfers: [], tableMissing: true };
      }
      throw error;
    }
    const transfers = (data || []).map(toFeTransfer);
    await setCached(cacheKey, transfers);
    return { transfers };
  }

  const db = readLocalDb();
  const transfers = (db.stock_transfers || [])
    .filter((x) => belongsToStore(x, storeId))
    .map(toFeTransfer)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  await setCached(cacheKey, transfers);
  return { transfers };
}

export async function createTransferDoc(storeId, user, payload) {
  const {
    id: bodyId,
    date,
    fromBranch,
    toBranch,
    status = "Tasdiqlangan",
    items,
    note = "",
  } = payload;

  if (fromBranch.trim() === toBranch.trim()) {
    return { status: 400, error: "Chiqish va qabul qiluvchi omborlar har xil bo'lishi kerak" };
  }

  const transferId = bodyId || `trf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const docDate = date || nowIso.split("T")[0];

  let finalItems;
  let updatedProducts = [];

  if (status === "Tasdiqlangan") {
    const moveRes = await executeStockMovement(storeId, items, fromBranch.trim(), toBranch.trim());
    if (!moveRes.ok) return moveRes;
    finalItems = moveRes.items;
    updatedProducts = moveRes.updatedProducts;
  } else {
    finalItems = await enrichPendingItems(storeId, items);
  }

  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_transfers")
      .insert([
        {
          id: transferId,
          store_id: storeId,
          date: docDate,
          from_branch: fromBranch.trim(),
          to_branch: toBranch.trim(),
          status,
          items: finalItems,
          note: note.trim(),
          created_by_id: user?.id || "",
          created_by_name: user?.name || "",
          confirmed_by_name: status === "Tasdiqlangan" ? user?.name || "" : "",
          confirmed_at: status === "Tasdiqlangan" ? nowIso : null,
        },
      ])
      .select()
      .single();

    if (error) {
      if (isTransfersTableMissing(error)) {
        return {
          status: 400,
          error:
            "Supabase bazasida stock_transfers jadvali topilmadi. Avval 09_transfers_and_branch_stock.sql migratsiyasini ishga tushiring.",
        };
      }
      throw error;
    }

    await clearTransferCaches(storeId);
    return { status: 200, data: { transfer: toFeTransfer(data), updatedProducts } };
  }

  const db = readLocalDb();
  if (!db.stock_transfers) db.stock_transfers = [];
  const newDoc = {
    id: transferId,
    storeId,
    date: docDate,
    fromBranch: fromBranch.trim(),
    toBranch: toBranch.trim(),
    status,
    items: finalItems,
    note: note.trim(),
    createdById: user?.id || "",
    createdByName: user?.name || "",
    confirmedByName: status === "Tasdiqlangan" ? user?.name || "" : "",
    confirmedAt: status === "Tasdiqlangan" ? nowIso : null,
    createdAt: nowIso,
  };
  db.stock_transfers.unshift(newDoc);
  writeLocalDb(db);

  await clearTransferCaches(storeId);
  return { status: 200, data: { transfer: toFeTransfer(newDoc), updatedProducts } };
}

export async function confirmTransferDoc(storeId, user, id) {
  const existing = await findTransferById(storeId, id);
  if (!existing) {
    return { status: 404, error: "Ko'chirish hujjati topilmadi" };
  }
  if (existing.status !== "Kutilmoqda") {
    return { status: 400, error: "Faqat kutilayotgan hujjatni tasdiqlash mumkin" };
  }

  const moveRes = await executeStockMovement(
    storeId,
    existing.items,
    existing.fromBranch,
    existing.toBranch,
  );
  if (!moveRes.ok) return moveRes;

  const nowIso = new Date().toISOString();
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_transfers")
      .update({
        status: "Tasdiqlangan",
        confirmed_by_name: user?.name || "",
        confirmed_at: nowIso,
      })
      .eq("id", id)
      .eq("store_id", storeId)
      .select()
      .single();
    if (error) throw error;

    await clearTransferCaches(storeId);
    return {
      status: 200,
      data: { transfer: toFeTransfer(data), updatedProducts: moveRes.updatedProducts },
    };
  }

  const db = readLocalDb();
  const idx = (db.stock_transfers || []).findIndex(
    (x) => x.id === id && belongsToStore(x, storeId),
  );
  db.stock_transfers[idx] = {
    ...db.stock_transfers[idx],
    status: "Tasdiqlangan",
    confirmedByName: user?.name || "",
    confirmedAt: nowIso,
  };
  writeLocalDb(db);

  await clearTransferCaches(storeId);
  return {
    status: 200,
    data: {
      transfer: toFeTransfer(db.stock_transfers[idx]),
      updatedProducts: moveRes.updatedProducts,
    },
  };
}

export async function cancelTransferDoc(storeId, id) {
  const existing = await findTransferById(storeId, id);
  if (!existing) {
    return { status: 404, error: "Ko'chirish hujjati topilmadi" };
  }
  if (existing.status === "Bekor qilingan") {
    return { status: 400, error: "Hujjat allaqachon bekor qilingan" };
  }

  let updatedProducts = [];
  if (existing.status === "Tasdiqlangan") {
    const revertRes = await executeStockMovement(
      storeId,
      existing.items,
      existing.toBranch,
      existing.fromBranch,
    );
    if (!revertRes.ok) return revertRes;
    updatedProducts = revertRes.updatedProducts;
  }

  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_transfers")
      .update({ status: "Bekor qilingan" })
      .eq("id", id)
      .eq("store_id", storeId)
      .select()
      .single();
    if (error) throw error;

    await clearTransferCaches(storeId);
    return { status: 200, data: { transfer: toFeTransfer(data), updatedProducts } };
  }

  const db = readLocalDb();
  const idx = (db.stock_transfers || []).findIndex(
    (x) => x.id === id && belongsToStore(x, storeId),
  );
  db.stock_transfers[idx] = {
    ...db.stock_transfers[idx],
    status: "Bekor qilingan",
  };
  writeLocalDb(db);

  await clearTransferCaches(storeId);
  return {
    status: 200,
    data: { transfer: toFeTransfer(db.stock_transfers[idx]), updatedProducts },
  };
}

export async function deleteTransferDoc(storeId, id) {
  const existing = await findTransferById(storeId, id);
  if (!existing) {
    return { status: 404, error: "Ko'chirish hujjati topilmadi" };
  }

  let updatedProducts = [];
  if (existing.status === "Tasdiqlangan") {
    const revertRes = await executeStockMovement(
      storeId,
      existing.items,
      existing.toBranch,
      existing.fromBranch,
    );
    if (!revertRes.ok) return revertRes;
    updatedProducts = revertRes.updatedProducts;
  }

  if (isSupabaseConfigured) {
    const { error } = await supabaseClient
      .from("stock_transfers")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);
    if (error) throw error;
  } else {
    const db = readLocalDb();
    db.stock_transfers = (db.stock_transfers || []).filter(
      (x) => !(x.id === id && belongsToStore(x, storeId)),
    );
    writeLocalDb(db);
  }

  await clearTransferCaches(storeId);
  return { status: 200, data: { success: true, updatedProducts } };
}
