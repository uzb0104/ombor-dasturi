import {
  fetchAllSupabaseRows,
  getCached,
  isSupabaseConfigured,
  readLocalDb,
  setCached,
  supabaseClient,
  writeLocalDb,
} from "../lib/db.js";
import { getStoreBranchNames } from "../lib/branchDb.js";
import { belongsToBranch, belongsToStore, storeCacheKey } from "../lib/tenant.js";
import {
  applyStockAdjustments,
  buildEvaluatedItems,
  clearCheckCaches,
  deduplicateItems,
  isStockChecksTableMissing,
  loadProductsById,
  toFeStockCheck,
} from "./stockChecks/helpers.js";

export { toFeStockCheck };

export async function listStockChecks(storeId, activeBranch = null) {
  const filterByBranch = (list) => list.filter((c) => belongsToBranch(c, activeBranch));
  const cacheKey = storeCacheKey(storeId, "stock_checks");
  const cached = await getCached(cacheKey);
  if (cached) return { checks: filterByBranch(cached) };

  if (isSupabaseConfigured) {
    try {
      const { data: rows, error } = await fetchAllSupabaseRows((from, to) =>
        supabaseClient
          .from("stock_checks")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .range(from, to),
      );
      if (error) throw error;
      const checks = (rows || []).map(toFeStockCheck);
      await setCached(cacheKey, checks);
      return { checks: filterByBranch(checks) };
    } catch (error) {
      if (isStockChecksTableMissing(error)) {
        return { checks: [], tableMissing: true };
      }
      throw error;
    }
  }

  const db = readLocalDb();
  const checks = (db.stock_checks || [])
    .filter((x) => belongsToStore(x, storeId))
    .map(toFeStockCheck)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  await setCached(cacheKey, checks);
  return { checks: filterByBranch(checks) };
}

export async function createStockCheckDoc(storeId, user, payload, callerBranch = null) {
  const {
    id: bodyId,
    branch: requestedBranch,
    date,
    status = "Tasdiqlangan",
    note = "",
    items: rawItems,
  } = payload;
  const branch = callerBranch || requestedBranch;

  const checkId = bodyId || `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const docDate = date || nowIso.split("T")[0];
  const reqItems = deduplicateItems(rawItems);
  const branches = await getStoreBranchNames(storeId);
  const productMap = await loadProductsById(
    storeId,
    reqItems.map((i) => i.productId),
  );

  const evalRes = buildEvaluatedItems(reqItems, productMap, branches, branch);
  if (evalRes.error) return { status: 400, error: evalRes.error };

  const isConfirmed = status === "Tasdiqlangan";
  const record = {
    id: checkId,
    store_id: storeId,
    branch,
    date: docDate,
    status,
    items: evalRes.evaluated,
    total_diff_qty: evalRes.totalDiffQty,
    total_diff_amount: evalRes.totalDiffAmount,
    note,
    created_by_id: user?.id || "",
    created_by_name: user?.name || "",
    confirmed_by_name: isConfirmed ? user?.name || "" : "",
    confirmed_at: isConfirmed ? nowIso : null,
    created_at: nowIso,
  };

  let savedFe = null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_checks")
      .insert([record])
      .select()
      .single();
    if (error) {
      if (isStockChecksTableMissing(error)) {
        return {
          status: 400,
          error:
            "Supabase'da stock_checks jadvali topilmadi. backend/migrations/12_shifts_and_stock_checks.sql ni ishga tushiring.",
        };
      }
      throw error;
    }
    savedFe = toFeStockCheck(data);
  } else {
    const db = readLocalDb();
    db.stock_checks = db.stock_checks || [];
    db.stock_checks.unshift(record);
    writeLocalDb(db);
    savedFe = toFeStockCheck(record);
  }

  if (isConfirmed) {
    await applyStockAdjustments(storeId, user, savedFe, productMap, branches);
  }

  await clearCheckCaches(storeId);
  return { status: 200, data: savedFe };
}

export async function confirmStockCheckDoc(storeId, user, id, callerBranch = null) {
  let existing = null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_checks")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (error) throw error;
    existing = toFeStockCheck(data);
  } else {
    const db = readLocalDb();
    const row = (db.stock_checks || []).find((x) => x.id === id && belongsToStore(x, storeId));
    existing = toFeStockCheck(row);
  }

  if (!existing) return { status: 404, error: "Reviziya hujjati topilmadi" };
  if (callerBranch && !belongsToBranch(existing, callerBranch)) {
    return { status: 403, error: "Boshqa filial reviziyasini tasdiqlash ruxsati yo'q" };
  }
  if (existing.status === "Tasdiqlangan") {
    return { status: 400, error: "Bu reviziya allaqachon tasdiqlangan" };
  }

  const branches = await getStoreBranchNames(storeId);
  const productMap = await loadProductsById(
    storeId,
    existing.items.map((i) => i.productId),
  );
  const evalRes = buildEvaluatedItems(
    existing.items.map((i) => ({ productId: i.productId, countedQty: i.countedQty, note: i.note })),
    productMap,
    branches,
    existing.branch,
  );
  if (evalRes.error) return { status: 400, error: evalRes.error };

  const nowIso = new Date().toISOString();
  const updatedFields = {
    status: "Tasdiqlangan",
    items: evalRes.evaluated,
    total_diff_qty: evalRes.totalDiffQty,
    total_diff_amount: evalRes.totalDiffAmount,
    confirmed_by_name: user?.name || "",
    confirmed_at: nowIso,
  };

  let updatedFe = null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_checks")
      .update(updatedFields)
      .eq("id", id)
      .eq("store_id", storeId)
      .select()
      .single();
    if (error) throw error;
    updatedFe = toFeStockCheck(data);
  } else {
    const db = readLocalDb();
    db.stock_checks = (db.stock_checks || []).map((row) =>
      row.id === id && belongsToStore(row, storeId) ? { ...row, ...updatedFields } : row,
    );
    writeLocalDb(db);
    updatedFe = toFeStockCheck({ ...existing, ...updatedFields });
  }

  await applyStockAdjustments(storeId, user, updatedFe, productMap, branches);
  await clearCheckCaches(storeId);
  return { status: 200, data: updatedFe };
}

export async function deleteStockCheckDoc(storeId, id, callerBranch = null) {
  if (isSupabaseConfigured) {
    if (callerBranch) {
      const { data: existing } = await supabaseClient
        .from("stock_checks")
        .select("id, branch")
        .eq("id", id)
        .eq("store_id", storeId)
        .maybeSingle();
      if (existing && (existing.branch || "Asosiy ombor") !== callerBranch) {
        return { status: 403, error: "Boshqa filial reviziyasini o'chirish ruxsati yo'q" };
      }
    }
    const { error } = await supabaseClient
      .from("stock_checks")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);
    if (error) throw error;
  } else {
    const db = readLocalDb();
    const existing = (db.stock_checks || []).find((x) => x.id === id && belongsToStore(x, storeId));
    if (existing && callerBranch && !belongsToBranch(existing, callerBranch)) {
      return { status: 403, error: "Boshqa filial reviziyasini o'chirish ruxsati yo'q" };
    }
    db.stock_checks = (db.stock_checks || []).filter(
      (x) => !(x.id === id && belongsToStore(x, storeId)),
    );
    writeLocalDb(db);
  }
  await clearCheckCaches(storeId);
  return { status: 200, data: { success: true } };
}
