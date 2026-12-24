import { DEFAULT_RECEIPT_TEMPLATE, formatSom, getProductUnit } from "./constants";
import type {
  Customer,
  DebtPayment,
  Employee,
  IncomingStock,
  Product,
  ReceiptTemplate,
  Sale,
  SaleReturn,
  Supplier,
} from "./types";
import { getPaymentLabel } from "@/components/sales/thermal-receipt";
import type { Lang } from "./i18n";

function esc(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtDateTime(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === "ru" ? "ru-RU" : "uz-UZ");
}

function fmtDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export interface A4NakladnoyOptions {
  storeName: string;
  branchName?: string;
  customer?: Customer | null;
  sellerName?: string;
  lang: Lang;
  products: Product[];
  template?: Partial<ReceiptTemplate>;
  receivedCash?: number;
}

export function printA4Nakladnoy(sale: Sale, opts: A4NakladnoyOptions): boolean {
  const win = window.open("", "_blank", "width=920,height=780");
  if (!win) return false;

  const tpl: ReceiptTemplate = { ...DEFAULT_RECEIPT_TEMPLATE, ...opts.template };
  const isRu = opts.lang === "ru";
  const displayTitle = tpl.headerTitle.trim() || opts.storeName || "AvtoStock";
  const subtotal = sale.items.reduce((sum, item) => sum + item.qty * item.price, 0);
  const discount = sale.discount || 0;
  const isDebt = sale.paymentType === "Qarz";
  const paidAmount = isDebt ? (sale.paid ?? 0) : sale.total;
  const remainingDebt = isDebt ? Math.max(0, sale.total - paidAmount) : 0;

  const itemRows = sale.items
    .map((item, idx) => {
      const prod = opts.products.find((p) => p.id === item.productId);
      const name = prod?.name || item.productName || (isRu ? "Товар" : "Mahsulot");
      const unit = getProductUnit(prod);
      const lineTotal = item.qty * item.price;
      return `<tr>
        <td class="tc">${idx + 1}</td>
        <td><strong>${esc(name)}</strong>${prod?.sku ? `<div class="muted">Art: ${esc(prod.sku)}</div>` : ""}</td>
        <td class="tc">${esc(unit)}</td>
        <td class="tr num">${item.qty}</td>
        <td class="tr num">${esc(formatSom(item.price))}</td>
        <td class="tr num bold">${esc(formatSom(lineTotal))}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${isRu ? "Накладная" : "Yuk xati"} #${esc(sale.id.slice(-8).toUpperCase())}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; font-size: 12px; line-height: 1.45; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 14px; gap: 16px; }
    .brand { font-size: 20px; font-weight: 800; margin: 0 0 2px; }
    .sub { font-size: 11px; color: #475569; margin: 2px 0; }
    .docbox { text-align: right; }
    .docbox h2 { margin: 0; font-size: 16px; letter-spacing: 0.4px; }
    .docbox .meta { font-size: 11px; color: #334155; margin-top: 4px; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
    .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; background: #f8fafc; }
    .box .lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th { background: #f1f5f9; color: #0f172a; font-size: 11px; text-transform: uppercase; letter-spacing: 0.3px; border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left; }
    td { border: 1px solid #cbd5e1; padding: 7px 8px; vertical-align: top; }
    .tc { text-align: center; }
    .tr { text-align: right; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .bold { font-weight: 700; }
    .muted { font-size: 10px; color: #64748b; }
    .summary { margin-top: 14px; margin-left: auto; width: 320px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; background: #f8fafc; }
    .srow { display: flex; justify-content: space-between; margin: 4px 0; font-size: 12px; }
    .srow.grand { border-top: 1px solid #94a3b8; padding-top: 6px; margin-top: 6px; font-size: 15px; font-weight: 800; }
    .srow.debt { color: #dc2626; font-weight: 700; }
    .signs { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 38px; page-break-inside: avoid; }
    .sign { border-top: 1px solid #334155; padding-top: 6px; font-size: 11px; color: #334155; display: flex; justify-content: space-between; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">${esc(displayTitle)}</div>
      ${tpl.headerSubtitle.trim() ? `<div class="sub">${esc(tpl.headerSubtitle)}</div>` : ""}
      ${tpl.address.trim() ? `<div class="sub">${esc(tpl.address)}</div>` : ""}
      ${tpl.phone.trim() ? `<div class="sub">${isRu ? "Тел:" : "Tel:"} ${esc(tpl.phone)}</div>` : ""}
    </div>
    <div class="docbox">
      <h2>${isRu ? "ТОВАРНАЯ НАКЛАДНАЯ" : "YUK XATI (NAKLADNOY)"} #${esc(sale.id.slice(-8).toUpperCase())}</h2>
      <div class="meta">${isRu ? "Дата:" : "Sana:"} <strong>${esc(fmtDateTime(sale.date, opts.lang))}</strong></div>
      <div class="meta">${isRu ? "Оплата:" : "To'lov:"} <strong>${esc(getPaymentLabel(sale.paymentType, opts.lang))}</strong></div>
      ${
        sale.paymentType === "Aralash"
          ? `<div class="meta">Naqd: <strong>${esc(formatSom(sale.cashPaid ?? 0))}</strong> · Karta: <strong>${esc(formatSom(sale.cardPaid ?? Math.max(0, sale.total - (sale.cashPaid ?? 0))))}</strong></div>`
          : ""
      }
      ${opts.branchName || sale.branch ? `<div class="meta">${isRu ? "Филиал:" : "Filial:"} <strong>${esc(opts.branchName || sale.branch || "")}</strong></div>` : ""}
    </div>
  </div>

  <div class="parties">
    <div class="box">
      <div class="lbl">${isRu ? "Поставщик / Продавец" : "Topshiruvchi (Do'kon)"}</div>
      <div><strong>${esc(displayTitle)}</strong></div>
      ${opts.sellerName ? `<div class="muted">${isRu ? "Продавец:" : "Sotuvchi:"} ${esc(opts.sellerName)}</div>` : ""}
      ${tpl.phone.trim() ? `<div class="muted">${esc(tpl.phone)}</div>` : ""}
    </div>
    <div class="box">
      <div class="lbl">${isRu ? "Получатель / Клиент" : "Qabul qiluvchi (Mijoz)"}</div>
      <div><strong>${esc(opts.customer?.name || (isRu ? "Общий клиент" : "Umumiy mijoz"))}</strong></div>
      ${opts.customer?.phone ? `<div class="muted">${isRu ? "Тел:" : "Tel:"} ${esc(opts.customer.phone)}</div>` : ""}
      ${opts.customer?.address ? `<div class="muted">${esc(opts.customer.address)}</div>` : ""}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="tc" style="width:36px">№</th>
        <th>${isRu ? "Наименование товара" : "Tovar nomi"}</th>
        <th class="tc" style="width:74px">${isRu ? "Ед." : "Birlik"}</th>
        <th class="tr" style="width:80px">${isRu ? "Кол-во" : "Miqdor"}</th>
        <th class="tr" style="width:120px">${isRu ? "Цена" : "Narxi"}</th>
        <th class="tr" style="width:130px">${isRu ? "Сумма" : "Summa"}</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>

  <div class="summary">
    ${discount > 0 ? `<div class="srow"><span>${isRu ? "Подытог:" : "Oraliq jami:"}</span><span class="num">${esc(formatSom(subtotal))}</span></div>` : ""}
    ${discount > 0 ? `<div class="srow"><span>${isRu ? "Скидка:" : "Chegirma:"}</span><span class="num">-${esc(formatSom(discount))}</span></div>` : ""}
    <div class="srow grand">
      <span>${isRu ? "ИТОГО:" : "JAMI SUMMA:"}</span>
      <span class="num">${esc(formatSom(sale.total))}</span>
    </div>
    <div class="srow">
      <span>${isRu ? "Оплачено:" : "To'langan:"}</span>
      <span class="num">${esc(formatSom(paidAmount))}</span>
    </div>
    ${
      isDebt
        ? `<div class="srow debt"><span>${isRu ? "Остаток долга:" : "Qolgan qarz:"}</span><span class="num">${esc(formatSom(remainingDebt))}</span></div>`
        : ""
    }
  </div>

  <div class="signs">
    <div class="sign"><span>${isRu ? "Отпустил (Подпись)" : "Topshirdi (imzo / M.O'.)"}</span><span>________________</span></div>
    <div class="sign"><span>${isRu ? "Принял (Подпись)" : "Qabul qildi (imzo)"}</span><span>________________</span></div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.focus(); window.print(); }, 250); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

export interface AktSverkaRow {
  id: string;
  date: string;
  docTitle: string;
  details: string;
  debit: number; // Mijozda: berilgan tovar (+qarz); Ta'minotchida: to'langan pul (-qarz)
  credit: number; // Mijozda: to'langan pul (-qarz); Ta'minotchida: olingan tovar (+qarz)
  balanceAfter: number;
}

export interface AktSverkaResult {
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  rows: AktSverkaRow[];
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
  rawEvents: Array<{
    id: string;
    date: string;
    docTitle: string;
    details: string;
    debit: number;
    credit: number;
    balanceDelta: number;
  }>,
  dateFrom?: string,
  dateTo?: string,
): AktSverkaResult {
  const sorted = [...rawEvents].sort((a, b) => +new Date(a.date) - +new Date(b.date));
  let openingBalance = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  const periodEvents: typeof sorted = [];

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

  const events: Array<{
    id: string;
    date: string;
    docTitle: string;
    details: string;
    debit: number;
    credit: number;
    balanceDelta: number;
  }> = [];

  for (const s of custSales) {
    const summary = (s.items || [])
      .map((i) => `${i.productName || "Tovar"} (${i.qty})`)
      .slice(0, 3)
      .join(", ");
    const paidAtOnce = s.paymentType === "Qarz" ? 0 : s.total;
    events.push({
      id: `sale_${s.id}`,
      date: s.date,
      docTitle: `Yuk xati #${s.id.slice(-6).toUpperCase()}`,
      details: `${summary || "Sotuv"} · ${s.paymentType}`,
      debit: s.total,
      credit: paidAtOnce,
      balanceDelta: s.total - paidAtOnce,
    });
  }

  for (const p of custPayments) {
    events.push({
      id: `pay_${p.id}`,
      date: p.date,
      docTitle: `To'lov (${p.paymentMethod})`,
      details: p.note || "Qarz to'lovi",
      debit: 0,
      credit: p.amount,
      balanceDelta: -p.amount,
    });
  }

  for (const r of custReturns) {
    events.push({
      id: `ret_${r.id}`,
      date: r.date,
      docTitle: `Vozvrat #${r.saleId.slice(-6).toUpperCase()}`,
      details: r.reason || "Tovar qaytarildi",
      debit: 0,
      credit: r.totalRefund,
      balanceDelta: -r.totalRefund,
    });
  }

  // Reconcile initial downpayments on Qarz sales (or opening customer debt adjustments)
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
        docTitle: "Boshlang'ich to'lov",
        details: "Savdo paytidagi dastlabki to'lov",
        debit: 0,
        credit: diff,
        balanceDelta: -diff,
      });
    } else {
      events.push({
        id: "cust_opening_debt",
        date: firstDate,
        docTitle: "Boshlang'ich qoldiq",
        details: "Avvalgi qarz qoldig'i",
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

  const events: Array<{
    id: string;
    date: string;
    docTitle: string;
    details: string;
    debit: number;
    credit: number;
    balanceDelta: number;
  }> = [];

  for (const inc of supIncoming) {
    const prod = opts.products.find((p) => p.id === inc.productId);
    const amount = Math.round((Number(inc.qty) || 0) * (Number(inc.buyPrice) || 0));
    events.push({
      id: `inc_${inc.id}`,
      date: inc.date,
      docTitle: inc.invoice ? `Kirim #${inc.invoice}` : "Kirim (Tovar qabuli)",
      details: `${prod?.name || "Tovar"} (${inc.qty})`,
      debit: 0,
      credit: amount,
      balanceDelta: amount,
    });
  }

  for (const p of supPayments) {
    events.push({
      id: `sup_pay_${p.id}`,
      date: p.date,
      docTitle: `To'lov (${p.paymentMethod})`,
      details: p.note || "Ta'minotchiga qarz to'lovi",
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
        docTitle: "Qarzga tovar olish",
        details: opts.supplier.deliveredProduct || "Ta'minotchi qarzi",
        debit: 0,
        credit: diff,
        balanceDelta: diff,
      });
    } else {
      events.push({
        id: "sup_adj_paid",
        date: firstDate,
        docTitle: "Hisob tuzatish",
        details: "To'langan summa muvofiqlashtirildi",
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
  const win = window.open("", "_blank", "width=920,height=780");
  if (!win) return false;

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
      <td class="num">${esc(fmtDateShort(r.date))}</td>
      <td><strong>${esc(r.docTitle)}</strong><div class="muted">${esc(r.details)}</div></td>
      <td class="tr num">${r.debit > 0 ? esc(formatSom(r.debit)) : "—"}</td>
      <td class="tr num">${r.credit > 0 ? esc(formatSom(r.credit)) : "—"}</td>
      <td class="tr num bold">${esc(formatSom(r.balanceAfter))}</td>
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
  <title>${isRu ? "Акт сверки" : "Akt Sverka"} — ${esc(opts.counterpartyName)}</title>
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
  <div class="sub">${isRu ? "Период:" : "Davr:"} <strong>${esc(periodText)}</strong></div>
  <div class="meta">
    <div>
      <div>${isRu ? "Организация:" : "Do'kon:"} <strong>${esc(opts.storeName)}</strong></div>
      <div>${isCust ? (isRu ? "Клиент:" : "Mijoz:") : isRu ? "Поставщик:" : "Ta'minotchi:"} <strong>${esc(opts.counterpartyName)}</strong>${opts.counterpartyPhone ? ` (${esc(opts.counterpartyPhone)})` : ""}</div>
    </div>
    <div style="text-align:right">
      <div>${isRu ? "Начальное сальдо:" : "Boshlang'ich qoldiq:"} <strong class="num">${esc(formatSom(opts.result.openingBalance))}</strong></div>
      <div>${isRu ? "Конечное сальдо:" : "Oxirgi qoldiq:"} <strong class="num">${esc(formatSom(opts.result.closingBalance))}</strong></div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="tc" style="width:36px">№</th>
        <th style="width:86px">${isRu ? "Дата" : "Sana"}</th>
        <th>${isRu ? "Документ / Операция" : "Hujjat / Operatsiya"}</th>
        <th class="tr" style="width:120px">${esc(debitHeader)}</th>
        <th class="tr" style="width:120px">${esc(creditHeader)}</th>
        <th class="tr" style="width:125px">${isRu ? "Сальдо" : "Qoldiq (Saldo)"}</th>
      </tr>
    </thead>
    <tbody>
      <tr class="totrow">
        <td colspan="5">${isRu ? "Сальдо на начало периода" : "Davr boshidagi qoldiq"}</td>
        <td class="tr num">${esc(formatSom(opts.result.openingBalance))}</td>
      </tr>
      ${
        rowsHtml ||
        `<tr><td colspan="6" class="tc muted">${isRu ? "Нет операций за период" : "Tanlangan davrda operatsiyalar yo'q"}</td></tr>`
      }
      <tr class="totrow">
        <td colspan="3">${isRu ? "Итого за период" : "Davr bo'yicha jami"}</td>
        <td class="tr num">${esc(formatSom(opts.result.totalDebit))}</td>
        <td class="tr num">${esc(formatSom(opts.result.totalCredit))}</td>
        <td class="tr num">${esc(formatSom(opts.result.closingBalance))}</td>
      </tr>
    </tbody>
  </table>
  <div class="signs">
    <div class="sign"><span>${esc(opts.storeName)}</span><span>________________</span></div>
    <div class="sign"><span>${esc(opts.counterpartyName)}</span><span>________________</span></div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.focus(); window.print(); }, 250); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
