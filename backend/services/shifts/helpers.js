import {
  fetchAllSupabaseRows,
  isSupabaseConfigured,
  readLocalDb,
  supabaseClient,
} from "../../lib/db.js";
import { belongsToBranch, belongsToStore } from "../../lib/tenant.js";
import { escapeTgHtml, notifyStoreAlert } from "../../lib/telegram.js";

export function isShiftsTableMissing(error) {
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

export function isWithinShiftWindow(row, startMs, endMs) {
  const rawCreated = row?.created_at || row?.createdAt;
  if (rawCreated) {
    const ms = Date.parse(rawCreated);
    if (!Number.isNaN(ms)) return ms >= startMs && ms <= endMs;
  }
  const rawDate = String(row?.date || "").trim();
  if (!rawDate) return false;
  if (rawDate.includes("T") || rawDate.includes(":")) {
    const normalized = rawDate.includes("T") ? rawDate : rawDate.replace(" ", "T");
    const withTz = /Z$|[+-]\d{2}:\d{2}$/.test(normalized) ? normalized : `${normalized}+05:00`;
    const ms = Date.parse(withTz);
    if (!Number.isNaN(ms)) return ms >= startMs && ms <= endMs;
  }
  const startDate = toTashkentDateStr(startMs);
  const endDate = toTashkentDateStr(endMs);
  const datePart = rawDate.slice(0, 10);
  return datePart >= startDate && datePart <= endDate;
}

export async function fetchStoreShiftRecords(storeId) {
  if (isSupabaseConfigured) {
    const safeFetch = async (table) => {
      try {
        const { data, error } = await fetchAllSupabaseRows((from, to) =>
          supabaseClient.from(table).select("*").eq("store_id", storeId).range(from, to),
        );
        return error ? [] : data || [];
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

export async function computeShiftMetrics(
  storeId,
  openedAtIso,
  closedAtIso,
  openingCash = 0,
  branch = null,
) {
  const startMs = Date.parse(openedAtIso);
  const endMs = closedAtIso ? Date.parse(closedAtIso) : Date.now();
  const { sales, returns, debtPayments, expenses } = await fetchStoreShiftRecords(storeId);

  let cashSales = 0;
  let cardSales = 0;
  let transferSales = 0;
  let salesCount = 0;

  for (const s of sales) {
    if (!belongsToBranch(s, branch) || !isWithinShiftWindow(s, startMs, endMs)) continue;
    salesCount += 1;
    const payType = s.payment_type ?? s.paymentType ?? "Naqd";
    const total = Number(s.total ?? 0);
    const isMixed = payType === "Aralash" || String(s.id || "").startsWith("sale_mix_");
    if (isMixed) {
      const cashPart = Math.min(total, Math.max(0, Number(s.cashPaid ?? s.paid ?? 0)));
      const cardPart = Math.max(0, Number(s.cardPaid ?? total - cashPart));
      cashSales += cashPart;
      cardSales += cardPart;
      continue;
    }
    const paid = Number(s.paid ?? total);
    if (payType === "Karta") cardSales += paid;
    else if (payType === "O'tkazma") transferSales += paid;
    else cashSales += paid;
  }

  let debtCash = 0;
  let debtCard = 0;
  let debtTransfer = 0;
  for (const dp of debtPayments) {
    if ((dp.type || "customer") !== "customer") continue;
    if (!belongsToBranch(dp, branch) || !isWithinShiftWindow(dp, startMs, endMs)) continue;
    const amt = Number(dp.amount || 0);
    const method = dp.payment_method ?? dp.paymentMethod ?? "Naqd";
    if (method === "Karta") debtCard += amt;
    else if (method === "O'tkazma") debtTransfer += amt;
    else debtCash += amt;
  }

  let cashReturns = 0;
  for (const ret of returns) {
    if (!belongsToBranch(ret, branch) || !isWithinShiftWindow(ret, startMs, endMs)) continue;
    if ((ret.payment_method ?? ret.paymentMethod ?? "Naqd") === "Naqd") {
      cashReturns += Number(ret.total_refund ?? ret.totalRefund ?? 0);
    }
  }

  let cashExpenses = 0;
  for (const exp of expenses) {
    if (!belongsToBranch(exp, branch) || !isWithinShiftWindow(exp, startMs, endMs)) continue;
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

export function notifyShiftClosed(storeId, closedFe) {
  const diff = closedFe.actualCash - closedFe.expectedCash;
  const fmt = (n) => Math.round(Number(n || 0)).toLocaleString("ru-RU");
  const lines = [
    diff !== 0
      ? `🚨 <b>DIQQAT! Kassa smenasida ${diff < 0 ? "KAMOMAD" : "TAFOVUT"}</b>`
      : `🧾 <b>Z-OTCHET: Kassa smenasi yopildi</b>`,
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
  ];
  if (closedFe.note) {
    lines.push(`📝 Izoh / Sabab: <i>${escapeTgHtml(closedFe.note)}</i>`);
  }
  notifyStoreAlert(storeId, "daily_report_enabled", lines.join("\n"), {
    forceBranchActivity: diff !== 0,
  }).catch(() => {});
}
