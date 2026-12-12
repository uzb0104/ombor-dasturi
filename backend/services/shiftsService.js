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
import { belongsToStore, storeCacheKey } from "../lib/tenant.js";
import { escapeTgHtml, notifyStoreAlert } from "../lib/telegram.js";

function isShiftsTableMissing(error) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    String(error.message || "").includes("cash_shifts")
  );
}

export function toFeShift(row) {
  if (!row) return null;
  const openingCash = Number(row.opening_cash ?? row.openingCash ?? 0);
  const expectedCash = Number(row.expected_cash ?? row.expectedCash ?? openingCash);
  const actualCashRaw = row.actual_cash ?? row.actualCash;
  const actualCash = actualCashRaw != null ? Number(actualCashRaw) : null;
  return {
    id: row.id,
    storeId: row.store_id ?? row.storeId ?? "store_default",
    branch: row.branch || "Asosiy ombor",
    status: row.status || "Ochiq",
    openedById: row.opened_by_id ?? row.openedById ?? "",
    openedByName: row.opened_by_name ?? row.openedByName ?? "",
    openedAt: row.opened_at ?? row.openedAt ?? new Date().toISOString(),
    openingCash,
    closedById: row.closed_by_id ?? row.closedById ?? "",
    closedByName: row.closed_by_name ?? row.closedByName ?? "",
    closedAt: row.closed_at ?? row.closedAt ?? null,
    actualCash,
    expectedCash,
    diffCash: actualCash != null ? actualCash - expectedCash : 0,
    cashSales: Number(row.cash_sales ?? row.cashSales ?? 0),
    cardSales: Number(row.card_sales ?? row.cardSales ?? 0),
    transferSales: Number(row.transfer_sales ?? row.transferSales ?? 0),
    debtCash: Number(row.debt_cash ?? row.debtCash ?? 0),
    debtCard: Number(row.debt_card ?? row.debtCard ?? 0),
    debtTransfer: Number(row.debt_transfer ?? row.debtTransfer ?? 0),
    cashReturns: Number(row.cash_returns ?? row.cashReturns ?? 0),
    cashExpenses: Number(row.cash_expenses ?? row.cashExpenses ?? 0),
    salesCount: Number(row.sales_count ?? row.salesCount ?? 0),
    note: row.note ?? "",
    createdAt: row.created_at ?? row.createdAt ?? row.opened_at ?? new Date().toISOString(),
  };
}

function toTashkentDateStr(isoOrMs) {
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 5 * 3600 * 1000).toISOString().slice(0, 10);
}

function isWithinShiftWindow(row, startMs, endMs) {
  const rawCreated = row?.created_at || row?.createdAt;
  if (rawCreated) {
    const ms = Date.parse(rawCreated);
    if (!Number.isNaN(ms)) return ms >= startMs && ms <= endMs;
  }
  const rawDate = String(row?.date || "").trim();
  if (!rawDate) return false;
  // To'liq sana-vaqt bo'lsa (ISO yoki "YYYY-MM-DD HH:mm")
  if (rawDate.includes("T") || rawDate.includes(":")) {
    const normalized = rawDate.includes("T") ? rawDate : rawDate.replace(" ", "T");
    const withTz = /Z$|[+-]\d{2}:\d{2}$/.test(normalized) ? normalized : `${normalized}+05:00`;
    const ms = Date.parse(withTz);
    if (!Number.isNaN(ms)) return ms >= startMs && ms <= endMs;
  }
  // Faqat sana ("YYYY-MM-DD") bo'lsa va mahalliy bazada createdAt bo'lmasa
  const startDate = toTashkentDateStr(startMs);
  const endDate = toTashkentDateStr(endMs);
  const datePart = rawDate.slice(0, 10);
  return datePart >= startDate && datePart <= endDate;
}

async function fetchStoreShiftRecords(storeId) {
  if (isSupabaseConfigured) {
    const safeFetch = async (table) => {
      try {
        return await fetchAllSupabaseRows(() =>
          supabaseClient.from(table).select("*").eq("store_id", storeId),
        );
      } catch {
        return [];
      }
    };
    const [sales, returns, debtPayments, expenses] = await Promise.all([
      safeFetch("sales"),
      safeFetch("sale_returns"),
      safeFetch("debt_payments"),
      safeFetch("expenses"),
    ]);
    return { sales, returns, debtPayments, expenses };
  }

  const db = readLocalDb();
  return {
    sales: (db.sales || []).filter((x) => belongsToStore(x, storeId)),
    returns: (db.sale_returns || []).filter((x) => belongsToStore(x, storeId)),
    debtPayments: (db.debt_payments || []).filter((x) => belongsToStore(x, storeId)),
    expenses: (db.expenses || []).filter((x) => belongsToStore(x, storeId)),
  };
}

export async function computeShiftMetrics(storeId, openedAtIso, closedAtIso, openingCash = 0) {
  const startMs = Date.parse(openedAtIso);
  const endMs = closedAtIso ? Date.parse(closedAtIso) : Date.now();
  const { sales, returns, debtPayments, expenses } = await fetchStoreShiftRecords(storeId);

  let cashSales = 0;
  let cardSales = 0;
  let transferSales = 0;
  let salesCount = 0;

  for (const s of sales) {
    if (!isWithinShiftWindow(s, startMs, endMs)) continue;
    salesCount += 1;
    const payType = s.payment_type ?? s.paymentType ?? "Naqd";
    const paid = Number(s.paid ?? s.total ?? 0);
    if (payType === "Karta") {
      cardSales += paid;
    } else if (payType === "O'tkazma") {
      transferSales += paid;
    } else {
      // Naqd, Qarz avansi yoki Aralash
      cashSales += paid;
    }
  }

  let debtCash = 0;
  let debtCard = 0;
  let debtTransfer = 0;
  for (const dp of debtPayments) {
    if ((dp.type || "customer") !== "customer") continue;
    if (!isWithinShiftWindow(dp, startMs, endMs)) continue;
    const amt = Number(dp.amount || 0);
    const method = dp.payment_method ?? dp.paymentMethod ?? "Naqd";
    if (method === "Karta") debtCard += amt;
    else if (method === "O'tkazma") debtTransfer += amt;
    else debtCash += amt;
  }

  let cashReturns = 0;
  for (const ret of returns) {
    if (!isWithinShiftWindow(ret, startMs, endMs)) continue;
    const method = ret.payment_method ?? ret.paymentMethod ?? "Naqd";
    if (method === "Naqd") {
      cashReturns += Number(ret.total_refund ?? ret.totalRefund ?? 0);
    }
  }

  let cashExpenses = 0;
  for (const exp of expenses) {
    if (!isWithinShiftWindow(exp, startMs, endMs)) continue;
    cashExpenses += Number(exp.amount || 0);
  }

  const openCash = Number(openingCash || 0);
  const expectedCash = Math.round(openCash + cashSales + debtCash - cashReturns - cashExpenses);

  return {
    salesCount,
    cashSales: Math.round(cashSales),
    cardSales: Math.round(cardSales),
    transferSales: Math.round(transferSales),
    debtCash: Math.round(debtCash),
    debtCard: Math.round(debtCard),
    debtTransfer: Math.round(debtTransfer),
    cashReturns: Math.round(cashReturns),
    cashExpenses: Math.round(cashExpenses),
    expectedCash,
  };
}

export async function listShifts(storeId) {
  const cacheKey = storeCacheKey(storeId, "cash_shifts");
  let shifts = await getCached(cacheKey);

  if (!shifts) {
    if (isSupabaseConfigured) {
      try {
        const rows = await fetchAllSupabaseRows(() =>
          supabaseClient
            .from("cash_shifts")
            .select("*")
            .eq("store_id", storeId)
            .order("opened_at", { ascending: false }),
        );
        shifts = rows.map(toFeShift);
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

  const activeShift = shifts.find((s) => s.status === "Ochiq") || null;
  let livePreview = null;
  if (activeShift) {
    livePreview = await computeShiftMetrics(
      storeId,
      activeShift.openedAt,
      null,
      activeShift.openingCash,
    );
  }

  return { shifts, activeShift, livePreview };
}

export async function openShiftDoc(storeId, user, payload) {
  const { id: bodyId, branch = "Asosiy ombor", openingCash = 0, note = "" } = payload;

  const { shifts, tableMissing } = await listShifts(storeId);
  if (tableMissing) {
    return {
      status: 400,
      error:
        "Supabase'da cash_shifts jadvali topilmadi. backend/migrations/12_shifts_and_stock_checks.sql ni ishga tushiring.",
    };
  }

  const openAlready = shifts.find((s) => s.status === "Ochiq");
  if (openAlready) {
    return {
      status: 400,
      error: `Allaqachon ochiq smena mavjud (${openAlready.openedByName || "Kassir"} — ${openAlready.branch}). Avval uni yoping.`,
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

export async function closeShiftDoc(storeId, user, id, payload) {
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
  if (existing.status === "Yopiq") {
    return { status: 400, error: "Bu smena allaqachon yopilgan" };
  }

  const closedAt = new Date().toISOString();
  const metrics = await computeShiftMetrics(
    storeId,
    existing.openedAt,
    closedAt,
    existing.openingCash,
  );
  const actualCash = Number(payload.actualCash || 0);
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

  const diff = closedFe.actualCash - closedFe.expectedCash;
  const fmt = (n) => Math.round(Number(n || 0)).toLocaleString("ru-RU");
  notifyStoreAlert(
    storeId,
    "daily_report_enabled",
    [
      `🧾 <b>Z-OTCHET: Kassa smenasi yopildi</b>`,
      `📍 Filial: <b>${escapeTgHtml(closedFe.branch)}</b>`,
      `👤 Yopuvchi: <b>${escapeTgHtml(closedFe.closedByName || "Admin")}</b>`,
      `📊 Cheklar soni: <b>${closedFe.salesCount} ta</b>`,
      ``,
      `💵 Boshlang'ich kassa: <b>${fmt(closedFe.openingCash)} so'm</b>`,
      `💰 Naqd savdo: <b>+${fmt(closedFe.cashSales)} so'm</b>`,
      `💳 Karta savdo: <b>${fmt(closedFe.cardSales)} so'm</b>`,
      `🏦 O'tkazma: <b>${fmt(closedFe.transferSales)} so'm</b>`,
      `📥 Naqd qarz to'lovi: <b>+${fmt(closedFe.debtCash)} so'm</b>`,
      `↩️ Naqd vozvrat: <b>-${fmt(closedFe.cashReturns)} so'm</b>`,
      `💸 Xarajatlar: <b>-${fmt(closedFe.cashExpenses)} so'm</b>`,
      ``,
      `🧮 Kutilgan naqd: <b>${fmt(closedFe.expectedCash)} so'm</b>`,
      `✅ Haqiqiy naqd: <b>${fmt(closedFe.actualCash)} so'm</b>`,
      `${diff === 0 ? "✨" : diff > 0 ? "🟢" : "🔴"} Tafovut: <b>${diff > 0 ? "+" : ""}${fmt(diff)} so'm</b>`,
    ].join("\n"),
  ).catch(() => {});

  return { status: 200, data: closedFe };
}

export async function deleteShiftDoc(storeId, id) {
  if (isSupabaseConfigured) {
    const { error } = await supabaseClient
      .from("cash_shifts")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);
    if (error) throw error;
  } else {
    const db = readLocalDb();
    db.cash_shifts = (db.cash_shifts || []).filter(
      (x) => !(x.id === id && belongsToStore(x, storeId)),
    );
    writeLocalDb(db);
  }
  await clearCached(storeCacheKey(storeId, "cash_shifts"));
  return { status: 200, data: { success: true } };
}
