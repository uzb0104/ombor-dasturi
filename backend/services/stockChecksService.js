import {
  clearCached,
  fetchAllSupabaseRows,
  getCached,
  isSupabaseConfigured,
  readLocalDb,
  setCached,
  supabaseClient,
  writeLocalDb,
} from "../lib/db.js";
import { toFeProduct } from "../lib/mappers.js";
import { normalizeBranchStock } from "../lib/branchStock.js";
import {
  DEFAULT_STORE_BRANCHES,
  belongsToStore,
  getLocalStoreConstants,
  storeCacheKey,
} from "../lib/tenant.js";
import { escapeTgHtml, notifyStoreAlert } from "../lib/telegram.js";

function isStockChecksTableMissing(error) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    String(error.message || "").includes("stock_checks")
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

export function toFeStockCheck(row) {
  if (!row) return null;
  return {
    id: row.id,
    storeId: row.store_id ?? row.storeId ?? "store_default",
    branch: row.branch || "Asosiy ombor",
    date: row.date,
    status: row.status || "Tasdiqlangan",
    items: Array.isArray(row.items) ? row.items : [],
    totalDiffQty: Number(row.total_diff_qty ?? row.totalDiffQty ?? 0),
    totalDiffAmount: Number(row.total_diff_amount ?? row.totalDiffAmount ?? 0),
    note: row.note ?? "",
    createdById: row.created_by_id ?? row.createdById ?? "",
    createdByName: row.created_by_name ?? row.createdByName ?? "",
    confirmedByName: row.confirmed_by_name ?? row.confirmedByName ?? "",
    confirmedAt: row.confirmed_at ?? row.confirmedAt ?? null,
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}

async function clearCheckCaches(storeId) {
  await Promise.all([
    clearCached(storeCacheKey(storeId, "stock_checks")),
    clearCached(storeCacheKey(storeId, "products")),
    clearCached(storeCacheKey(storeId, "audit_logs")),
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

function deduplicateItems(rawItems) {
  const byProd = new Map();
  for (const item of rawItems) {
    byProd.set(item.productId, {
      productId: item.productId,
      countedQty: Number(item.countedQty) || 0,
      note: item.note || "",
    });
  }
  return Array.from(byProd.values());
}

async function loadProductsById(storeId, productIds) {
  const map = new Map();
  if (isSupabaseConfigured) {
    for (let i = 0; i < productIds.length; i += 200) {
      const chunk = productIds.slice(i, i + 200);
      const { data, error } = await supabaseClient
        .from("products")
        .select("*")
        .eq("store_id", storeId)
        .in("id", chunk);
      if (error) throw error;
      for (const row of data || []) {
        map.set(row.id, toFeProduct(row));
      }
    }
    return map;
  }
  const db = readLocalDb();
  const idSet = new Set(productIds);
  for (const row of db.products || []) {
    if (belongsToStore(row, storeId) && idSet.has(row.id)) {
      map.set(
        row.id,
        toFeProduct({
          ...row,
          buy_price: row.buy_price ?? row.buyPrice,
          sell_price: row.sell_price ?? row.sellPrice,
          min_qty: row.min_qty ?? row.minQty,
          supplier_id: row.supplier_id ?? row.supplierId,
          branch_stock: row.branch_stock ?? row.branchStock,
        }),
      );
    }
  }
  return map;
}

function buildEvaluatedItems(reqItems, productMap, branches, branch) {
  const evaluated = [];
  let totalDiffQty = 0;
  let totalDiffAmount = 0;

  for (const reqItem of reqItems) {
    const prod = productMap.get(reqItem.productId);
    if (!prod) {
      return { error: `Tovar topilmadi: ${reqItem.productId}` };
    }
    const stockMap = normalizeBranchStock(prod, branches);
    const expectedQty = Number(stockMap[branch] || 0);
    const countedQty = Number(reqItem.countedQty) || 0;
    const diffQty = countedQty - expectedQty;
    const unitPrice = Number(prod.buyPrice || 0);
    const diffAmount = Math.round(diffQty * unitPrice);

    totalDiffQty += diffQty;
    totalDiffAmount += diffAmount;

    evaluated.push({
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku || null,
      expectedQty,
      countedQty,
      diffQty,
      unitPrice,
      diffAmount,
      note: reqItem.note || "",
    });
  }

  return { evaluated, totalDiffQty, totalDiffAmount };
}

async function applyStockAdjustments(storeId, user, doc, productMap, branches) {
  const adjustments = [];
  for (const item of doc.items) {
    const prod = productMap.get(item.productId);
    if (!prod) continue;
    const nextStock = normalizeBranchStock(prod, branches);
    if (item.countedQty > 0) {
      nextStock[doc.branch] = item.countedQty;
    } else {
      delete nextStock[doc.branch];
    }
    const newTotalQty = Object.values(nextStock).reduce((sum, n) => sum + Number(n || 0), 0);
    adjustments.push({ id: prod.id, newTotalQty, nextStock });
  }

  if (isSupabaseConfigured) {
    for (const adj of adjustments) {
      const { error } = await supabaseClient
        .from("products")
        .update({ quantity: adj.newTotalQty, branch_stock: adj.nextStock })
        .eq("id", adj.id)
        .eq("store_id", storeId);
      if (error) {
        if (isBranchStockColMissing(error)) {
          const { error: fbErr } = await supabaseClient
            .from("products")
            .update({ quantity: adj.newTotalQty })
            .eq("id", adj.id)
            .eq("store_id", storeId);
          if (fbErr) throw fbErr;
        } else {
          throw error;
        }
      }
    }

    await supabaseClient.from("audit_logs").insert([
      {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        store_id: storeId,
        ts: new Date().toISOString(),
        user_id: user?.id || "system",
        user_name: user?.name || "Admin",
        action: "update",
        entity: "stock_check",
        entity_id: doc.id,
        summary: `Reviziya (${doc.branch}): ${doc.items.length} ta tovar, farq: ${doc.totalDiffQty > 0 ? "+" : ""}${doc.totalDiffQty} dona`,
      },
    ]);
  } else {
    const db = readLocalDb();
    const adjMap = new Map(adjustments.map((a) => [a.id, a]));
    db.products = (db.products || []).map((p) => {
      if (!belongsToStore(p, storeId)) return p;
      const adj = adjMap.get(p.id);
      if (!adj) return p;
      return { ...p, quantity: adj.newTotalQty, branchStock: adj.nextStock };
    });
    db.audit_logs = db.audit_logs || [];
    db.audit_logs.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      storeId,
      ts: new Date().toISOString(),
      userId: user?.id || "system",
      userName: user?.name || "Admin",
      action: "update",
      entity: "stock_check",
      entityId: doc.id,
      summary: `Reviziya (${doc.branch}): ${doc.items.length} ta tovar, farq: ${doc.totalDiffQty > 0 ? "+" : ""}${doc.totalDiffQty} dona`,
    });
    writeLocalDb(db);
  }

  const changedItems = doc.items.filter((i) => i.diffQty !== 0);
  if (changedItems.length > 0) {
    const lines = changedItems
      .slice(0, 8)
      .map(
        (i) =>
          `• ${escapeTgHtml(i.productName)}: ${i.expectedQty} -> ${i.countedQty} (${i.diffQty > 0 ? "+" : ""}${i.diffQty})`,
      );
    if (changedItems.length > 8) {
      lines.push(`... va yana ${changedItems.length - 8} ta tovar`);
    }
    const diffFormatted = Math.round(doc.totalDiffAmount).toLocaleString("ru-RU");
    notifyStoreAlert(
      storeId,
      "alert_on_sale_delete",
      [
        `📋 <b>Inventarizatsiya (Reviziya) tasdiqlandi</b>`,
        `📍 Filial: <b>${escapeTgHtml(doc.branch)}</b>`,
        `👤 Tekshiruvchi: <b>${escapeTgHtml(user?.name || "Admin")}</b>`,
        `📦 Tovarlar: ${doc.items.length} ta | Farq: <b>${doc.totalDiffQty > 0 ? "+" : ""}${doc.totalDiffQty} dona</b> (${doc.totalDiffAmount > 0 ? "+" : ""}${diffFormatted} so'm)`,
        "",
        ...lines,
      ].join("\n"),
    ).catch(() => {});
  }
}

export async function listStockChecks(storeId) {
  const cacheKey = storeCacheKey(storeId, "stock_checks");
  const cached = await getCached(cacheKey);
  if (cached) return { checks: cached };

  if (isSupabaseConfigured) {
    try {
      const rows = await fetchAllSupabaseRows(() =>
        supabaseClient
          .from("stock_checks")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false }),
      );
      const checks = rows.map(toFeStockCheck);
      await setCached(cacheKey, checks);
      return { checks };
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
  return { checks };
}

export async function createStockCheckDoc(storeId, user, payload) {
  const { id: bodyId, branch, date, status = "Tasdiqlangan", note = "", items: rawItems } = payload;

  const checkId = bodyId || `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const docDate = date || nowIso.split("T")[0];
  const reqItems = deduplicateItems(rawItems);
  const branches = await getStoreBranches(storeId);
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

export async function confirmStockCheckDoc(storeId, user, id) {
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
  if (existing.status === "Tasdiqlangan") {
    return { status: 400, error: "Bu reviziya allaqachon tasdiqlangan" };
  }

  const branches = await getStoreBranches(storeId);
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

export async function deleteStockCheckDoc(storeId, id) {
  if (isSupabaseConfigured) {
    const { error } = await supabaseClient
      .from("stock_checks")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);
    if (error) throw error;
  } else {
    const db = readLocalDb();
    db.stock_checks = (db.stock_checks || []).filter(
      (x) => !(x.id === id && belongsToStore(x, storeId)),
    );
    writeLocalDb(db);
  }
  await clearCheckCaches(storeId);
  return { status: 200, data: { success: true } };
}
