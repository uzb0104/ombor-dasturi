import { DEFAULT_RECEIPT_TEMPLATE, formatSom, formatUnit, getProductUnit } from "../constants";
import type { Customer, Product, ReceiptTemplate, Sale } from "../types";
import { getPaymentLabel } from "@/components/sales/thermal-receipt";
import type { Lang } from "../i18n";
import { escHtml, fmtDateTime, openA4PrintWindow } from "./shared";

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
      const unit = formatUnit(getProductUnit(prod), isRu);
      const lineTotal = item.qty * item.price;
      return `<tr>
        <td class="tc">${idx + 1}</td>
        <td><strong>${escHtml(name)}</strong>${prod?.sku ? `<div class="muted">Art: ${escHtml(prod.sku)}</div>` : ""}</td>
        <td class="tc">${escHtml(unit)}</td>
        <td class="tr num">${item.qty}</td>
        <td class="tr num">${escHtml(formatSom(item.price))}</td>
        <td class="tr num bold">${escHtml(formatSom(lineTotal))}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${isRu ? "Накладная" : "Yuk xati"} #${escHtml(sale.id.slice(-8).toUpperCase())}</title>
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
      <div class="brand">${escHtml(displayTitle)}</div>
      ${tpl.headerSubtitle.trim() ? `<div class="sub">${escHtml(tpl.headerSubtitle)}</div>` : ""}
      ${tpl.address.trim() ? `<div class="sub">${escHtml(tpl.address)}</div>` : ""}
      ${tpl.phone.trim() ? `<div class="sub">${isRu ? "Тел:" : "Tel:"} ${escHtml(tpl.phone)}</div>` : ""}
    </div>
    <div class="docbox">
      <h2>${isRu ? "ТОВАРНАЯ НАКЛАДНАЯ" : "YUK XATI (NAKLADNOY)"} #${escHtml(sale.id.slice(-8).toUpperCase())}</h2>
      <div class="meta">${isRu ? "Дата:" : "Sana:"} <strong>${escHtml(fmtDateTime(sale.date, opts.lang))}</strong></div>
      <div class="meta">${isRu ? "Оплата:" : "To'lov:"} <strong>${escHtml(getPaymentLabel(sale.paymentType, opts.lang))}</strong></div>
      ${
        sale.paymentType === "Aralash"
          ? `<div class="meta">${isRu ? "Наличные:" : "Naqd:"} <strong>${escHtml(formatSom(sale.cashPaid ?? 0))}</strong> · ${isRu ? "Карта:" : "Karta:"} <strong>${escHtml(formatSom(sale.cardPaid ?? Math.max(0, sale.total - (sale.cashPaid ?? 0))))}</strong></div>`
          : ""
      }
      ${opts.branchName || sale.branch ? `<div class="meta">${isRu ? "Филиал:" : "Filial:"} <strong>${escHtml(opts.branchName || sale.branch || "")}</strong></div>` : ""}
    </div>
  </div>

  <div class="parties">
    <div class="box">
      <div class="lbl">${isRu ? "Поставщик / Продавец" : "Topshiruvchi (Do'kon)"}</div>
      <div><strong>${escHtml(displayTitle)}</strong></div>
      ${opts.sellerName ? `<div class="muted">${isRu ? "Продавец:" : "Sotuvchi:"} ${escHtml(opts.sellerName)}</div>` : ""}
      ${tpl.phone.trim() ? `<div class="muted">${escHtml(tpl.phone)}</div>` : ""}
    </div>
    <div class="box">
      <div class="lbl">${isRu ? "Получатель / Клиент" : "Qabul qiluvchi (Mijoz)"}</div>
      <div><strong>${escHtml(opts.customer?.name || (isRu ? "Общий клиент" : "Umumiy mijoz"))}</strong></div>
      ${opts.customer?.phone ? `<div class="muted">${isRu ? "Тел:" : "Tel:"} ${escHtml(opts.customer.phone)}</div>` : ""}
      ${opts.customer?.address ? `<div class="muted">${escHtml(opts.customer.address)}</div>` : ""}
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
    ${discount > 0 ? `<div class="srow"><span>${isRu ? "Подытог:" : "Oraliq jami:"}</span><span class="num">${escHtml(formatSom(subtotal))}</span></div>` : ""}
    ${discount > 0 ? `<div class="srow"><span>${isRu ? "Скидка:" : "Chegirma:"}</span><span class="num">-${escHtml(formatSom(discount))}</span></div>` : ""}
    <div class="srow grand">
      <span>${isRu ? "ИТОГО:" : "JAMI SUMMA:"}</span>
      <span class="num">${escHtml(formatSom(sale.total))}</span>
    </div>
    <div class="srow">
      <span>${isRu ? "Оплачено:" : "To'langan:"}</span>
      <span class="num">${escHtml(formatSom(paidAmount))}</span>
    </div>
    ${
      isDebt
        ? `<div class="srow debt"><span>${isRu ? "Остаток долга:" : "Qolgan qarz:"}</span><span class="num">${escHtml(formatSom(remainingDebt))}</span></div>`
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

  return openA4PrintWindow(html);
}
