import { fetchAllSupabaseRows, isSupabaseConfigured, supabaseClient, readLocalDb } from "../db.js";
import {
  belongsToStore,
  getStoreById,
  getLocalStoreConstants,
  DEFAULT_STORE_BRANCHES,
} from "../tenant.js";
import { normalizeBranchStock } from "../branchStock.js";
import { escapeTgHtml, formatSomPlain, getTashkentDateTime } from "./config.js";

async function fetchStoreReportData(storeId) {
  let sales = [];
  let expenses = [];
  let returns = [];
  let debtPayments = [];
  let products = [];
  let branches = [...DEFAULT_STORE_BRANCHES];

  if (isSupabaseConfigured) {
    const [sRes, eRes, rRes, dRes, pRes, bRes] = await Promise.all([
      fetchAllSupabaseRows((from, to) =>
        supabaseClient.from("sales").select("*").eq("store_id", storeId).range(from, to),
      ),
      fetchAllSupabaseRows((from, to) =>
        supabaseClient.from("expenses").select("*").eq("store_id", storeId).range(from, to),
      ),
      fetchAllSupabaseRows((from, to) =>
        supabaseClient.from("sale_returns").select("*").eq("store_id", storeId).range(from, to),
      ),
      fetchAllSupabaseRows((from, to) =>
        supabaseClient.from("debt_payments").select("*").eq("store_id", storeId).range(from, to),
      ),
      fetchAllSupabaseRows((from, to) =>
        supabaseClient
          .from("products")
          .select("id,name,sku,vehicle,category,attributes,quantity,min_qty,buy_price,branch_stock")
          .eq("store_id", storeId)
          .range(from, to),
      ),
      supabaseClient.from("branches").select("name").eq("store_id", storeId),
    ]);
    sales = sRes.data || [];
    expenses = eRes.data || [];
    returns = rRes.data || [];
    debtPayments = dRes.data || [];
    products = pRes.data || [];
    if (Array.isArray(bRes.data) && bRes.data.length > 0) {
      branches = bRes.data.map((x) => x.name);
    }
  } else {
    const db = readLocalDb();
    sales = (db.sales || []).filter((x) => belongsToStore(x, storeId));
    expenses = (db.expenses || []).filter((x) => belongsToStore(x, storeId));
    returns = (db.sale_returns || []).filter((x) => belongsToStore(x, storeId));
    debtPayments = (db.debt_payments || []).filter((x) => belongsToStore(x, storeId));
    products = (db.products || []).filter((x) => belongsToStore(x, storeId));
    branches = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
  }

  return { sales, expenses, returns, debtPayments, products, branches };
}

export async function buildDailyReportMessage(storeId, targetDateStr) {
  const dateStr = targetDateStr || getTashkentDateTime().dateStr;
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { sales, expenses, returns, debtPayments, products } = await fetchStoreReportData(storeId);

  const isDayMatch = (rawDate) => String(rawDate || "").slice(0, 10) === dateStr;
  const daySales = sales.filter((s) => isDayMatch(s.date));
  const dayExpenses = expenses.filter((e) => isDayMatch(e.date));
  const dayReturns = returns.filter((r) => isDayMatch(r.date));
  const dayDebts = debtPayments.filter(
    (d) => isDayMatch(d.date) && (d.type === "customer" || !d.type),
  );

  let cashTotal = 0;
  let cardTotal = 0;
  let transferTotal = 0;
  let debtTotal = 0;
  let salesTotal = 0;
  let grossProfit = 0;

  for (const s of daySales) {
    const t = Number(s.total) || 0;
    const prof = Number(s.profit) || 0;
    const pt = s.payment_type ?? s.paymentType;
    salesTotal += t;
    grossProfit += prof;
    if (pt === "Naqd") cashTotal += t;
    else if (pt === "Karta") cardTotal += t;
    else if (pt === "O'tkazma") transferTotal += t;
    else if (pt === "Qarz") {
      const paid = Number(s.paid) || 0;
      cashTotal += paid;
      debtTotal += Math.max(0, t - paid);
    }
  }

  const expensesSum = dayExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const returnsSum = dayReturns.reduce(
    (acc, r) => acc + (Number(r.total_refund ?? r.totalRefund) || 0),
    0,
  );
  const debtPaidSum = dayDebts.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
  const lowStockCount = products.filter(
    (p) => Number(p.quantity || 0) <= Number(p.min_qty ?? p.minQty ?? 0),
  ).length;
  const outStockCount = products.filter((p) => Number(p.quantity || 0) <= 0).length;
  const netProfit = grossProfit - expensesSum;

  return [
    `📊 <b>${escapeTgHtml(storeName)} — Kunlik hisobot</b>`,
    `📅 Sana: <b>${escapeTgHtml(dateStr)}</b>`,
    ``,
    `🛒 Sotuvlar: <b>${daySales.length} ta</b> (${formatSomPlain(salesTotal)})`,
    `💵 Naqd kassa: <b>${formatSomPlain(cashTotal)}</b>`,
    `💳 Karta: <b>${formatSomPlain(cardTotal)}</b> · 🏦 O'tkazma: <b>${formatSomPlain(transferTotal)}</b>`,
    `📝 Qarzga sotuv: <b>${formatSomPlain(debtTotal)}</b>`,
    `✅ Qarz to'lovlari (mijozlar): <b>${formatSomPlain(debtPaidSum)}</b>`,
    `↩️ Qaytarishlar (Vozvrat): <b>${dayReturns.length} ta</b> (${formatSomPlain(returnsSum)})`,
    `💸 Xarajatlar: <b>${formatSomPlain(expensesSum)}</b>`,
    ``,
    `📈 Yalpi foyda: <b>${formatSomPlain(grossProfit)}</b>`,
    `💎 Sof foyda: <b>${formatSomPlain(netProfit)}</b>`,
    `📦 Ombor: <b>${outStockCount} ta</b> tugagan · <b>${lowStockCount} ta</b> kam qolgan`,
  ].join("\n");
}

export async function buildCashboxMessage(storeId) {
  const { dateStr } = getTashkentDateTime();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { sales, expenses, returns, debtPayments } = await fetchStoreReportData(storeId);
  const isDayMatch = (rawDate) => String(rawDate || "").slice(0, 10) === dateStr;

  const daySales = sales.filter((s) => isDayMatch(s.date));
  const dayExpenses = expenses.filter((e) => isDayMatch(e.date));
  const dayReturns = returns.filter((r) => isDayMatch(r.date));
  const dayDebts = debtPayments.filter(
    (d) => isDayMatch(d.date) && (d.type === "customer" || !d.type),
  );

  let cashSales = 0;
  let cardSales = 0;
  let transferSales = 0;
  let grossProfit = 0;

  for (const s of daySales) {
    const t = Number(s.total) || 0;
    const pt = s.payment_type ?? s.paymentType;
    grossProfit += Number(s.profit) || 0;
    if (pt === "Naqd") cashSales += t;
    else if (pt === "Karta") cardSales += t;
    else if (pt === "O'tkazma") transferSales += t;
    else if (pt === "Qarz") cashSales += Number(s.paid) || 0;
  }

  let debtCash = 0;
  let debtCard = 0;
  let debtTransfer = 0;
  for (const d of dayDebts) {
    const amt = Number(d.amount) || 0;
    const pm = d.payment_method ?? d.paymentMethod ?? "Naqd";
    if (pm === "Karta") debtCard += amt;
    else if (pm === "O'tkazma") debtTransfer += amt;
    else debtCash += amt;
  }

  const cashRefunds = dayReturns
    .filter((r) => (r.payment_method ?? r.paymentMethod) === "Naqd")
    .reduce((acc, r) => acc + (Number(r.total_refund ?? r.totalRefund) || 0), 0);
  const expensesSum = dayExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const netCash = cashSales + debtCash - cashRefunds - expensesSum;

  return [
    `💰 <b>${escapeTgHtml(storeName)} — Bugungi kassa va foyda</b>`,
    `📅 Sana: <b>${escapeTgHtml(dateStr)}</b>`,
    ``,
    `💵 Naqd savdo + qarz to'lovi: <b>${formatSomPlain(cashSales + debtCash)}</b>`,
    `💳 Karta tushumi: <b>${formatSomPlain(cardSales + debtCard)}</b>`,
    `🏦 O'tkazma tushumi: <b>${formatSomPlain(transferSales + debtTransfer)}</b>`,
    `↩️ Naqd vozvratlar: <b>-${formatSomPlain(cashRefunds)}</b>`,
    `💸 Xarajatlar: <b>-${formatSomPlain(expensesSum)}</b>`,
    `💼 Kassadagi taxminiy naqd qoldiq: <b>${formatSomPlain(netCash)}</b>`,
    ``,
    `📈 Bugungi yalpi foyda: <b>${formatSomPlain(grossProfit)}</b>`,
    `💎 Xarajatlardan keyingi sof foyda: <b>${formatSomPlain(grossProfit - expensesSum)}</b>`,
  ].join("\n");
}

export async function buildReturnsSummaryMessage(storeId) {
  const { dateStr } = getTashkentDateTime();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { returns } = await fetchStoreReportData(storeId);
  const dayReturns = returns.filter((r) => String(r.date || "").slice(0, 10) === dateStr);
  const totalRefund = dayReturns.reduce(
    (acc, r) => acc + (Number(r.total_refund ?? r.totalRefund) || 0),
    0,
  );

  if (dayReturns.length === 0) {
    return `↩️ <b>${escapeTgHtml(storeName)}</b>\n✅ Bugun (${dateStr}) vozvrat (tovar qaytarish) bo'lmagan.`;
  }

  const lines = dayReturns.slice(0, 10).map((r, i) => {
    const items = Array.isArray(r.items) ? r.items : [];
    const first = items[0]?.productName || "Tovar";
    const amt = formatSomPlain(r.total_refund ?? r.totalRefund);
    return `${i + 1}. <b>${escapeTgHtml(first)}</b> (${r.branch || "Asosiy ombor"}) — ${amt}`;
  });

  return [
    `↩️ <b>${escapeTgHtml(storeName)} — Bugungi vozvratlar (${dayReturns.length} ta)</b>`,
    `Jami qaytarilgan: <b>${formatSomPlain(totalRefund)}</b>`,
    ``,
    ...lines,
  ].join("\n");
}

export async function buildBranchesStockMessage(storeId) {
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { products, branches } = await fetchStoreReportData(storeId);

  const totals = new Map();
  const values = new Map();
  for (const b of branches) {
    totals.set(b, 0);
    values.set(b, 0);
  }

  for (const p of products) {
    const bs = normalizeBranchStock(p, branches);
    const price = Number(p.buy_price ?? p.buyPrice ?? 0);
    for (const [b, qty] of Object.entries(bs)) {
      totals.set(b, (totals.get(b) || 0) + qty);
      values.set(b, (values.get(b) || 0) + qty * price);
    }
  }

  const lines = Array.from(totals.entries()).map(
    ([branch, qty], i) =>
      `${i + 1}. <b>${escapeTgHtml(branch)}</b>: <b>${qty} dona</b> (${formatSomPlain(values.get(branch) || 0)})`,
  );

  return [
    `🔄 <b>${escapeTgHtml(storeName)} — Filiallar kesimidagi ombor</b>`,
    `Jami xilma-xil tovarlar: <b>${products.length} xil</b>`,
    ``,
    ...lines,
  ].join("\n");
}

function buildChunkedMessages(title, subtitleLines, itemLines, maxLen = 3600) {
  const chunks = [];
  let current = [];
  let currentLen = title.length + subtitleLines.join("\n").length + 40;

  for (const line of itemLines) {
    if (current.length > 0 && currentLen + line.length + 1 > maxLen) {
      chunks.push(current);
      current = [];
      currentLen = title.length + 40;
    }
    current.push(line);
    currentLen += line.length + 1;
  }
  if (current.length > 0) chunks.push(current);

  const totalParts = chunks.length;
  return chunks.map((lines, idx) => {
    const partLabel = totalParts > 1 ? ` <i>(${idx + 1}/${totalParts})</i>` : "";
    const head = idx === 0 ? [title + partLabel, ...subtitleLines, ""] : [title + partLabel, ""];
    return [...head, ...lines].join("\n");
  });
}

function getProductVehicleLabel(p) {
  const attrVeh = Array.isArray(p?.attributes?.vehicles)
    ? p.attributes.vehicles.filter(Boolean).join(", ")
    : "";
  return String(p?.vehicle || attrVeh || "").trim();
}

export async function buildLowStockMessages(storeId) {
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { products } = await fetchStoreReportData(storeId);
  const low = products
    .filter((p) => Number(p.quantity || 0) <= Number(p.min_qty ?? p.minQty ?? 0))
    .sort((a, b) => Number(a.quantity || 0) - Number(b.quantity || 0));

  if (low.length === 0) {
    return [`📦 <b>${escapeTgHtml(storeName)}</b>\n✅ Barcha tovarlar zaxirasi yetarli!`];
  }

  const lines = low.map((p, idx) => {
    const veh = getProductVehicleLabel(p);
    const sku = p.sku ? String(p.sku).trim() : "";
    const meta = [veh ? `🚗 ${escapeTgHtml(veh)}` : "", sku ? `Kod: ${escapeTgHtml(sku)}` : ""]
      .filter(Boolean)
      .join(" · ");
    const qty = Number(p.quantity || 0);
    const minQty = Number(p.min_qty ?? p.minQty ?? 0);
    return `${idx + 1}. <b>${escapeTgHtml(p.name)}</b>${meta ? ` <i>(${meta})</i>` : ""} — <b>${qty} dona</b>${minQty > 0 ? ` <i>[min: ${minQty}]</i>` : ""}`;
  });

  return buildChunkedMessages(
    `📦 <b>${escapeTgHtml(storeName)} — Kam qolgan / tugagan tovarlar (${low.length} ta)</b>`,
    [],
    lines,
  );
}

export async function buildDebtorsMessages(storeId) {
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  let customers = [];
  if (isSupabaseConfigured) {
    const { data } = await supabaseClient
      .from("customers")
      .select("name,phone,vehicle,debt")
      .eq("store_id", storeId)
      .gt("debt", 0);
    customers = data || [];
  } else {
    const db = readLocalDb();
    customers = (db.customers || []).filter(
      (c) => belongsToStore(c, storeId) && Number(c.debt || 0) > 0,
    );
  }
  const sorted = customers.sort((a, b) => Number(b.debt || 0) - Number(a.debt || 0));
  const totalDebt = sorted.reduce((acc, c) => acc + Number(c.debt || 0), 0);
  if (sorted.length === 0) {
    return [`💳 <b>${escapeTgHtml(storeName)}</b>\n✅ Hozircha qarzdor mijozlar yo'q.`];
  }
  const lines = sorted.map((c, i) => {
    const extra = [
      c.phone ? escapeTgHtml(c.phone) : "",
      c.vehicle ? `🚗 ${escapeTgHtml(c.vehicle)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return `${i + 1}. <b>${escapeTgHtml(c.name)}</b>${extra ? ` (${extra})` : ""} — <b>${formatSomPlain(c.debt)}</b>`;
  });
  return buildChunkedMessages(
    `💳 <b>${escapeTgHtml(storeName)} — Qarzdor mijozlar (${sorted.length} ta)</b>`,
    [`Jami qarz: <b>${formatSomPlain(totalDebt)}</b>`],
    lines,
  );
}
