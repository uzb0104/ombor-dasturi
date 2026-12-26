import { useRef } from "react";
import { Printer, Download, CheckCircle2, ShoppingBag, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatSom, formatUnit, getDefaultReceiptTemplate, getProductUnit } from "@/lib/constants";
import { buildQrDataUrl } from "@/lib/qr-svg";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { downloadSaleReceiptPdf } from "@/lib/receipt-pdf";
import { printA4Nakladnoy } from "@/lib/a4-documents";
import type { ReceiptTemplate, Sale } from "@/lib/types";
import { toast } from "sonner";
import { getPaymentLabel, printThermalReceipt } from "./thermal-receipt";

interface ReceiptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sale: Sale | null;
  onNewSale?: () => void;
  isNewSaleSuccess?: boolean;
  receivedCash?: number;
}

export function ReceiptModal({
  open,
  onOpenChange,
  sale,
  onNewSale,
  isNewSaleSuccess = false,
  receivedCash,
}: ReceiptModalProps) {
  const { lang } = useLang();
  const { products, customers, employees, user, receiptTemplate, businessType } = useStore();
  const receiptRef = useRef<HTMLDivElement>(null);

  if (!sale) return null;

  const tpl: ReceiptTemplate = {
    ...getDefaultReceiptTemplate(businessType, lang === "ru"),
    ...receiptTemplate,
  };
  const customer = customers.find((c) => c.id === sale.customerId);
  const seller = employees.find((e) => e.id === sale.sellerId);
  const storeName = user?.storeName || "AvtoStock";
  const displayTitle = tpl.headerTitle.trim() || storeName;

  const subtotal = sale.items.reduce((sum, item) => sum + item.qty * item.price, 0);
  const discount = sale.discount || 0;
  const isDebt = sale.paymentType === "Qarz";
  const paidAmount = isDebt ? (sale.paid ?? 0) : sale.total;
  const remainingDebt = isDebt ? Math.max(0, sale.total - paidAmount) : 0;
  const validReceivedCash =
    sale.paymentType === "Naqd" && receivedCash && receivedCash >= sale.total ? receivedCash : 0;
  const changeAmount = validReceivedCash > 0 ? validReceivedCash - sale.total : 0;

  const handleThermalPrint = (widthMm: 80 | 58) => {
    const ok = printThermalReceipt(sale, {
      widthMm,
      storeName,
      branchName: sale.branch,
      customerName: customer?.name,
      customerPhone: customer?.phone,
      sellerName: seller?.name || user?.name,
      lang,
      products,
      receivedCash: validReceivedCash || undefined,
      template: tpl,
    });
    if (!ok) {
      toast.error(
        lang === "ru" ? "Браузер заблокировал окно печати" : "Brauzer chop etish oynasini blokladi",
      );
    }
  };

  const handleA4Print = () => {
    const ok = printA4Nakladnoy(sale, {
      storeName,
      branchName: sale.branch,
      customer,
      sellerName: seller?.name || user?.name,
      lang,
      products,
      template: tpl,
      receivedCash: validReceivedCash || undefined,
    });
    if (!ok) {
      toast.error(
        lang === "ru" ? "Браузер заблокировал окно печати" : "Brauzer chop etish oynasini blokladi",
      );
    }
  };

  const handleDownloadPdf = async () => {
    try {
      await downloadSaleReceiptPdf(sale, {
        products,
        customers,
        employees,
        template: tpl,
        storeName,
        branchName: sale.branch,
        receivedCash: validReceivedCash || undefined,
      });
      toast.success(lang === "ru" ? "Чек загружен в формате PDF" : "Chek PDF formatida yuklandi");
    } catch {
      toast.error(lang === "ru" ? "Ошибка при загрузке PDF" : "PDF yuklashda xatolik yuz berdi");
    }
  };

  const fontClass =
    tpl.fontFamily === "mono"
      ? "font-mono"
      : tpl.fontFamily === "serif"
        ? "font-serif"
        : "font-sans";
  const headerAlignClass =
    tpl.headerAlign === "left"
      ? "text-left"
      : tpl.headerAlign === "right"
        ? "text-right"
        : "text-center";
  const footerAlignClass =
    tpl.footerAlign === "left"
      ? "text-left"
      : tpl.footerAlign === "right"
        ? "text-right"
        : "text-center";
  const titleSizeClass =
    tpl.headerSize === "sm"
      ? "text-sm"
      : tpl.headerSize === "md"
        ? "text-base"
        : tpl.headerSize === "xl"
          ? "text-xl"
          : "text-lg";
  const bodyFontStyle = { fontSize: `${tpl.bodyFontSize}px` };
  const numberFontStyle = { fontSize: `${tpl.numberFontSize}px` };
  const numberWeightClass = tpl.numbersBold ? "font-bold" : "font-medium";
  const qrSizePx = tpl.qrSize === "sm" ? 84 : tpl.qrSize === "lg" ? 136 : 108;
  const dateText = new Date(sale.date).toLocaleString(lang === "ru" ? "ru-RU" : "uz-UZ");
  const qrPayload =
    tpl.qrText.trim() ||
    `${displayTitle} | ${lang === "ru" ? "Чек" : "Chek"} #${sale.id.slice(-8).toUpperCase()} | ${formatSom(sale.total)} | ${dateText}`;
  const qrUrl = tpl.showQrCode ? buildQrDataUrl(qrPayload, qrSizePx) : "";

  const paymentLabel = getPaymentLabel(sale.paymentType, lang);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 max-w-lg max-h-[90dvh] p-0 overflow-hidden bg-background border-border/80 shadow-2xl">
        <DialogHeader className="shrink-0 p-4 pr-11 pb-3 border-b border-border/60 bg-muted/20 text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isNewSaleSuccess ? (
                <div className="h-9 w-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              ) : (
                <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  <ShoppingBag className="h-5 w-5" />
                </div>
              )}
              <div>
                <DialogTitle className="text-base font-bold">
                  {isNewSaleSuccess
                    ? lang === "ru"
                      ? "Продажа успешно завершена!"
                      : "Savdo muvaffaqiyatli yakunlandi!"
                    : lang === "ru"
                      ? "Чек продажи"
                      : "Sotuv cheki"}
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  ID: #{sale.id.slice(-8).toUpperCase()}
                </p>
              </div>
            </div>
            <Badge
              variant={
                sale.paymentType === "Qarz"
                  ? "destructive"
                  : sale.paymentType === "Karta"
                    ? "secondary"
                    : "default"
              }
            >
              {paymentLabel}
            </Badge>
          </div>
        </DialogHeader>

        {/* PRINTABLE RECEIPT CONTENT */}
        <div className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto overflow-x-hidden scrollbar-thin">
          <div
            id="print-area"
            ref={receiptRef}
            style={bodyFontStyle}
            className={`p-5 rounded-xl border border-dashed border-border bg-card text-foreground space-y-3.5 print:p-0 print:border-none print:shadow-none ${fontClass} ${tpl.paperWidth === 58 ? "max-w-[280px] mx-auto" : "w-full"}`}
          >
            {/* Header */}
            <div
              className={`space-y-1 border-b border-dashed border-border/80 pb-3 ${headerAlignClass} ${tpl.headerItalic ? "italic" : ""}`}
            >
              <h2
                className={`${titleSizeClass} ${tpl.headerBold ? "font-black" : "font-semibold"} tracking-tight text-foreground uppercase`}
              >
                {displayTitle}
              </h2>
              {tpl.headerSubtitle.trim() && (
                <p className="text-[11px] text-muted-foreground">{tpl.headerSubtitle.trim()}</p>
              )}
              {tpl.showBranch && sale.branch && (
                <p className="text-[11px] text-muted-foreground">{sale.branch}</p>
              )}
              {tpl.address.trim() && (
                <p className="text-[10px] text-muted-foreground">{tpl.address.trim()}</p>
              )}
              {tpl.phone.trim() && (
                <p className="text-[10px] text-muted-foreground">{tpl.phone.trim()}</p>
              )}
              {tpl.socialText.trim() && (
                <p className="text-[10px] text-muted-foreground">{tpl.socialText.trim()}</p>
              )}
              <div
                className={`text-[10px] text-muted-foreground flex items-center gap-2 pt-1 ${
                  tpl.headerAlign === "left"
                    ? "justify-start"
                    : tpl.headerAlign === "right"
                      ? "justify-end"
                      : "justify-center"
                }`}
              >
                <span>
                  {lang === "ru" ? "Чек" : "Chek"}: #{sale.id.slice(-8).toUpperCase()}
                </span>
                <span>•</span>
                <span>{new Date(sale.date).toLocaleString(lang === "ru" ? "ru-RU" : "uz-UZ")}</span>
              </div>
            </div>

            {/* Meta info */}
            {(tpl.showCustomer || tpl.showSeller) && (
              <div className="grid grid-cols-2 gap-2 text-[11px] border-b border-dashed border-border/80 pb-3">
                {tpl.showCustomer ? (
                  <div>
                    <span className="text-muted-foreground block text-[10px]">
                      {lang === "ru" ? "Клиент:" : "Mijoz:"}
                    </span>
                    <span className="font-semibold text-foreground">
                      {customer ? customer.name : lang === "ru" ? "Общий клиент" : "Umumiy mijoz"}
                    </span>
                    {customer?.phone && (
                      <span className="text-[10px] text-muted-foreground block">
                        {customer.phone}
                      </span>
                    )}
                  </div>
                ) : (
                  <div />
                )}
                {tpl.showSeller && (
                  <div className={tpl.showCustomer ? "text-right" : "col-span-2 text-left"}>
                    <span className="text-muted-foreground block text-[10px]">
                      {lang === "ru" ? "Продавец:" : "Sotuvchi:"}
                    </span>
                    <span className="font-semibold text-foreground">
                      {seller?.name || (lang === "ru" ? "Кассир" : "Kassir")}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Items Table */}
            <div className="space-y-1.5 border-b border-dashed border-border/80 pb-3">
              <div className="grid grid-cols-12 text-[10px] font-bold text-muted-foreground uppercase pb-1 border-b border-border/40">
                <span className="col-span-6">{lang === "ru" ? "Товар" : "Mahsulot"}</span>
                <span className="col-span-2 text-center">{lang === "ru" ? "Кол-во" : "Soni"}</span>
                <span className="col-span-4 text-right">{lang === "ru" ? "Сумма" : "Summa"}</span>
              </div>
              {sale.items.map((item, idx) => {
                const p = products.find((prod) => prod.id === item.productId);
                const name = p?.name || item.productName || (lang === "ru" ? "Товар" : "Mahsulot");
                const rowTotal = item.qty * item.price;
                return (
                  <div key={idx} className="grid grid-cols-12 items-center py-1">
                    <div className="col-span-6 pr-1">
                      <div className="font-medium text-foreground line-clamp-1">{name}</div>
                      <div
                        style={numberFontStyle}
                        className={`text-muted-foreground tabular-nums ${numberWeightClass}`}
                      >
                        {formatSom(item.price)}
                      </div>
                    </div>
                    <div
                      style={numberFontStyle}
                      className={`col-span-2 text-center text-foreground tabular-nums ${numberWeightClass}`}
                    >
                      {item.qty}
                      {getProductUnit(p) !== "dona"
                        ? ` ${formatUnit(getProductUnit(p), lang === "ru")}`
                        : ""}
                    </div>
                    <div
                      style={numberFontStyle}
                      className={`col-span-4 text-right text-foreground tabular-nums ${numberWeightClass}`}
                    >
                      {formatSom(rowTotal)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Calculations */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-muted-foreground">
                <span>{lang === "ru" ? "Промежуточный итог:" : "Oraliq summa:"}</span>
                <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                  {formatSom(subtotal)}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>{lang === "ru" ? "Скидка:" : "Chegirma:"}</span>
                  <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                    -{formatSom(discount)}
                  </span>
                </div>
              )}
              <div
                style={{ fontSize: `${Math.max(tpl.numberFontSize + 2, 14)}px` }}
                className="flex justify-between font-black text-foreground pt-1 border-t border-border/80"
              >
                <span>{lang === "ru" ? "ИТОГО К ОПЛАТЕ:" : "JAMI TO'LOV:"}</span>
                <span className="tabular-nums text-primary">{formatSom(sale.total)}</span>
              </div>

              {sale.paymentType === "Aralash" && (
                <div className="pt-1 text-xs space-y-0.5 text-muted-foreground">
                  <div className="flex justify-between">
                    <span>{lang === "ru" ? "Наличными:" : "Naqd:"}</span>
                    <span className="font-semibold tabular-nums text-foreground">
                      {formatSom(sale.cashPaid ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{lang === "ru" ? "Картой:" : "Karta:"}</span>
                    <span className="font-semibold tabular-nums text-foreground">
                      {formatSom(sale.cardPaid ?? Math.max(0, sale.total - (sale.cashPaid ?? 0)))}
                    </span>
                  </div>
                </div>
              )}

              {validReceivedCash > 0 && tpl.showChange && (
                <div className="pt-1.5 border-t border-dashed border-border/80 space-y-1">
                  <div className="flex justify-between text-muted-foreground">
                    <span>{lang === "ru" ? "Получено наличными:" : "Qabul qilingan naqd:"}</span>
                    <span
                      style={numberFontStyle}
                      className={`text-foreground tabular-nums ${numberWeightClass}`}
                    >
                      {formatSom(validReceivedCash)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                    <span>{lang === "ru" ? "Сдача:" : "Qaytim:"}</span>
                    <span style={numberFontStyle} className="tabular-nums font-bold">
                      {formatSom(changeAmount)}
                    </span>
                  </div>
                </div>
              )}

              {isDebt && (
                <div className="pt-2 border-t border-dashed border-border/80 space-y-1">
                  <div className="flex justify-between text-muted-foreground">
                    <span>{lang === "ru" ? "Оплачено сейчас:" : "Hozir to'langan:"}</span>
                    <span
                      style={numberFontStyle}
                      className={`text-foreground tabular-nums ${numberWeightClass}`}
                    >
                      {formatSom(paidAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-destructive font-bold">
                    <span>{lang === "ru" ? "Остаток долга:" : "Qolgan qarz:"}</span>
                    <span style={numberFontStyle} className="tabular-nums font-bold">
                      {formatSom(remainingDebt)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {tpl.showQrCode && qrUrl && (
              <div className="pt-2.5 border-t border-dashed border-border/80 flex flex-col items-center gap-1">
                <img
                  src={qrUrl}
                  alt={lang === "ru" ? "QR-код чека" : "Chek QR kodi"}
                  width={qrSizePx}
                  height={qrSizePx}
                  className="rounded border border-border/40 bg-white p-1"
                />
                {tpl.qrLabel.trim() && (
                  <p className="text-[10px] text-muted-foreground text-center">
                    {tpl.qrLabel.trim()}
                  </p>
                )}
              </div>
            )}

            {/* Footer notice */}
            <div
              className={`text-muted-foreground pt-3 border-t border-dashed border-border/80 space-y-0.5 ${footerAlignClass} ${tpl.footerItalic ? "italic" : ""}`}
            >
              {tpl.footerTitle.trim() && (
                <p className={tpl.footerBold ? "font-bold text-foreground/90" : "font-normal"}>
                  {tpl.footerTitle.trim()}
                </p>
              )}
              {tpl.footerNote.trim() && <p>{tpl.footerNote.trim()}</p>}
              {tpl.extraNote.trim() && (
                <p className="whitespace-pre-line pt-0.5">{tpl.extraNote.trim()}</p>
              )}
              {tpl.showBrandFooter && <p className="text-[9px] opacity-70 pt-0.5">AvtoStock POS</p>}
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 p-3.5 sm:p-4 bg-muted/30 border-t border-border/60 flex flex-col sm:flex-row gap-2 sm:justify-between sm:items-center sm:space-x-0">
          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
            {!isNewSaleSuccess && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadPdf}
                  className="flex-1 sm:flex-initial"
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleA4Print}
                  className="flex-1 sm:flex-initial"
                  title={
                    lang === "ru"
                      ? "Печать накладной в формате A4"
                      : "A4 formatda Yuk xati (Nakladnoy) chop etish"
                  }
                >
                  <FileText className="h-4 w-4 mr-1.5 text-primary" />
                  {lang === "ru" ? "A4 Накладная" : "A4 Nakladnoy"}
                </Button>
              </>
            )}
            <Button
              variant={tpl.paperWidth === 58 ? "default" : "outline"}
              size="sm"
              onClick={() => handleThermalPrint(58)}
              className="flex-1 sm:flex-initial"
              title={lang === "ru" ? "Термопринтер 58 мм" : "58mm termo-printer"}
            >
              <Printer className="h-3.5 w-3.5 mr-1" />
              58mm
            </Button>
            <Button
              variant={tpl.paperWidth === 80 ? "default" : "outline"}
              size="sm"
              onClick={() => handleThermalPrint(80)}
              className="flex-1 sm:flex-initial"
              title={lang === "ru" ? "Термочек Xprinter 80 мм" : "80mm Xprinter termo-chek"}
            >
              <Printer className="h-4 w-4 mr-1.5" />
              80mm (Xprinter)
            </Button>
          </div>

          {isNewSaleSuccess && onNewSale ? (
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onNewSale();
              }}
              className="w-full sm:w-auto shrink-0"
            >
              {lang === "ru" ? "Начать новую продажу" : "Yangi savdo boshlash"}
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto shrink-0"
            >
              {lang === "ru" ? "Закрыть" : "Yopish"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
