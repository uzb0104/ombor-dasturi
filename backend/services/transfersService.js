import {
  getCached,
  isSupabaseConfigured,
  readLocalDb,
  setCached,
  supabaseClient,
  writeLocalDb,
} from "../lib/db.js";
import { belongsToStore, storeCacheKey } from "../lib/tenant.js";
import { toFeTransfer } from "../lib/branchStock.js";
import {
  clearTransferCaches,
  enrichPendingItems,
  executeStockMovement,
  findTransferById,
  isTransfersTableMissing,
} from "./transfers/helpers.js";

export async function listTransfers(storeId, activeBranch = null) {
  const filterByBranch = (list) =>
    !activeBranch || activeBranch === "all"
      ? list
      : list.filter((t) => t.fromBranch === activeBranch || t.toBranch === activeBranch);

  const cacheKey = storeCacheKey(storeId, "transfers");
  const cached = await getCached(cacheKey);
  if (cached) return { transfers: filterByBranch(cached) };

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
    return { transfers: filterByBranch(transfers) };
  }

  const db = readLocalDb();
  const transfers = (db.stock_transfers || [])
    .filter((x) => belongsToStore(x, storeId))
    .map(toFeTransfer)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  await setCached(cacheKey, transfers);
  return { transfers: filterByBranch(transfers) };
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

export async function confirmTransferDoc(storeId, user, id, callerBranch = null) {
  const existing = await findTransferById(storeId, id);
  if (!existing) {
    return { status: 404, error: "Ko'chirish hujjati topilmadi" };
  }
  if (callerBranch && existing.toBranch !== callerBranch && existing.fromBranch !== callerBranch) {
    return { status: 403, error: "Boshqa filial hujjatini tasdiqlash ruxsati yo'q" };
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

export async function cancelTransferDoc(storeId, id, callerBranch = null) {
  const existing = await findTransferById(storeId, id);
  if (!existing) {
    return { status: 404, error: "Ko'chirish hujjati topilmadi" };
  }
  if (callerBranch && existing.toBranch !== callerBranch && existing.fromBranch !== callerBranch) {
    return { status: 403, error: "Boshqa filial hujjatini bekor qilish ruxsati yo'q" };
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

export async function deleteTransferDoc(storeId, id, callerBranch = null) {
  const existing = await findTransferById(storeId, id);
  if (!existing) {
    return { status: 404, error: "Ko'chirish hujjati topilmadi" };
  }
  if (callerBranch && existing.fromBranch !== callerBranch && existing.toBranch !== callerBranch) {
    return { status: 403, error: "Boshqa filial ko'chirishini o'chirish mumkin emas" };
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
