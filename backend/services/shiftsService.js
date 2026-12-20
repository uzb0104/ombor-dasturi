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
import { belongsToBranch, belongsToStore, storeCacheKey } from "../lib/tenant.js";
import {
  computeShiftMetrics,
  isShiftsTableMissing,
  notifyShiftClosed,
  toFeShift,
} from "./shifts/helpers.js";

export { toFeShift, computeShiftMetrics };

export async function listShifts(storeId, activeBranch = null) {
  const cacheKey = storeCacheKey(storeId, "cash_shifts");
  let shifts = await getCached(cacheKey);

  if (!shifts) {
    if (isSupabaseConfigured) {
      try {
        const { data: rows, error } = await fetchAllSupabaseRows((from, to) =>
          supabaseClient
            .from("cash_shifts")
            .select("*")
            .eq("store_id", storeId)
            .order("opened_at", { ascending: false })
            .range(from, to),
        );
        if (error) throw error;
        shifts = (rows || []).map(toFeShift);
        await setCached(cacheKey, shifts);
      } catch (error) {
        if (isShiftsTableMissing(error)) {
          return { shifts: [], activeShift: null, livePreview: null, tableMissing: true };
        }
        throw error;
      }
    } else {
      const db = readLocalDb();
      shifts = (db.cash_shifts || [])
        .filter((x) => belongsToStore(x, storeId))
        .map(toFeShift)
        .sort((a, b) => String(b.openedAt || "").localeCompare(String(a.openedAt || "")));
      await setCached(cacheKey, shifts);
    }
  }

  const scopedShifts = shifts.filter((s) => belongsToBranch(s, activeBranch));
  const activeShift = scopedShifts.find((s) => s.status === "Ochiq") || null;
  let livePreview = null;
  if (activeShift) {
    livePreview = await computeShiftMetrics(
      storeId,
      activeShift.openedAt,
      null,
      activeShift.openingCash,
      activeShift.branch,
    );
  }

  return { shifts: scopedShifts, activeShift, livePreview };
}

export async function openShiftDoc(storeId, user, payload, callerBranch = null) {
  const {
    id: bodyId,
    branch: requestedBranch = "Asosiy ombor",
    openingCash = 0,
    note = "",
  } = payload;
  const branch = callerBranch || requestedBranch || "Asosiy ombor";

  const { shifts, tableMissing } = await listShifts(storeId);
  if (tableMissing) {
    return {
      status: 400,
      error:
        "Supabase'da cash_shifts jadvali topilmadi. backend/migrations/12_shifts_and_stock_checks.sql ni ishga tushiring.",
    };
  }

  const openAlready = shifts.find(
    (s) => s.status === "Ochiq" && (s.branch || "Asosiy ombor") === branch,
  );
  if (openAlready) {
    return {
      status: 400,
      error: `"${branch}" filialida allaqachon ochiq smena mavjud (${openAlready.openedByName || "Kassir"}). Avval uni yoping.`,
    };
  }

  const nowIso = new Date().toISOString();
  const record = {
    id: bodyId || `shf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    store_id: storeId,
    branch,
    status: "Ochiq",
    opened_by_id: user?.id || "",
    opened_by_name: user?.name || "Admin",
    opened_at: nowIso,
    opening_cash: Number(openingCash || 0),
    expected_cash: Number(openingCash || 0),
    note,
    created_at: nowIso,
  };

  let savedFe = null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("cash_shifts")
      .insert([record])
      .select()
      .single();
    if (error) throw error;
    savedFe = toFeShift(data);
  } else {
    const db = readLocalDb();
    db.cash_shifts = db.cash_shifts || [];
    db.cash_shifts.unshift(record);
    writeLocalDb(db);
    savedFe = toFeShift(record);
  }

  await clearCached(storeCacheKey(storeId, "cash_shifts"));
  return { status: 200, data: savedFe };
}

export async function closeShiftDoc(storeId, user, id, payload, callerBranch = null) {
  let existing = null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("cash_shifts")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (error) throw error;
    existing = toFeShift(data);
  } else {
    const db = readLocalDb();
    const row = (db.cash_shifts || []).find((x) => x.id === id && belongsToStore(x, storeId));
    existing = toFeShift(row);
  }

  if (!existing) return { status: 404, error: "Smena topilmadi" };
  if (callerBranch && !belongsToBranch(existing, callerBranch)) {
    return { status: 403, error: "Boshqa filial smenasini yopish ruxsati yo'q" };
  }
  if (existing.status === "Yopiq") {
    return { status: 400, error: "Bu smena allaqachon yopilgan" };
  }

  const closedAt = new Date().toISOString();
  const metrics = await computeShiftMetrics(
    storeId,
    existing.openedAt,
    closedAt,
    existing.openingCash,
    existing.branch,
  );
  const actualCash = Number(payload.actualCash || 0);
  const diff = actualCash - metrics.expectedCash;
  if (diff !== 0 && String(payload.note || "").trim().length < 3) {
    return {
      status: 400,
      error:
        "Kassada tafovut (kamomad yoki ortiqcha) mavjud — yopish sababini kamida 3 ta belgi bilan yozish majburiy",
    };
  }
  const mergedNote = payload.note ? payload.note : existing.note || "";

  const updateFields = {
    status: "Yopiq",
    closed_by_id: user?.id || "",
    closed_by_name: user?.name || "Admin",
    closed_at: closedAt,
    actual_cash: actualCash,
    expected_cash: metrics.expectedCash,
    cash_sales: metrics.cashSales,
    card_sales: metrics.cardSales,
    transfer_sales: metrics.transferSales,
    debt_cash: metrics.debtCash,
    debt_card: metrics.debtCard,
    debt_transfer: metrics.debtTransfer,
    cash_returns: metrics.cashReturns,
    cash_expenses: metrics.cashExpenses,
    sales_count: metrics.salesCount,
    note: mergedNote,
  };

  let closedFe = null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("cash_shifts")
      .update(updateFields)
      .eq("id", id)
      .eq("store_id", storeId)
      .select()
      .single();
    if (error) throw error;
    closedFe = toFeShift(data);
  } else {
    const db = readLocalDb();
    db.cash_shifts = (db.cash_shifts || []).map((row) =>
      row.id === id && belongsToStore(row, storeId) ? { ...row, ...updateFields } : row,
    );
    writeLocalDb(db);
    closedFe = toFeShift({ ...existing, ...updateFields });
  }

  await clearCached(storeCacheKey(storeId, "cash_shifts"));
  notifyShiftClosed(storeId, closedFe);
  return { status: 200, data: closedFe };
}

export async function deleteShiftDoc(storeId, id, callerBranch = null) {
  if (isSupabaseConfigured) {
    if (callerBranch) {
      const { data: existing } = await supabaseClient
        .from("cash_shifts")
        .select("id, branch")
        .eq("id", id)
        .eq("store_id", storeId)
        .maybeSingle();
      if (existing && (existing.branch || "Asosiy ombor") !== callerBranch) {
        return { status: 403, error: "Boshqa filial smenasini o'chirish ruxsati yo'q" };
      }
    }
    const { error } = await supabaseClient
      .from("cash_shifts")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);
    if (error) throw error;
  } else {
    const db = readLocalDb();
    const existing = (db.cash_shifts || []).find((x) => x.id === id && belongsToStore(x, storeId));
    if (existing && callerBranch && !belongsToBranch(existing, callerBranch)) {
      return { status: 403, error: "Boshqa filial smenasini o'chirish ruxsati yo'q" };
    }
    db.cash_shifts = (db.cash_shifts || []).filter(
      (x) => !(x.id === id && belongsToStore(x, storeId)),
    );
    writeLocalDb(db);
  }
  await clearCached(storeCacheKey(storeId, "cash_shifts"));
  return { status: 200, data: { success: true } };
}
