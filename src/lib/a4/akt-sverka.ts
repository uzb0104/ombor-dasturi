import { formatSom } from "../constants";
import { tr } from "../i18n";
import type {
  Customer,
  DebtPayment,
  Employee,
  IncomingStock,
  Product,
  Sale,
  SaleReturn,
  Supplier,
} from "../types";
import type { Lang } from "../i18n";
import { escHtml, fmtDateShort, openA4PrintWindow } from "./shared";

export interface AktSverkaRow {
  id: string;
  date: string;
  docTitle: string;
  details: string;
  debit: number;
  credit: number;
  balanceAfter: number;
}

export interface AktSverkaResult {
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  rows: AktSverkaRow[];
}

interface AktEvent {
  id: string;
  date: string;
  docTitle: string;
  details: string;
  debit: number;
  credit: number;
  balanceDelta: number;
}

function inDateRange(
  iso: string,
  dateFrom?: string,
  dateTo?: string,
): "before" | "inside" | "after" {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "inside";
  if (dateFrom) {
    const start = new Date(`${dateFrom}T00:00:00`).getTime();
    if (!Number.isNaN(start) && ts < start) return "before";
  }
  if (dateTo) {
    const end = new Date(`${dateTo}T23:59:59.999`).getTime();
    if (!Number.isNaN(end) && ts > end) return "after";
  }
  return "inside";
}

function applyPeriodBalances(
  rawEvents: AktEvent[],
  dateFrom?: string,
  dateTo?: string,
): AktSverkaResult {
  const sorted = [...rawEvents].sort((a, b) => +new Date(a.date) - +new Date(b.date));
  let openingBalance = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  const periodEvents: AktEvent[] = [];

  for (const ev of sorted) {
    const pos = inDateRange(ev.date, dateFrom, dateTo);
    if (pos === "before") {
      openingBalance += ev.balanceDelta;
    } else if (pos === "inside") {
      periodEvents.push(ev);
    }
  }

  let running = openingBalance;
  const rows: AktSverkaRow[] = periodEvents.map((ev) => {
    running += ev.balanceDelta;
    totalDebit += ev.debit;
    totalCredit += ev.credit;
    return {
      id: ev.id,
      date: ev.date,
      docTitle: ev.docTitle,
      details: ev.details,
      debit: ev.debit,
      credit: ev.credit,
      balanceAfter: running,
    };
  });

  return {
    openingBalance,
    closingBalance: running,
    totalDebit,
    totalCredit,
    rows,
  };
}

export function buildCustomerAktSverka(opts: {
  customer: Customer;
  sales: Sale[];
  debtPayments: DebtPayment[];
  returns?: SaleReturn[];
  dateFrom?: string;
  dateTo?: string;
}): AktSverkaResult {
  const custSales = opts.sales.filter((s) => s.customerId === opts.customer.id);
  const custPayments = opts.debtPayments.filter(
    (p) => p.type === "customer" && p.targetId === opts.customer.id,
  );
  const saleIdSet = new Set(custSales.map((s) => s.id));
  const custReturns = (opts.returns || []).filter((r) => saleIdSet.has(r.saleId));

  const events: AktEvent[] = [];

  for (const s of custSales) {
    const summary = (s.items || [])
      .map((i) => `${i.productName || tr("Tovar", "Товар")} (${i.qty})`)
      .slice(0, 3)
      .join(", ");
    const paidAtOnce = s.paymentType === "Qarz" ? 0 : s.total;
    events.push({
      id: `sale_${s.id}`,
      date: s.date,
      docTitle: `${tr("Yuk xati", "Накладная")} #${s.id.slice(-6).toUpperCase()}`,
      details: `${summary || tr("Sotuv", "Продажа")} · ${s.paymentType}`,
      debit: s.total,
      credit: paidAtOnce,
      balanceDelta: s.total - paidAtOnce,
    });
  }

  for (const p of custPayments) {
    events.push({
      id: `pay_${p.id}`,
      date: p.date,
      docTitle: `${tr("To'lov", "Оплата")} (${p.paymentMethod})`,
      details: p.note || tr("Qarz to'lovi", "Погашение долга"),
      debit: 0,
      credit: p.amount,
      balanceDelta: -p.amount,
    });
  }

  for (const r of custReturns) {
    events.push({
      id: `ret_${r.id}`,
      date: r.date,
      docTitle: `${tr("Vozvrat", "Возврат")} #${r.saleId.slice(-6).toUpperCase()}`,
      details: r.reason || tr("Tovar qaytarildi", "Товар возвращён"),
      debit: 0,
      credit: r.totalRefund,
      balanceDelta: -r.totalRefund,
    });
  }

  const rawNet = events.reduce((sum, e) => sum + e.balanceDelta, 0);
  const actualDebt = custSales.some((s) => s.paymentType === "Qarz")
    ? custSales
        .filter((s) => s.paymentType === "Qarz")
        .reduce((sum, s) => sum + Math.max(0, s.total - (s.paid || 0)), 0)
    : Number(opts.customer.debt) || 0;
  const diff = rawNet - actualDebt;
  if (Math.abs(diff) > 0.5) {
    const firstDate =
      events.length > 0
        ? events.reduce((min, e) => (e.date < min ? e.date : min), events[0].date)
        : new Date().toISOString();
    if (diff > 0) {
      events.push({
        id: "cust_init_paid",
        date: firstDate,
        docTitle: tr("Boshlang'ich to'lov", "Начальный платёж"),
        details: tr("Savdo paytidagi dastlabki to'lov", "Предоплата при покупке"),
        debit: 0,
        credit: diff,
        balanceDelta: -diff,
      });
    } else {
      events.push({
        id: "cust_opening_debt",
        date: firstDate,
        docTitle: tr("Boshlang'ich qoldiq", "Начальный остаток"),
        details: tr("Avvalgi qarz qoldig'i", "Предыдущий остаток долга"),
        debit: Math.abs(diff),
        credit: 0,
        balanceDelta: Math.abs(diff),
      });
    }
  }

  return applyPeriodBalances(events, opts.dateFrom, opts.dateTo);
}

export function buildSupplierAktSverka(opts: {
  supplier: Supplier;
  incoming: IncomingStock[];
  products: Product[];
  debtPayments: DebtPayment[];
  dateFrom?: string;
  dateTo?: string;
}): AktSverkaResult {
  const supIncoming = opts.incoming.filter((i) => i.supplierId === opts.supplier.id);
  const supPayments = opts.debtPayments.filter(
    (p) => p.type === "supplier" && p.targetId === opts.supplier.id,
  );

  const events: AktEvent[] = [];

  for (const inc of supIncoming) {
    const prod = opts.products.find((p) => p.id === inc.productId);
    const amount = Math.round((Number(inc.qty) || 0) * (Number(inc.buyPrice) || 0));
    events.push({
      id: `inc_${inc.id}`,
      date: inc.date,
      docTitle: inc.invoice
        ? `${tr("Kirim", "Приход")} #${inc.invoice}`
        : tr("Kirim (Tovar qabuli)", "Приход (Приёмка товара)"),
      details: `${prod?.name || tr("Tovar", "Товар")} (${inc.qty})`,
      debit: 0,
      credit: amount,
      balanceDelta: amount,
    });
  }

  for (const p of supPayments) {
    events.push({
      id: `sup_pay_${p.id}`,
      date: p.date,
      docTitle: `${tr("To'lov", "Оплата")} (${p.paymentMethod})`,
      details: p.note || tr("Ta'minotchiga qarz to'lovi", "Выплата долга поставщику"),
      debit: p.amount,
      credit: 0,
      balanceDelta: -p.amount,
    });
  }

  const rawNet = events.reduce((sum, e) => sum + e.balanceDelta, 0);
  const actualDebt = Number(opts.supplier.debt) || 0;
  const diff = actualDebt - rawNet;
  if (Math.abs(diff) > 0.5) {
    const firstDate =
      events.length > 0
        ? events.reduce((min, e) => (e.date < min ? e.date : min), events[0].date)
        : new Date().toISOString();
    if (diff > 0) {
      events.push({
        id: "sup_credit_opening",
        date: firstDate,
        docTitle: tr("Qarzga tovar olish", "Покупка товара в долг"),
        details: opts.supplier.deliveredProduct || tr("Ta'minotchi qarzi", "Долг поставщику"),
        debit: 0,
        credit: diff,
        balanceDelta: diff,
      });
    } else {
      events.push({
        id: "sup_adj_paid",
        date: firstDate,
        docTitle: tr("Hisob tuzatish", "Корректировка счёта"),
        details: tr("To'langan summa muvofiqlashtirildi", "Оплаченная сумма согласована"),
        debit: Math.abs(diff),
        credit: 0,
        balanceDelta: -Math.abs(diff),
      });
    }
  }

  return applyPeriodBalances(events, opts.dateFrom, opts.dateTo);
}

export function printA4AktSverka(opts: {
  mode: "customer" | "supplier";
  storeName: string;
  counterpartyName: string;
  counterpartyPhone?: string;
  dateFrom?: string;
  dateTo?: string;
  result: AktSverkaResult;
  lang: Lang;
  sellerName?: string;
  employees?: Employee[];
}): boolean {
  const isRu = opts.lang === "ru";
  const isCust = opts.mode === "customer";
  const debitHeader = isCust
    ? isRu
      ? "Отгружено (Дебет)"
      : "Tovar oldi (Debet)"
    : isRu
      ? "Оплачено (Дебет)"
      : "To'landi (Debet)";
  const creditHeader = isCust
    ? isRu
      ? "Оплачено (Кредит)"
      : "To'ladi (Kredit)"
    : isRu
      ? "Получено товара (Кредит)"
      : "Tovar olindi (Kredit)";

  const rowsHtml = opts.result.rows
    .map(
      (r, idx) => `<tr>
      <td class="tc">${idx + 1}</td>
      <td class="num">${escHtml(fmtDateShort(r.date))}</td>
      <td><strong>${escHtml(r.docTitle)}</strong><div class="muted">${escHtml(r.details)}</div></td>
      <td class="tr num">${r.debit > 0 ? escHtml(formatSom(r.debit)) : "—"}</td>
      <td class="tr num">${r.credit > 0 ? escHtml(formatSom(r.credit)) : "—"}</td>
      <td class="tr num bold">${escHtml(formatSom(r.balanceAfter))}</td>
    </tr>`,
    )
    .join("");

  const periodText =
    opts.dateFrom || opts.dateTo
      ? `${opts.dateFrom || "..."} — ${opts.dateTo || "..."}`
      : isRu
        ? "За весь период"
        : "Barcha davr uchun";

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${isRu ? "Акт сверки" : "Akt Sverka"} — ${escHtml(opts.counterpartyName)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; font-size: 12px; line-height: 1.45; }
    h1 { font-size: 17px; margin: 0 0 4px; text-align: center; text-transform: uppercase; letter-spacing: 0.4px; }
    .sub { text-align: center; color: #475569; font-size: 12px; margin-bottom: 14px; }
    .meta { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; background: #f8fafc; margin-bottom: 14px; display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 7px 8px; font-size: 11px; text-align: left; }
    td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
    .tc { text-align: center; }
    .tr { text-align: right; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .bold { font-weight: 700; }
    .muted { font-size: 10px; color: #64748b; }
    .totrow { background: #f8fafc; font-weight: 700; }
    .signs { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 38px; page-break-inside: avoid; }
    .sign { border-top: 1px solid #334155; padding-top: 6px; font-size: 11px; color: #334155; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <h1>${isRu ? "АКТ СВЕРКИ ВЗАИМОРАСЧЁТОВ" : "O'ZARO HISOB-KITOB AKTI (AKT SVERKA)"}</h1>
  <div class="sub">${isRu ? "Период:" : "Davr:"} <strong>${escHtml(periodText)}</strong></div>
  <div class="meta">
    <div>
      <div>${isRu ? "Организация:" : "Do'kon:"} <strong>${escHtml(opts.storeName)}</strong></div>
      <div>${isCust ? (isRu ? "Клиент:" : "Mijoz:") : isRu ? "Поставщик:" : "Ta'minotchi:"} <strong>${escHtml(opts.counterpartyName)}</strong>${opts.counterpartyPhone ? ` (${escHtml(opts.counterpartyPhone)})` : ""}</div>
    </div>
    <div style="text-align:right">
      <div>${isRu ? "Начальное сальдо:" : "Boshlang'ich qoldiq:"} <strong class="num">${escHtml(formatSom(opts.result.openingBalance))}</strong></div>
      <div>${isRu ? "Конечное сальдо:" : "Oxirgi qoldiq:"} <strong class="num">${escHtml(formatSom(opts.result.closingBalance))}</strong></div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="tc" style="width:36px">№</th>
        <th style="width:86px">${isRu ? "Дата" : "Sana"}</th>
        <th>${isRu ? "Документ / Операция" : "Hujjat / Operatsiya"}</th>
        <th class="tr" style="width:120px">${escHtml(debitHeader)}</th>
        <th class="tr" style="width:120px">${escHtml(creditHeader)}</th>
        <th class="tr" style="width:125px">${isRu ? "Сальдо" : "Qoldiq (Saldo)"}</th>
      </tr>
    </thead>
    <tbody>
      <tr class="totrow">
        <td colspan="5">${isRu ? "Сальдо на начало периода" : "Davr boshidagi qoldiq"}</td>
        <td class="tr num">${escHtml(formatSom(opts.result.openingBalance))}</td>
      </tr>
      ${
        rowsHtml ||
        `<tr><td colspan="6" class="tc muted">${isRu ? "Нет операций за период" : "Tanlangan davrda operatsiyalar yo'q"}</td></tr>`
      }
      <tr class="totrow">
        <td colspan="3">${isRu ? "Итого за период" : "Davr bo'yicha jami"}</td>
        <td class="tr num">${escHtml(formatSom(opts.result.totalDebit))}</td>
        <td class="tr num">${escHtml(formatSom(opts.result.totalCredit))}</td>
        <td class="tr num">${escHtml(formatSom(opts.result.closingBalance))}</td>
      </tr>
    </tbody>
  </table>
  <div class="signs">
    <div class="sign"><span>${escHtml(opts.storeName)}</span><span>________________</span></div>
    <div class="sign"><span>${escHtml(opts.counterpartyName)}</span><span>________________</span></div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.focus(); window.print(); }, 250); };</script>
</body>
</html>`;

  return openA4PrintWindow(html);
}
