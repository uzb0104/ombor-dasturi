import { formatSom } from "@/lib/constants";
import type { Lang } from "@/lib/i18n";
import type { Product, Sale } from "@/lib/types";

function escapeHtml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function getPaymentLabel(paymentType: Sale["paymentType"], lang: Lang): string {
  switch (paymentType) {
    case "Qarz":
      return lang === "ru" ? "Долг" : "Qarz";
    case "Karta":
      return lang === "ru" ? "Карта" : "Karta";
    case "O'tkazma":
      return lang === "ru" ? "Перевод" : "O'tkazma";
    case "Naqd":
    default:
      return lang === "ru" ? "Наличные" : "Naqd";
  }
}

export interface ThermalReceiptOptions {
  widthMm: 80 | 58;
  storeName: string;
  branchName?: string;
  customerName?: string;
  customerPhone?: string;
  sellerName?: string;
  lang: Lang;
  products: Product[];
  receivedCash?: number;
}

/**
 * Xprinter (80mm / 58mm) termo-printerlar uchun moslashtirilgan chek chop etish oynasi.
 */
export function printThermalReceipt(sale: Sale, opts: ThermalReceiptOptions): boolean {
  const win = window.open("", "_blank", "width=420,height=720");
  if (!win) return false;

  const {
    widthMm,
    storeName,
    branchName,
    customerName,
    customerPhone,
    sellerName,
    lang,
    products,
  } = opts;
  const pageWidth = widthMm === 58 ? "54mm" : "74mm";
  const fontSize = widthMm === 58 ? "10.5px" : "12px";

  const subtotal = sale.items.reduce((s, it) => s + it.qty * it.price, 0);
  const discount = Number(sale.discount || 0);
  const isDebt = sale.paymentType === "Qarz";
  const paidAmount = isDebt ? Number(sale.paid ?? 0) : sale.total;
  const remainingDebt = isDebt ? Math.max(0, sale.total - paidAmount) : 0;
  const receivedCash =
    sale.paymentType === "Naqd" && opts.receivedCash && opts.receivedCash >= sale.total
      ? opts.receivedCash
      : 0;
  const changeAmount = receivedCash > 0 ? receivedCash - sale.total : 0;

  const itemsHtml = sale.items
    .map((item) => {
      const prod = products.find((p) => p.id === item.productId);
      const name = prod?.name || item.productName || (lang === "ru" ? "Товар" : "Mahsulot");
      const rowTotal = item.qty * item.price;
      return `
        <div class="item">
          <div class="item-name">${escapeHtml(name)}</div>
          <div class="row item-calc">
            <span>${item.qty} × ${escapeHtml(formatSom(item.price))}</span>
            <span class="bold">${escapeHtml(formatSom(rowTotal))}</span>
          </div>
        </div>
      `;
    })
    .join("");

  const paymentLabel = getPaymentLabel(sale.paymentType, lang);
  const dateText = new Date(sale.date).toLocaleString(lang === "ru" ? "ru-RU" : "uz-UZ");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Chek #${escapeHtml(sale.id.slice(-8).toUpperCase())}</title>
<style>
  @page { size: ${widthMm}mm auto; margin: 2mm; }
  * { box-sizing: border-box; }
  body {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    width: ${pageWidth};
    margin: 0 auto;
    padding: 4px 2px;
    color: #000;
    font-size: ${fontSize};
    line-height: 1.35;
  }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .title { font-size: ${widthMm === 58 ? "14px" : "16px"}; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; }
  .sub { font-size: 10px; color: #333; margin-top: 2px; }
  .line { border-top: 1px dashed #333; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; }
  .item { margin: 4px 0; }
  .item-name { font-weight: 600; word-break: break-word; }
  .item-calc { font-size: ${widthMm === 58 ? "10px" : "11px"}; color: #111; }
  .grand { font-size: ${widthMm === 58 ? "13px" : "15px"}; font-weight: 800; margin-top: 4px; }
  .footer { font-size: 10px; color: #333; margin-top: 6px; }
  @media print {
    body { margin: 0; width: ${pageWidth}; }
  }
</style>
</head>
<body>
  <div class="center">
    <div class="title">${escapeHtml(storeName)}</div>
    ${branchName ? `<div class="sub">${escapeHtml(branchName)}</div>` : ""}
    <div class="sub">${lang === "ru" ? "Чек" : "Chek"} #${escapeHtml(sale.id.slice(-8).toUpperCase())}</div>
    <div class="sub">${escapeHtml(dateText)}</div>
  </div>
  <div class="line"></div>
  <div class="row"><span>${lang === "ru" ? "Клиент:" : "Mijoz:"}</span><span>${escapeHtml(customerName || (lang === "ru" ? "Общий клиент" : "Umumiy mijoz"))}</span></div>
  ${customerPhone ? `<div class="row"><span>${lang === "ru" ? "Тел:" : "Tel:"}</span><span>${escapeHtml(customerPhone)}</span></div>` : ""}
  <div class="row"><span>${lang === "ru" ? "Кассир:" : "Kassir:"}</span><span>${escapeHtml(sellerName || (lang === "ru" ? "Кассир" : "Kassir"))}</span></div>
  <div class="row"><span>${lang === "ru" ? "Оплата:" : "To'lov:"}</span><span class="bold">${escapeHtml(paymentLabel)}</span></div>
  <div class="line"></div>
  ${itemsHtml}
  <div class="line"></div>
  <div class="row"><span>${lang === "ru" ? "Сумма:" : "Summa:"}</span><span>${escapeHtml(formatSom(subtotal))}</span></div>
  ${discount > 0 ? `<div class="row"><span>${lang === "ru" ? "Скидка:" : "Chegirma:"}</span><span>-${escapeHtml(formatSom(discount))}</span></div>` : ""}
  <div class="row grand"><span>${lang === "ru" ? "ИТОГО:" : "JAMI:"}</span><span>${escapeHtml(formatSom(sale.total))}</span></div>
  ${
    receivedCash > 0
      ? `<div class="row"><span>${lang === "ru" ? "Получено:" : "Qabul qilindi:"}</span><span>${escapeHtml(formatSom(receivedCash))}</span></div>
         <div class="row bold"><span>${lang === "ru" ? "Сдача:" : "Qaytim:"}</span><span>${escapeHtml(formatSom(changeAmount))}</span></div>`
      : ""
  }
  ${
    isDebt
      ? `<div class="line"></div>
         <div class="row"><span>${lang === "ru" ? "Оплачено:" : "To'landi:"}</span><span>${escapeHtml(formatSom(paidAmount))}</span></div>
         <div class="row bold"><span>${lang === "ru" ? "Долг:" : "Qolgan qarz:"}</span><span>${escapeHtml(formatSom(remainingDebt))}</span></div>`
      : ""
  }
  <div class="line"></div>
  <div class="center footer">
    <div class="bold">${lang === "ru" ? "Спасибо за покупку!" : "Xaridingiz uchun rahmat!"}</div>
    <div>${lang === "ru" ? "Гарантия при наличии чека." : "Kafolat — chek bilan amal qiladi."}</div>
    <div style="margin-top:3px;font-size:9px;">AvtoStock POS</div>
  </div>
</body>
</html>`;

  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 200);
  return true;
}
