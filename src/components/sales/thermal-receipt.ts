import { DEFAULT_RECEIPT_TEMPLATE, formatSom } from "@/lib/constants";
import { buildQrSvg } from "@/lib/qr-svg";
import type { Lang } from "@/lib/i18n";
import type { Product, ReceiptTemplate, Sale } from "@/lib/types";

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
    case "Aralash":
      return lang === "ru" ? "Нал + Карта" : "Aralash (Naqd+Karta)";
    case "Naqd":
    default:
      return lang === "ru" ? "Наличные" : "Naqd";
  }
}

export interface ThermalReceiptOptions {
  widthMm?: 80 | 58;
  storeName: string;
  branchName?: string;
  customerName?: string;
  customerPhone?: string;
  sellerName?: string;
  lang: Lang;
  products: Product[];
  receivedCash?: number;
  template?: Partial<ReceiptTemplate>;
}

/**
 * Xprinter (80mm / 58mm) termo-printerlar uchun to'g'ridan-to'g'ri chop etish (qo'shimcha oyna ochmasdan).
 */
export function printThermalReceipt(sale: Sale, opts: ThermalReceiptOptions): boolean {
  if (typeof document === "undefined") return false;

  const tpl: ReceiptTemplate = { ...DEFAULT_RECEIPT_TEMPLATE, ...opts.template };
  const widthMm = opts.widthMm ?? tpl.paperWidth ?? 80;
  const { storeName, branchName, customerName, customerPhone, sellerName, lang, products } = opts;
  const pageWidth = widthMm === 58 ? "54mm" : "74mm";
  const bodyPx =
    widthMm === 58 ? Math.max(9, Math.round(tpl.bodyFontSize * 0.92)) : tpl.bodyFontSize;
  const numPx =
    widthMm === 58 ? Math.max(10, Math.round(tpl.numberFontSize * 0.92)) : tpl.numberFontSize;
  const subPx = Math.max(9, bodyPx - 1);
  const grandPx = Math.max(numPx + 3, 14);
  const fontStack =
    tpl.fontFamily === "sans"
      ? '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif'
      : tpl.fontFamily === "serif"
        ? 'Georgia, "Times New Roman", Times, serif'
        : "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

  const baseTitlePx =
    tpl.headerSize === "sm" ? 13 : tpl.headerSize === "md" ? 16 : tpl.headerSize === "xl" ? 23 : 19;
  const titleSizePx = `${widthMm === 58 ? Math.max(12, Math.round(baseTitlePx * 0.9)) : baseTitlePx}px`;

  const titleText = tpl.headerTitle.trim() || storeName;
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
            <span class="num">${item.qty} × ${escapeHtml(formatSom(item.price))}</span>
            <span class="num">${escapeHtml(formatSom(rowTotal))}</span>
          </div>
        </div>
      `;
    })
    .join("");

  const paymentLabel = getPaymentLabel(sale.paymentType, lang);
  const dateText = new Date(sale.date).toLocaleString(lang === "ru" ? "ru-RU" : "uz-UZ");
  const checkWord = lang === "ru" ? "Чек" : "Chek";
  const qrPayload =
    tpl.qrText.trim() ||
    `${titleText} | ${checkWord} #${sale.id.slice(-8).toUpperCase()} | ${formatSom(sale.total)} | ${dateText}`;
  const qrSizePx = tpl.qrSize === "sm" ? 84 : tpl.qrSize === "lg" ? 140 : 112;
  const qrSvg = tpl.showQrCode ? buildQrSvg(qrPayload, qrSizePx) : "";

  const headerLines = [
    tpl.headerSubtitle.trim()
      ? `<div class="sub">${escapeHtml(tpl.headerSubtitle.trim())}</div>`
      : "",
    tpl.showBranch && branchName ? `<div class="sub">${escapeHtml(branchName)}</div>` : "",
    tpl.address.trim() ? `<div class="sub">${escapeHtml(tpl.address.trim())}</div>` : "",
    tpl.phone.trim() ? `<div class="sub">${escapeHtml(tpl.phone.trim())}</div>` : "",
    tpl.socialText.trim() ? `<div class="sub">${escapeHtml(tpl.socialText.trim())}</div>` : "",
  ]
    .filter(Boolean)
    .join("\n    ");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${checkWord} #${escapeHtml(sale.id.slice(-8).toUpperCase())}</title>
<style>
  @page { size: ${widthMm}mm auto; margin: 2mm; }
  * { box-sizing: border-box; }
  body {
    font-family: ${fontStack};
    width: ${pageWidth};
    margin: 0 auto;
    padding: 4px 2px;
    color: #000;
    font-size: ${bodyPx}px;
    line-height: 1.38;
  }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .num { font-size: ${numPx}px; font-weight: ${tpl.numbersBold ? "700" : "500"}; font-variant-numeric: tabular-nums; }
  .header-block {
    text-align: ${tpl.headerAlign};
    font-style: ${tpl.headerItalic ? "italic" : "normal"};
  }
  .title {
    font-size: ${titleSizePx};
    font-weight: ${tpl.headerBold ? "800" : "600"};
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }
  .sub { font-size: ${subPx}px; color: #222; margin-top: 2px; }
  .line { border-top: 1px dashed #333; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; margin: 2px 0; }
  .item { margin: 4px 0; }
  .item-name { font-weight: 600; font-size: ${bodyPx}px; word-break: break-word; }
  .item-calc { color: #111; }
  .grand { font-size: ${grandPx}px; font-weight: 800; margin-top: 4px; }
  .qr-wrap { text-align: center; margin: 8px 0 4px; }
  .qr-wrap svg { display: inline-block; max-width: 100%; height: auto; }
  .qr-label { font-size: ${subPx}px; color: #222; margin-top: 2px; }
  .footer {
    font-size: ${subPx}px;
    color: #222;
    margin-top: 6px;
    text-align: ${tpl.footerAlign};
    font-style: ${tpl.footerItalic ? "italic" : "normal"};
  }
  .footer-title { font-weight: ${tpl.footerBold ? "700" : "400"}; font-size: ${bodyPx}px; }
  .extra-note { margin-top: 3px; white-space: pre-line; }
  @media print {
    body { margin: 0; width: ${pageWidth}; }
  }
</style>
</head>
<body>
  <div class="header-block">
    <div class="title">${escapeHtml(titleText)}</div>
    ${headerLines}
    <div class="sub">${lang === "ru" ? "Чек" : "Chek"} #${escapeHtml(sale.id.slice(-8).toUpperCase())}</div>
    <div class="sub">${escapeHtml(dateText)}</div>
  </div>
  <div class="line"></div>
  ${
    tpl.showCustomer
      ? `<div class="row"><span>${lang === "ru" ? "Клиент:" : "Mijoz:"}</span><span>${escapeHtml(customerName || (lang === "ru" ? "Общий клиент" : "Umumiy mijoz"))}</span></div>
         ${customerPhone ? `<div class="row"><span>${lang === "ru" ? "Тел:" : "Tel:"}</span><span class="num">${escapeHtml(customerPhone)}</span></div>` : ""}`
      : ""
  }
  ${
    tpl.showSeller
      ? `<div class="row"><span>${lang === "ru" ? "Кассир:" : "Kassir:"}</span><span>${escapeHtml(sellerName || (lang === "ru" ? "Кассир" : "Kassir"))}</span></div>`
      : ""
  }
  <div class="row"><span>${lang === "ru" ? "Оплата:" : "To'lov:"}</span><span class="bold">${escapeHtml(paymentLabel)}</span></div>
  ${
    sale.paymentType === "Aralash"
      ? `<div class="row"><span>${lang === "ru" ? "Наличными:" : "Naqd:"}</span><span class="num">${escapeHtml(formatSom(sale.cashPaid ?? 0))}</span></div>
         <div class="row"><span>${lang === "ru" ? "Картой:" : "Karta:"}</span><span class="num">${escapeHtml(formatSom(sale.cardPaid ?? Math.max(0, sale.total - (sale.cashPaid ?? 0))))}</span></div>`
      : ""
  }
  <div class="line"></div>
  ${itemsHtml}
  <div class="line"></div>
  <div class="row"><span>${lang === "ru" ? "Сумма:" : "Summa:"}</span><span class="num">${escapeHtml(formatSom(subtotal))}</span></div>
  ${discount > 0 ? `<div class="row"><span>${lang === "ru" ? "Скидка:" : "Chegirma:"}</span><span class="num">-${escapeHtml(formatSom(discount))}</span></div>` : ""}
  <div class="row grand"><span>${lang === "ru" ? "ИТОГО:" : "JAMI:"}</span><span>${escapeHtml(formatSom(sale.total))}</span></div>
  ${
    receivedCash > 0 && tpl.showChange
      ? `<div class="row"><span>${lang === "ru" ? "Получено:" : "Qabul qilindi:"}</span><span class="num">${escapeHtml(formatSom(receivedCash))}</span></div>
         <div class="row bold"><span>${lang === "ru" ? "Сдача:" : "Qaytim:"}</span><span class="num">${escapeHtml(formatSom(changeAmount))}</span></div>`
      : ""
  }
  ${
    isDebt
      ? `<div class="line"></div>
         <div class="row"><span>${lang === "ru" ? "Оплачено:" : "To'landi:"}</span><span class="num">${escapeHtml(formatSom(paidAmount))}</span></div>
         <div class="row bold"><span>${lang === "ru" ? "Долг:" : "Qolgan qarz:"}</span><span class="num">${escapeHtml(formatSom(remainingDebt))}</span></div>`
      : ""
  }
  ${
    tpl.showQrCode
      ? `<div class="line"></div>
         <div class="qr-wrap">
           ${qrSvg}
           ${tpl.qrLabel.trim() ? `<div class="qr-label">${escapeHtml(tpl.qrLabel.trim())}</div>` : ""}
         </div>`
      : ""
  }
  <div class="line"></div>
  <div class="footer">
    ${tpl.footerTitle.trim() ? `<div class="footer-title">${escapeHtml(tpl.footerTitle.trim())}</div>` : ""}
    ${tpl.footerNote.trim() ? `<div>${escapeHtml(tpl.footerNote.trim())}</div>` : ""}
    ${tpl.extraNote.trim() ? `<div class="extra-note">${escapeHtml(tpl.extraNote.trim())}</div>` : ""}
    ${tpl.showBrandFooter ? `<div style="margin-top:3px;font-size:${Math.max(8, subPx - 1)}px;opacity:0.75;">AvtoStock POS</div>` : ""}
  </div>
</body>
</html>`;

  const PRINT_FRAME_ID = "avtostock-thermal-print-frame";
  document.getElementById(PRINT_FRAME_ID)?.remove();

  const iframe = document.createElement("iframe");
  iframe.id = PRINT_FRAME_ID;
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument || win?.document;
  if (!win || !doc) {
    iframe.remove();
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    setTimeout(() => {
      if (iframe.parentNode) iframe.remove();
    }, 300);
  };

  win.addEventListener("afterprint", cleanup, { once: true });
  setTimeout(cleanup, 60_000);

  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      cleanup();
    }
  }, 120);

  return true;
}
