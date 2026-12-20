import { fetchAllSupabaseRows, isSupabaseConfigured, supabaseClient, readLocalDb } from "../db.js";
import {
  belongsToStore,
  getStoreById,
  getLocalStoreConstants,
  DEFAULT_STORE_BRANCHES,
} from "../tenant.js";
import { normalizeBranchStock } from "../branchStock.js";
import {
  escapeTgHtml,
  formatDisplayDate,
  formatSomPlain,
  getTashkentDateTime,
  getTashkentOffsetDateStr,
  toTashkentDateStr,
} from "./config.js";

const DIVIDER = "━━━━━━━━━━━━━━";

async function fetchStoreReportData(storeId) {
  let sales = [];
  let expenses = [];
  let returns = [];
  let debtPayments = [];
  let products = [];
  let customers = [];
  let branches = [...DEFAULT_STORE_BRANCHES];

  if (isSupabaseConfigured) {
    const [sRes, eRes, rRes, dRes, pRes, cRes, bRes] = await Promise.all([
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

    // Oxirgi 14 kunlik sotuvlar uchun sale_items larni biriktiramiz (TOP tovarlar hisoboti uchun)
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
      sales = sales.map((s) => ({
        ...s,
        items: s.items || itemsBySale.get(s.id) || [],
      }));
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
  }

  return { sales, expenses, returns, debtPayments, products, customers, branches };
}

function summarizePeriod({ sales, expenses, returns, debtPayments, products }, datePredicate) {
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
    const pt = s.payment_type ?? s.paymentType;
    const br = s.branch || "Asosiy ombor";

    salesTotal += t;
    grossProfit += prof;
    discountTotal += disc;

    if (pt === "Naqd") cashSales += t;
    else if (pt === "Karta") cardSales += t;
    else if (pt === "O'tkazma") transferSales += t;
    else if (pt === "Qarz") {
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

function formatComparisonLine(todayTotal, prevTotal) {
  if (prevTotal <= 0 && todayTotal <= 0) return "";
  if (prevTotal <= 0) return `📊 Kecha bilan: <b>Yangi tushum</b> (kecha sotuv bo'lmagan)`;
  const diffPct = Math.round(((todayTotal - prevTotal) / prevTotal) * 100);
  const arrow = diffPct >= 0 ? "📈" : "📉";
  const sign = diffPct > 0 ? "+" : "";
  return `${arrow} Kecha bilan: <b>${sign}${diffPct}%</b> <i>(kecha: ${formatSomPlain(prevTotal)})</i>`;
}

export async function buildDailyReportMessage(storeId, targetDateStr) {
  const dateStr = targetDateStr || getTashkentDateTime().dateStr;
  const targetMs = Date.parse(`${dateStr}T12:00:00Z`);
  const prevDateStr = Number.isNaN(targetMs)
    ? getTashkentOffsetDateStr(-1)
    : new Date(targetMs - 86400000).toISOString().slice(0, 10);

  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const data = await fetchStoreReportData(storeId);

  const cur = summarizePeriod(data, (d) => d === dateStr);
  const prev = summarizePeriod(data, (d) => d === prevDateStr);

  const totalCustomerDebt = data.customers.reduce(
    (acc, c) => acc + Math.max(0, Number(c.debt) || 0),
    0,
  );
  const lowStockCount = data.products.filter(
    (p) =>
      Number(p.quantity || 0) > 0 && Number(p.quantity || 0) <= Number(p.min_qty ?? p.minQty ?? 0),
  ).length;
  const outStockCount = data.products.filter((p) => Number(p.quantity || 0) <= 0).length;

  const lines = [
    `📊 <b>${escapeTgHtml(storeName)} — Kunlik hisobot</b>`,
    `📅 Sana: <b>${formatDisplayDate(dateStr)}</b>`,
    DIVIDER,
    `🛒 <b>Savdo:</b> ${cur.salesCount} ta chek · <b>${formatSomPlain(cur.salesTotal)}</b>`,
  ];

  const cmpLine = formatComparisonLine(cur.salesTotal, prev.salesTotal);
  if (cmpLine) lines.push(cmpLine);
  if (cur.salesCount > 0) {
    lines.push(`🧾 O'rtacha chek: <b>${formatSomPlain(cur.avgCheck)}</b>`);
  }
  if (cur.discountTotal > 0) {
    lines.push(`🏷 Berilgan chegirmalar: <b>${formatSomPlain(cur.discountTotal)}</b>`);
  }

  lines.push(
    ``,
    `💰 <b>Kassa va To'lovlar:</b>`,
    `• 💵 Naqd savdo: <b>${formatSomPlain(cur.cashSales)}</b>`,
    `• 💳 Karta: <b>${formatSomPlain(cur.cardSales)}</b> · 🏦 O'tkazma: <b>${formatSomPlain(cur.transferSales)}</b>`,
    `• 📝 Qarzga berildi: <b>${formatSomPlain(cur.creditNewDebt)}</b>`,
    `• ✅ Qarzdan tushdi: <b>${formatSomPlain(cur.debtPaidTotal)}</b>`,
    `• ↩️ Vozvrat: ${cur.returnsCount} ta (${formatSomPlain(cur.returnsSum)})`,
    `• 💸 Xarajat: ${cur.expensesCount} ta (-${formatSomPlain(cur.expensesSum)})`,
    `💼 <b>Kassadagi naqd qoldiq: ${formatSomPlain(cur.netCash)}</b>`,
  );

  if (cur.branchStats.size > 1 || (cur.branchStats.size === 1 && data.branches.length > 1)) {
    lines.push(``, `🏢 <b>Filiallar kesimida:</b>`);
    for (const [br, st] of cur.branchStats.entries()) {
      lines.push(`• ${escapeTgHtml(br)}: ${st.count} ta · <b>${formatSomPlain(st.total)}</b>`);
    }
  }

  if (cur.topProducts.length > 0) {
    lines.push(``, `🔥 <b>Bugungi TOP tovarlar:</b>`);
    cur.topProducts.slice(0, 3).forEach((tp, idx) => {
      lines.push(
        `${idx + 1}. ${escapeTgHtml(tp.name)} — <b>${tp.qty} dona</b> (${formatSomPlain(tp.sum)})`,
      );
    });
  }

  lines.push(
    DIVIDER,
    `📈 Yalpi foyda: <b>${formatSomPlain(cur.grossProfit)}</b>`,
    `💎 <b>Sof foyda: ${formatSomPlain(cur.netProfit)}</b>`,
    `💳 Jami mijoz qarzlari: <b>${formatSomPlain(totalCustomerDebt)}</b>`,
    `📦 Ombor: 🔴 ${outStockCount} ta tugagan · 🟡 ${lowStockCount} ta kam qolgan`,
  );

  return lines.join("\n");
}

export async function buildPeriodReportMessage(storeId, days = 7) {
  const todayStr = getTashkentDateTime().dateStr;
  const fromStr = getTashkentOffsetDateStr(-(days - 1));
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const data = await fetchStoreReportData(storeId);

  const cur = summarizePeriod(data, (d) => d >= fromStr && d <= todayStr);

  const lines = [
    `📅 <b>${escapeTgHtml(storeName)} — Oxirgi ${days} kunlik hisobot</b>`,
    `🗓 Davr: <b>${formatDisplayDate(fromStr)} — ${formatDisplayDate(todayStr)}</b>`,
    DIVIDER,
    `🛒 Jami savdo: <b>${cur.salesCount} ta</b> · <b>${formatSomPlain(cur.salesTotal)}</b>`,
    `🧾 O'rtacha chek: <b>${formatSomPlain(cur.avgCheck)}</b>`,
    `💵 Naqd: <b>${formatSomPlain(cur.cashSales)}</b> · 💳 Karta: <b>${formatSomPlain(cur.cardSales)}</b>`,
    `🏦 O'tkazma: <b>${formatSomPlain(cur.transferSales)}</b> · 📝 Qarz: <b>${formatSomPlain(cur.creditNewDebt)}</b>`,
    `✅ Qarzdan tushgan: <b>${formatSomPlain(cur.debtPaidTotal)}</b>`,
    `↩️ Vozvrat: ${cur.returnsCount} ta (${formatSomPlain(cur.returnsSum)})`,
    `💸 Xarajatlar: <b>-${formatSomPlain(cur.expensesSum)}</b>`,
    DIVIDER,
    `📈 Yalpi foyda: <b>${formatSomPlain(cur.grossProfit)}</b>`,
    `💎 <b>Sof foyda: ${formatSomPlain(cur.netProfit)}</b>`,
  ];

  if (cur.branchStats.size > 0) {
    lines.push(``, `🏢 <b>Filiallar bo'yicha:</b>`);
    for (const [br, st] of cur.branchStats.entries()) {
      lines.push(`• ${escapeTgHtml(br)}: ${st.count} ta · <b>${formatSomPlain(st.total)}</b>`);
    }
  }

  if (cur.topProducts.length > 0) {
    lines.push(``, `🏆 <b>Haftaning TOP-5 tovarlari:</b>`);
    cur.topProducts.slice(0, 5).forEach((tp, idx) => {
      lines.push(
        `${idx + 1}. ${escapeTgHtml(tp.name)} — <b>${tp.qty} dona</b> (${formatSomPlain(tp.sum)})`,
      );
    });
  }

  return lines.join("\n");
}

export async function buildCashboxMessage(storeId) {
  const { dateStr } = getTashkentDateTime();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const data = await fetchStoreReportData(storeId);
  const cur = summarizePeriod(data, (d) => d === dateStr);

  return [
    `💰 <b>${escapeTgHtml(storeName)} — Bugungi kassa va foyda</b>`,
    `📅 Sana: <b>${formatDisplayDate(dateStr)}</b>`,
    DIVIDER,
    `🧾 Cheklar soni: <b>${cur.salesCount} ta</b>`,
    `💵 Naqd savdo + qarz to'lovi: <b>${formatSomPlain(cur.cashSales + cur.debtPaidCash)}</b>`,
    `💳 Karta tushumi: <b>${formatSomPlain(cur.cardSales + cur.debtPaidCard)}</b>`,
    `🏦 O'tkazma tushumi: <b>${formatSomPlain(cur.transferSales + cur.debtPaidTransfer)}</b>`,
    `↩️ Naqd vozvratlar: <b>-${formatSomPlain(cur.cashRefunds)}</b>`,
    `💸 Xarajatlar: <b>-${formatSomPlain(cur.expensesSum)}</b>`,
    DIVIDER,
    `💼 <b>Kassadagi taxminiy naqd qoldiq: ${formatSomPlain(cur.netCash)}</b>`,
    `📈 Bugungi yalpi foyda: <b>${formatSomPlain(cur.grossProfit)}</b>`,
    `💎 <b>Xarajatlardan keyingi sof foyda: ${formatSomPlain(cur.netProfit)}</b>`,
  ].join("\n");
}

export async function buildReturnsSummaryMessage(storeId) {
  const { dateStr } = getTashkentDateTime();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { returns } = await fetchStoreReportData(storeId);
  const dayReturns = returns.filter((r) => toTashkentDateStr(r.date) === dateStr);
  const totalRefund = dayReturns.reduce(
    (acc, r) => acc + (Number(r.total_refund ?? r.totalRefund) || 0),
    0,
  );

  if (dayReturns.length === 0) {
    return `↩️ <b>${escapeTgHtml(storeName)}</b>\n✅ Bugun (${formatDisplayDate(dateStr)}) vozvrat (tovar qaytarish) bo'lmagan.`;
  }

  const lines = dayReturns.slice(0, 10).map((r, i) => {
    const items = Array.isArray(r.items) ? r.items : [];
    const first = items[0]?.productName || "Tovar";
    const amt = formatSomPlain(r.total_refund ?? r.totalRefund);
    return `${i + 1}. <b>${escapeTgHtml(first)}</b> (${escapeTgHtml(r.branch || "Asosiy ombor")}) — ${amt}`;
  });

  return [
    `↩️ <b>${escapeTgHtml(storeName)} — Bugungi vozvratlar (${dayReturns.length} ta)</b>`,
    `Jami qaytarilgan: <b>${formatSomPlain(totalRefund)}</b>`,
    DIVIDER,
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
    DIVIDER,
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

  const outCount = low.filter((p) => Number(p.quantity || 0) <= 0).length;
  const warnCount = low.length - outCount;

  const lines = low.map((p, idx) => {
    const veh = getProductVehicleLabel(p);
    const sku = p.sku ? String(p.sku).trim() : "";
    const meta = [veh ? `🚗 ${escapeTgHtml(veh)}` : "", sku ? `Kod: ${escapeTgHtml(sku)}` : ""]
      .filter(Boolean)
      .join(" · ");
    const qty = Number(p.quantity || 0);
    const minQty = Number(p.min_qty ?? p.minQty ?? 0);
    const icon = qty <= 0 ? "🔴" : "🟡";
    return `${idx + 1}. ${icon} <b>${escapeTgHtml(p.name)}</b>${meta ? ` <i>(${meta})</i>` : ""} — <b>${qty} dona</b>${minQty > 0 ? ` <i>[min: ${minQty}]</i>` : ""}`;
  });

  return buildChunkedMessages(
    `📦 <b>${escapeTgHtml(storeName)} — Kam qolgan / tugagan tovarlar (${low.length} ta)</b>`,
    [`🔴 Tugagan: <b>${outCount} ta</b> · 🟡 Kam qolgan: <b>${warnCount} ta</b>`],
    lines,
  );
}

export async function buildDebtorsMessages(storeId) {
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { customers } = await fetchStoreReportData(storeId);
  const sorted = customers
    .filter((c) => Number(c.debt || 0) > 0)
    .sort((a, b) => Number(b.debt || 0) - Number(a.debt || 0));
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

export async function buildProductSearchMessages(storeId, rawQuery) {
  const query = String(rawQuery || "").trim();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  if (query.length < 2) {
    return [
      `🔍 <b>${escapeTgHtml(storeName)}</b>\nKamida 2 ta harf/raqam kiriting (masalan: <code>Cobalt</code> yoki <code>5W-30</code>).`,
    ];
  }

  const q = query.toLowerCase();
  const { products, branches } = await fetchStoreReportData(storeId);
  const matches = products
    .filter((p) => {
      const veh = getProductVehicleLabel(p);
      return [p.name, p.sku, p.barcode, p.category, veh].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(q),
      );
    })
    .sort((a, b) => Number(b.quantity || 0) - Number(a.quantity || 0));

  if (matches.length === 0) {
    return [
      `🔍 <b>${escapeTgHtml(storeName)}</b>\n"<i>${escapeTgHtml(query)}</i>" bo'yicha tovar topilmadi.`,
    ];
  }

  const lines = matches.slice(0, 10).map((p, idx) => {
    const qty = Number(p.quantity || 0);
    const sellPrice = Number(p.sell_price ?? p.sellPrice ?? 0);
    const veh = getProductVehicleLabel(p);
    const sku = p.sku ? String(p.sku).trim() : "";
    const meta = [veh ? `🚗 ${escapeTgHtml(veh)}` : "", sku ? `Kod: ${escapeTgHtml(sku)}` : ""]
      .filter(Boolean)
      .join(" · ");
    const bs = normalizeBranchStock(p, branches);
    const branchParts = Object.entries(bs)
      .filter(([, count]) => count > 0)
      .map(([br, count]) => `${escapeTgHtml(br)}: ${count}`);
    const stockIcon = qty <= 0 ? "🔴" : qty <= Number(p.min_qty ?? p.minQty ?? 0) ? "🟡" : "🟢";
    const branchLine = branchParts.length > 0 ? `\n   🏢 ${branchParts.join(" · ")}` : "";
    return `${idx + 1}. ${stockIcon} <b>${escapeTgHtml(p.name)}</b>${meta ? ` <i>(${meta})</i>` : ""}\n   💰 Sotuv: <b>${formatSomPlain(sellPrice)}</b> · 📦 Jami: <b>${qty} dona</b>${branchLine}`;
  });

  if (matches.length > 10) {
    lines.push(`\n<i>...yana ${matches.length - 10} ta tovar topildi. Aniqroq so'z yozing.</i>`);
  }

  return buildChunkedMessages(
    `🔍 <b>${escapeTgHtml(storeName)} — Qidiruv: "${escapeTgHtml(query)}" (${matches.length} ta)</b>`,
    [],
    lines,
  );
}

export async function buildControlSummaryMessage(storeId) {
  const { dateStr } = getTashkentDateTime();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";

  let shifts = [];
  let audits = [];

  if (isSupabaseConfigured) {
    const [shRes, auRes] = await Promise.all([
      supabaseClient
        .from("cash_shifts")
        .select("*")
        .eq("store_id", storeId)
        .order("opened_at", { ascending: false })
        .limit(15),
      supabaseClient
        .from("audit_logs")
        .select("*")
        .eq("store_id", storeId)
        .order("ts", { ascending: false })
        .limit(15),
    ]);
    shifts = shRes.data || [];
    audits = auRes.data || [];
  } else {
    const db = readLocalDb();
    shifts = (db.cash_shifts || []).filter((x) => belongsToStore(x, storeId));
    audits = (db.audit_logs || []).filter((x) => belongsToStore(x, storeId));
  }

  const openShifts = shifts.filter((s) => s.status === "Ochiq");
  const diffShifts = shifts
    .filter((s) => s.status === "Yopiq")
    .map((s) => {
      const exp = Number(s.expected_cash ?? s.expectedCash ?? 0);
      const act = Number(s.actual_cash ?? s.actualCash ?? exp);
      return { ...s, diff: act - exp };
    })
    .filter((s) => s.diff !== 0)
    .slice(0, 5);

  const deleteAudits = audits
    .filter((a) => a.action === "delete" || toTashkentDateStr(a.ts) === dateStr)
    .slice(0, 5);

  const lines = [
    `🛡 <b>${escapeTgHtml(storeName)} — Nazorat va Smenalar</b>`,
    `📅 Sana: <b>${formatDisplayDate(dateStr)}</b>`,
    DIVIDER,
  ];

  if (openShifts.length === 0) {
    lines.push(`⚪ Hozir ochiq kassa smenasi yo'q.`);
  } else {
    lines.push(`🟢 <b>Ochiq smenalar (${openShifts.length} ta):</b>`);
    for (const s of openShifts) {
      const br = s.branch || "Asosiy ombor";
      const opener = s.opened_by_name ?? s.openedByName ?? "Kassir";
      const openCash = Number(s.opening_cash ?? s.openingCash ?? 0);
      lines.push(
        `• <b>${escapeTgHtml(br)}</b> — ${escapeTgHtml(opener)} (Boshlang'ich: ${formatSomPlain(openCash)})`,
      );
    }
  }

  lines.push(``);
  if (diffShifts.length === 0) {
    lines.push(`✅ Oxirgi yopilgan smenalarda kamomad/tafovut yo'q.`);
  } else {
    lines.push(`🚨 <b>Smena tafovutlari (kamomad/ortiqcha):</b>`);
    for (const s of diffShifts) {
      const br = s.branch || "Asosiy ombor";
      const icon = s.diff < 0 ? "🔴" : "🟡";
      const sign = s.diff > 0 ? "+" : "";
      const note = s.note ? ` — <i>${escapeTgHtml(s.note)}</i>` : "";
      lines.push(
        `${icon} <b>${escapeTgHtml(br)}</b>: <b>${sign}${formatSomPlain(s.diff)}</b>${note}`,
      );
    }
  }

  if (deleteAudits.length > 0) {
    lines.push(``, `📋 <b>So'nggi audit / o'chirishlar:</b>`);
    for (const a of deleteAudits) {
      const actor = a.user_name ?? a.userName ?? "Xodim";
      const summary = a.summary || `${a.action} ${a.entity}`;
      const icon = a.action === "delete" ? "🗑" : "•";
      lines.push(`${icon} <b>${escapeTgHtml(actor)}</b>: ${escapeTgHtml(summary)}`);
    }
  }

  return lines.join("\n");
}
