import type { Customer, Employee, Product, ReceiptAlign, ReceiptTemplate, Sale } from "./types";
import { DEFAULT_RECEIPT_TEMPLATE, formatSom } from "./constants";
import { getDateLocale, isRuLang, tr } from "./i18n";
import { encodeQrMatrix } from "./qr-svg";

export type ReceiptLabels = {
  title: string;
  receipt: string;
  date: string;
  seller: string;
  customer: string;
  payment: string;
  item: string;
  qty: string;
  price: string;
  sum: string;
  subtotal: string;
  discount: string;
  total: string;
  thanks: string;
  warranty: string;
  generalCustomer: string;
};

const defaultLabels: ReceiptLabels = {
  title: "AvtoStock",
  receipt: "Sotuv cheki",
  date: "Sana",
  seller: "Sotuvchi",
  customer: "Mijoz",
  payment: "To'lov",
  item: "Tovar",
  qty: "Soni",
  price: "Narx",
  sum: "Summa",
  subtotal: "Oraliq jami",
  discount: "Chegirma",
  total: "JAMI",
  thanks: "Xaridingiz uchun rahmat!",
  warranty: "Kafolat — chek taqdim etilganda 3 kun.",
  generalCustomer: "Umumiy mijoz",
};

export async function downloadSaleReceiptPdf(
  sale: Sale,
  ctx: {
    products: Product[];
    customers: Customer[];
    employees: Employee[];
    labels?: Partial<ReceiptLabels>;
    template?: Partial<ReceiptTemplate>;
    storeName?: string;
    branchName?: string;
    receivedCash?: number;
  },
) {
  const { jsPDF } = await import("jspdf");
  const isRu = isRuLang();
  const localizedDefaults: ReceiptLabels = isRu
    ? {
        title: "AvtoStock",
        receipt: "Чек продажи",
        date: "Дата",
        seller: "Продавец",
        customer: "Клиент",
        payment: "Оплата",
        item: "Товар",
        qty: "Кол-во",
        price: "Цена",
        sum: "Сумма",
        subtotal: "Промежуточный итог",
        discount: "Скидка",
        total: "ИТОГО",
        thanks: "Спасибо за покупку!",
        warranty: "Гарантия — 3 дня при предъявлении чека.",
        generalCustomer: "Общий клиент",
      }
    : defaultLabels;
  const L = { ...localizedDefaults, ...ctx.labels };
  const tpl: ReceiptTemplate = { ...DEFAULT_RECEIPT_TEMPLATE, ...ctx.template };
  const paperMm = tpl.paperWidth === 58 ? 58 : 80;
  const doc = new jsPDF({ unit: "mm", format: [paperMm, 297] });
  const margin = 4;
  let y = 8;
  const w = paperMm - margin * 2;
  const pdfFont =
    tpl.fontFamily === "mono" ? "courier" : tpl.fontFamily === "serif" ? "times" : "helvetica";

  const line = (
    text: string,
    opts?: { bold?: boolean; italic?: boolean; size?: number; align?: ReceiptAlign },
  ) => {
    const style =
      opts?.bold && opts?.italic
        ? "bolditalic"
        : opts?.bold
          ? "bold"
          : opts?.italic
            ? "italic"
            : "normal";
    doc.setFont(pdfFont, style);
    doc.setFontSize(opts?.size ?? 9);
    const align = opts?.align ?? "left";
    if (align === "center") {
      doc.text(text, margin + w / 2, y, { align: "center", maxWidth: w });
    } else if (align === "right") {
      doc.text(text, margin + w, y, { align: "right", maxWidth: w });
    } else {
      doc.text(text, margin, y, { maxWidth: w });
    }
    y += opts?.size ? opts.size * 0.45 : 4.5;
  };

  const dash = () => {
    doc.setLineWidth(0.2);
    doc.line(margin, y, margin + w, y);
    y += 3;
  };

  const bodyPt = Math.max(6.5, Number((tpl.bodyFontSize * 0.72).toFixed(1)));
  const numPt = Math.max(7.5, Number((tpl.numberFontSize * 0.74).toFixed(1)));
  const subPt = Math.max(6.5, Number((bodyPt - 0.8).toFixed(1)));
  const titleSizePt =
    tpl.headerSize === "sm"
      ? 10
      : tpl.headerSize === "md"
        ? 12
        : tpl.headerSize === "xl"
          ? 16.5
          : 14;
  const headerTitle = tpl.headerTitle.trim() || ctx.storeName || L.title;
  line(headerTitle, {
    bold: tpl.headerBold,
    italic: tpl.headerItalic,
    size: titleSizePt,
    align: tpl.headerAlign,
  });
  if (tpl.headerSubtitle.trim()) {
    line(tpl.headerSubtitle.trim(), {
      align: tpl.headerAlign,
      italic: tpl.headerItalic,
      size: subPt,
    });
  }
  const branchText = ctx.branchName || sale.branch;
  if (tpl.showBranch && branchText) {
    line(branchText, { align: tpl.headerAlign, size: subPt });
  }
  if (tpl.address.trim()) {
    line(tpl.address.trim(), { align: tpl.headerAlign, size: subPt });
  }
  if (tpl.phone.trim()) {
    line(tpl.phone.trim(), { align: tpl.headerAlign, size: subPt });
  }
  if (tpl.socialText.trim()) {
    line(tpl.socialText.trim(), { align: tpl.headerAlign, size: subPt });
  }
  line(`${L.receipt} #${sale.id.slice(-8).toUpperCase()}`, { align: tpl.headerAlign, size: subPt });
  y += 1;
  dash();

  const customer = sale.customerId ? ctx.customers.find((c) => c.id === sale.customerId) : null;
  const seller = sale.sellerId ? ctx.employees.find((e) => e.id === sale.sellerId) : null;
  const dateText = new Date(sale.date).toLocaleString(getDateLocale());
  const payLabelMap: Record<string, string> = isRu
    ? {
        Naqd: "Наличные",
        Karta: "Карта",
        Qarz: "В долг",
        "O'tkazma": "Перевод",
        Aralash: "Смешанная (Нал+Карта)",
      }
    : {};

  line(`${L.date}: ${dateText}`, { size: bodyPt });
  if (tpl.showSeller) {
    line(`${L.seller}: ${seller?.name || "—"}`, { size: bodyPt });
  }
  if (tpl.showCustomer) {
    line(`${L.customer}: ${customer?.name || L.generalCustomer}`, { size: bodyPt });
  }
  line(`${L.payment}: ${payLabelMap[sale.paymentType] || sale.paymentType}`, { size: bodyPt });
  if (sale.paymentType === "Aralash") {
    const cashPart = sale.cashPaid ?? 0;
    const cardPart = sale.cardPaid ?? Math.max(0, sale.total - cashPart);
    line(
      `  ${tr("Naqd", "Наличные")}: ${formatSom(cashPart)} | ${tr("Karta", "Карта")}: ${formatSom(cardPart)}`,
      { size: subPt },
    );
  }
  dash();

  line(`${L.item} | ${L.qty} | ${L.sum}`, { bold: true, size: bodyPt });

  let subtotal = 0;
  for (const item of sale.items) {
    const p = ctx.products.find((x) => x.id === item.productId);
    const sum = item.qty * item.price;
    subtotal += sum;
    const name = (p?.name || item.productName || "—").slice(0, paperMm === 58 ? 18 : 24);
    line(`${name}`, { size: bodyPt });
    line(`  ${item.qty} x ${formatSom(item.price)} = ${formatSom(sum)}`, {
      bold: tpl.numbersBold,
      size: numPt,
    });
  }

  dash();
  line(`${L.subtotal}: ${formatSom(subtotal)}`, { bold: tpl.numbersBold, size: numPt });
  if (sale.discount > 0) {
    line(`${L.discount}: -${formatSom(sale.discount)}`, { bold: tpl.numbersBold, size: numPt });
  }
  line(`${L.total}: ${formatSom(sale.total)}`, { bold: true, size: Math.max(numPt + 2, 10) });
  if (
    tpl.showChange &&
    sale.paymentType === "Naqd" &&
    ctx.receivedCash &&
    ctx.receivedCash >= sale.total
  ) {
    line(`${tr("Qabul qilindi", "Получено")}: ${formatSom(ctx.receivedCash)}`, {
      bold: tpl.numbersBold,
      size: numPt,
    });
    line(`${tr("Qaytim", "Сдача")}: ${formatSom(ctx.receivedCash - sale.total)}`, {
      bold: true,
      size: numPt,
    });
  }
  if (tpl.showQrCode) {
    dash();
    const qrPayload =
      tpl.qrText.trim() ||
      `${headerTitle} | ${tr("Chek #", "Чек №")}${sale.id.slice(-8).toUpperCase()} | ${formatSom(sale.total)} | ${dateText}`;
    const matrix = encodeQrMatrix(qrPayload);
    const qrMm = tpl.qrSize === "sm" ? 18 : tpl.qrSize === "lg" ? 30 : 24;
    const cell = qrMm / matrix.length;
    const startX = margin + (w - qrMm) / 2;
    doc.setFillColor(0, 0, 0);
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix.length; c++) {
        if (matrix[r][c]) {
          doc.rect(startX + c * cell, y + r * cell, cell, cell, "F");
        }
      }
    }
    y += qrMm + 3;
    if (tpl.qrLabel.trim()) {
      line(tpl.qrLabel.trim(), { align: "center", size: subPt });
    }
  }
  dash();
  if (tpl.footerTitle.trim()) {
    line(tpl.footerTitle.trim(), {
      align: tpl.footerAlign,
      bold: tpl.footerBold,
      italic: tpl.footerItalic,
      size: bodyPt,
    });
  }
  if (tpl.footerNote.trim()) {
    line(tpl.footerNote.trim(), {
      align: tpl.footerAlign,
      italic: tpl.footerItalic,
      size: subPt,
    });
  }
  if (tpl.extraNote.trim()) {
    line(tpl.extraNote.trim(), {
      align: tpl.footerAlign,
      italic: tpl.footerItalic,
      size: subPt,
    });
  }
  if (tpl.showBrandFooter) {
    line("AvtoStock POS", { align: tpl.footerAlign, size: Math.max(6, subPt - 1) });
  }

  doc.save(`chek-${sale.id}.pdf`);
}
