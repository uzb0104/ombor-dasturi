import { fetchAllSupabaseRows, isSupabaseConfigured, readLocalDb, supabaseClient } from "../db.js";
import { belongsToStore, DEFAULT_STORE_BRANCHES, getLocalStoreConstants } from "../tenant.js";
import { formatSomPlain, getTashkentOffsetDateStr, toTashkentDateStr } from "./constants.js";

export const DIVIDER = "━━━━━━━━━━━━━━";

export async function fetchStoreReportData(storeId) {
  let sales = [];
  let expenses = [];
  let returns = [];
  let debtPayments = [];
  let products = [];
  let customers = [];
  let branches = [...DEFAULT_STORE_BRANCHES];
  let businessType = "auto";

  if (isSupabaseConfigured) {
    const [sRes, eRes, rRes, dRes, pRes, cRes, bRes, setRes] = await Promise.all([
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
          .select(
            "id,name,sku,barcode,vehicle,category,attributes,quantity,min_qty,buy_price,sell_price,branch_stock",
          )
          .eq("store_id", storeId)
          .range(from, to),
      ),
      fetchAllSupabaseRows((from, to) =>
        supabaseClient
          .from("customers")
          .select("id,name,phone,vehicle,debt")
          .eq("store_id", storeId)
          .range(from, to),
      ),
      supabaseClient.from("branches").select("name").eq("store_id", storeId),
      supabaseClient
        .from("app_settings")
        .select("receipt_template")
        .eq("id", storeId)
        .maybeSingle(),
    ]);

    sales = sRes.data || [];
    expenses = eRes.data || [];
    returns = rRes.data || [];
    debtPayments = dRes.data || [];
    products = pRes.data || [];
    customers = cRes.data || [];
    if (Array.isArray(bRes.data) && bRes.data.length > 0) {
      branches = bRes.data.map((x) => x.name);
    }
    const rawBt = setRes?.data?.receipt_template?._businessType;
    if (rawBt === "construction" || rawBt === "general") {
      businessType = rawBt;
    }

    const minDate = getTashkentOffsetDateStr(-14);
    const recentSaleIds = sales
      .filter((s) => toTashkentDateStr(s.date) >= minDate)
      .map((s) => s.id);
    if (recentSaleIds.length > 0) {
      const itemsBySale = new Map();
      for (let i = 0; i < recentSaleIds.length; i += 200) {
        const chunk = recentSaleIds.slice(i, i + 200);
        const { data: itemRows } = await supabaseClient
          .from("sale_items")
          .select("sale_id,product_id,product_name,qty,price")
          .in("sale_id", chunk);
        for (const it of itemRows || []) {
          const list = itemsBySale.get(it.sale_id) || [];
          list.push(it);
          itemsBySale.set(it.sale_id, list);
        }
      }
      sales = sales.map((s) => ({ ...s, items: s.items || itemsBySale.get(s.id) || [] }));
    }
  } else {
    const db = readLocalDb();
    sales = (db.sales || []).filter((x) => belongsToStore(x, storeId));
    expenses = (db.expenses || []).filter((x) => belongsToStore(x, storeId));
    returns = (db.sale_returns || []).filter((x) => belongsToStore(x, storeId));
    debtPayments = (db.debt_payments || []).filter((x) => belongsToStore(x, storeId));
    products = (db.products || []).filter((x) => belongsToStore(x, storeId));
    customers = (db.customers || []).filter((x) => belongsToStore(x, storeId));
    branches = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
    const localBt = db.store_settings?.[storeId]?.businessType;
    if (localBt === "construction" || localBt === "general") {
      businessType = localBt;
    }
  }

  return { sales, expenses, returns, debtPayments, products, customers, branches, businessType };
}

export function summarizePeriod(
  { sales, expenses, returns, debtPayments, products },
  datePredicate,
) {
  const periodSales = sales.filter((s) => datePredicate(toTashkentDateStr(s.date)));
  const periodExpenses = expenses.filter((e) => datePredicate(toTashkentDateStr(e.date)));
  const periodReturns = returns.filter((r) => datePredicate(toTashkentDateStr(r.date)));
  const periodDebts = debtPayments.filter(
    (d) => datePredicate(toTashkentDateStr(d.date)) && (d.type === "customer" || !d.type),
  );

  let cashSales = 0;
  let cardSales = 0;
  let transferSales = 0;
  let creditNewDebt = 0;
  let salesTotal = 0;
  let grossProfit = 0;
  let discountTotal = 0;

  const branchStats = new Map();
  const productMap = new Map(products.map((p) => [p.id, p]));
  const topProductsMap = new Map();

  for (const s of periodSales) {
    const t = Number(s.total) || 0;
    const prof = Number(s.profit) || 0;
    const disc = Number(s.discount) || 0;
    const rawPt = s.payment_type ?? s.paymentType;
    const isMixed =
      rawPt === "Aralash" || (typeof s.id === "string" && s.id.startsWith("sale_mix_"));
    const pt = isMixed ? "Aralash" : rawPt;
    const br = s.branch || "Asosiy ombor";

    salesTotal += t;
    grossProfit += prof;
    discountTotal += disc;

    if (pt === "Naqd") cashSales += t;
    else if (pt === "Karta") cardSales += t;
    else if (pt === "O'tkazma") transferSales += t;
    else if (pt === "Aralash") {
      const cashPart = Math.min(t, Math.max(0, Number(s.cash_paid ?? s.cashPaid ?? s.paid ?? 0)));
      const cardPart =
        s.card_paid != null || s.cardPaid != null
          ? Math.max(0, Number(s.card_paid ?? s.cardPaid ?? 0))
          : Math.max(0, t - cashPart);
      cashSales += cashPart;
      cardSales += cardPart;
    } else if (pt === "Qarz") {
      const paid = Number(s.paid) || 0;
      cashSales += paid;
      creditNewDebt += Math.max(0, t - paid);
    }

    const brEntry = branchStats.get(br) || { count: 0, total: 0 };
    brEntry.count += 1;
    brEntry.total += t;
    branchStats.set(br, brEntry);

    for (const it of s.items || []) {
      const pid = it.product_id ?? it.productId;
      const prod = pid ? productMap.get(pid) : null;
      const name = prod?.name || it.product_name || it.productName || "Tovar";
      const qty = Number(it.qty) || 0;
      const sum = qty * (Number(it.price) || 0);
      const key = pid || name;
      const cur = topProductsMap.get(key) || { name, qty: 0, sum: 0 };
      cur.qty += qty;
      cur.sum += sum;
      topProductsMap.set(key, cur);
    }
  }

  let debtPaidCash = 0;
  let debtPaidCard = 0;
  let debtPaidTransfer = 0;
  for (const d of periodDebts) {
    const amt = Number(d.amount) || 0;
    const pm = d.payment_method ?? d.paymentMethod ?? "Naqd";
    if (pm === "Karta") debtPaidCard += amt;
    else if (pm === "O'tkazma") debtPaidTransfer += amt;
    else debtPaidCash += amt;
  }

  const debtPaidTotal = debtPaidCash + debtPaidCard + debtPaidTransfer;
  const expensesSum = periodExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const returnsSum = periodReturns.reduce(
    (acc, r) => acc + (Number(r.total_refund ?? r.totalRefund) || 0),
    0,
  );
  const cashRefunds = periodReturns
    .filter((r) => (r.payment_method ?? r.paymentMethod) === "Naqd")
    .reduce((acc, r) => acc + (Number(r.total_refund ?? r.totalRefund) || 0), 0);

  const netCash = cashSales + debtPaidCash - cashRefunds - expensesSum;
  const netProfit = grossProfit - expensesSum;
  const avgCheck = periodSales.length > 0 ? Math.round(salesTotal / periodSales.length) : 0;
  const topProducts = [...topProductsMap.values()].sort((a, b) => b.sum - a.sum || b.qty - a.qty);

  return {
    salesCount: periodSales.length,
    salesTotal,
    avgCheck,
    discountTotal,
    cashSales,
    cardSales,
    transferSales,
    creditNewDebt,
    debtPaidCash,
    debtPaidCard,
    debtPaidTransfer,
    debtPaidTotal,
    returnsCount: periodReturns.length,
    returnsSum,
    cashRefunds,
    expensesCount: periodExpenses.length,
    expensesSum,
    netCash,
    grossProfit,
    netProfit,
    branchStats,
    topProducts,
  };
}

export function formatComparisonLine(todayTotal, prevTotal) {
  if (prevTotal <= 0 && todayTotal <= 0) return "";
  if (prevTotal <= 0) return `📊 Kecha bilan: <b>Yangi tushum</b> (kecha sotuv bo'lmagan)`;
  const diffPct = Math.round(((todayTotal - prevTotal) / prevTotal) * 100);
  const arrow = diffPct >= 0 ? "📈" : "📉";
  const sign = diffPct > 0 ? "+" : "";
  return `${arrow} Kecha bilan: <b>${sign}${diffPct}%</b> <i>(kecha: ${formatSomPlain(prevTotal)})</i>`;
}

export function buildChunkedMessages(title, subtitleLines, itemLines, maxLen = 3600) {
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

export function getProductVehicleLabel(p) {
  const attrVeh = Array.isArray(p?.attributes?.vehicles)
    ? p.attributes.vehicles.filter(Boolean).join(", ")
    : "";
  return String(p?.vehicle || attrVeh || "").trim();
}

export function getProductUnitLabel(p) {
  const u = p?.attributes?.unit;
  return typeof u === "string" && u.trim() ? u.trim() : "dona";
}
