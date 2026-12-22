import { getStoreById } from "../tenant.js";
import { normalizeBranchStock } from "../branchStock.js";
import {
  escapeTgHtml,
  formatDisplayDate,
  formatSomPlain,
  getTashkentDateTime,
  getTashkentOffsetDateStr,
  toTashkentDateStr,
} from "./constants.js";
import {
  DIVIDER,
  fetchStoreReportData,
  formatComparisonLine,
  summarizePeriod,
} from "./reportData.js";

export {
  buildControlSummaryMessage,
  buildDebtorsMessages,
  buildLowStockMessages,
  buildProductSearchMessages,
} from "./reportQueries.js";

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
