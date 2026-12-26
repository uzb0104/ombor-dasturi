import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatSom, type StoreBusinessType } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { buildQrDataUrl } from "@/lib/qr-svg";
import type { ReceiptTemplate } from "@/lib/types";

export function ReceiptLivePreview({
  draft,
  storeName,
  branchName,
  sellerName,
  businessType = "auto",
}: {
  draft: ReceiptTemplate;
  storeName?: string;
  branchName?: string | null;
  sellerName?: string;
  businessType?: StoreBusinessType;
}) {
  const { tr } = useLocale();
  const sampleItems =
    businessType === "construction"
      ? [
          {
            name: tr("Sement M400 (50 kg)", "Цемент М400 (50 кг)"),
            qtyLabel: `10 × ${formatSom(46000)}`,
            total: formatSom(460000),
          },
          {
            name: tr("Kabel VVGng 3x2.5", "Кабель ВВГнг 3x2.5"),
            qtyLabel: `10 × ${formatSom(14000)}`,
            total: formatSom(140000),
          },
        ]
      : businessType === "general"
        ? [
            {
              name: tr("Namuna mahsulot 1", "Пример товара 1"),
              qtyLabel: `1 × ${formatSom(430000)}`,
              total: formatSom(430000),
            },
            {
              name: tr("Namuna mahsulot 2", "Пример товара 2"),
              qtyLabel: `2 × ${formatSom(85000)}`,
              total: formatSom(170000),
            },
          ]
        : [
            {
              name: "Castrol EDGE 5W-30 (4L)",
              qtyLabel: `1 × ${formatSom(430000)}`,
              total: formatSom(430000),
            },
            {
              name: tr("Moy filtri MANN W712/95", "Масляный фильтр MANN W712/95"),
              qtyLabel: `2 × ${formatSom(85000)}`,
              total: formatSom(170000),
            },
          ];
  const storeTitle = draft.headerTitle.trim() || storeName || "AvtoStock";
  const fontClass =
    draft.fontFamily === "mono"
      ? "font-mono"
      : draft.fontFamily === "serif"
        ? "font-serif"
        : "font-sans";
  const headerAlignClass =
    draft.headerAlign === "left"
      ? "text-left"
      : draft.headerAlign === "right"
        ? "text-right"
        : "text-center";
  const footerAlignClass =
    draft.footerAlign === "left"
      ? "text-left"
      : draft.footerAlign === "right"
        ? "text-right"
        : "text-center";
  const titleSizeClass =
    draft.headerSize === "sm"
      ? "text-sm"
      : draft.headerSize === "md"
        ? "text-base"
        : draft.headerSize === "xl"
          ? "text-xl"
          : "text-lg";

  const bodyFontStyle = { fontSize: `${draft.bodyFontSize}px` };
  const numberFontStyle = { fontSize: `${draft.numberFontSize}px` };
  const numberWeightClass = draft.numbersBold ? "font-bold" : "font-medium";
  const qrSizePx = draft.qrSize === "sm" ? 84 : draft.qrSize === "lg" ? 136 : 108;
  const qrPreviewPayload =
    draft.qrText.trim() ||
    `${storeTitle} | ${tr("Chek", "Чек")} #20260042 | ${tr("580,000 so'm", "580,000 сум")} | 21/12/2026`;
  const qrPreviewUrl = useMemo(
    () => (draft.showQrCode ? buildQrDataUrl(qrPreviewPayload, qrSizePx) : ""),
    [draft.showQrCode, qrPreviewPayload, qrSizePx],
  );

  return (
    <div className="xl:col-span-5 xl:sticky xl:top-4">
      <Card className="p-5 rounded-2xl bg-muted/30">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="font-semibold text-sm">{tr("Jonli ko'rinish", "Предпросмотр")}</h4>
            <p className="text-[11px] text-muted-foreground">
              {tr("Namuna chek", "Образец чека")} ({draft.paperWidth} {tr("mm", "мм")})
            </p>
          </div>
          <Badge variant="outline" className="text-[11px]">
            {draft.paperWidth} {tr("mm", "мм")} • {draft.fontFamily}
          </Badge>
        </div>

        <div className="flex justify-center py-2">
          <div
            style={bodyFontStyle}
            className={`bg-white text-zinc-900 rounded-md border border-zinc-200 shadow-lg p-5 space-y-3 transition-all ${fontClass} ${
              draft.paperWidth === 58 ? "w-[255px]" : "w-full max-w-[340px]"
            }`}
          >
            <div
              className={`space-y-1 border-b border-dashed border-zinc-300 pb-3 ${headerAlignClass} ${
                draft.headerItalic ? "italic" : ""
              }`}
            >
              <div
                className={`${titleSizeClass} ${
                  draft.headerBold ? "font-black" : "font-semibold"
                } uppercase tracking-tight`}
              >
                {storeTitle}
              </div>
              {draft.headerSubtitle.trim() && (
                <div className="text-zinc-600">{draft.headerSubtitle.trim()}</div>
              )}
              {draft.showBranch && (
                <div className="text-zinc-500">
                  {branchName || tr("Asosiy filial", "Основной филиал")}
                </div>
              )}
              {draft.address.trim() && <div className="text-zinc-600">{draft.address.trim()}</div>}
              {draft.phone.trim() && (
                <div className="text-zinc-600 tabular-nums">{draft.phone.trim()}</div>
              )}
              {draft.socialText.trim() && (
                <div className="text-zinc-600">{draft.socialText.trim()}</div>
              )}
              <div className="text-zinc-500 pt-1">
                {tr("Chek", "Чек")} #20260042 • 21/12/2026 14:35
              </div>
            </div>

            {(draft.showCustomer || draft.showSeller) && (
              <div className="space-y-0.5 border-b border-dashed border-zinc-300 pb-2.5">
                {draft.showCustomer && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">{tr("Mijoz:", "Клиент:")}</span>
                      <span className="font-medium">{tr("Alisher Karimov", "Алишер Каримов")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">{tr("Tel:", "Тел:")}</span>
                      <span style={numberFontStyle} className="tabular-nums">
                        +998 90 123 45 67
                      </span>
                    </div>
                  </>
                )}
                {draft.showSeller && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{tr("Kassir:", "Кассир:")}</span>
                    <span>{sellerName || tr("Kassir", "Кассир")}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-zinc-500">{tr("To'lov:", "Оплата:")}</span>
                  <span className="font-bold">{tr("Naqd", "Наличные")}</span>
                </div>
              </div>
            )}

            <div className="space-y-2 border-b border-dashed border-zinc-300 pb-2.5">
              {sampleItems.map((it) => (
                <div key={it.name}>
                  <div className="font-semibold">{it.name}</div>
                  <div className="flex justify-between text-zinc-700">
                    <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                      {it.qtyLabel}
                    </span>
                    <span
                      style={numberFontStyle}
                      className={`tabular-nums text-zinc-900 ${numberWeightClass}`}
                    >
                      {it.total}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-zinc-600">
                <span>{tr("Summa:", "Сумма:")}</span>
                <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                  {formatSom(600000)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>{tr("Chegirma:", "Скидка:")}</span>
                <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                  -{formatSom(20000)}
                </span>
              </div>
              <div
                style={{ fontSize: `${Math.max(draft.numberFontSize + 2, 14)}px` }}
                className="flex justify-between font-black pt-1 border-t border-zinc-300"
              >
                <span>{tr("JAMI:", "ИТОГО:")}</span>
                <span className="tabular-nums">{formatSom(580000)}</span>
              </div>
              {draft.showChange && (
                <div className="pt-1 space-y-0.5 text-zinc-600">
                  <div className="flex justify-between">
                    <span>{tr("Qabul qilindi:", "Получено:")}</span>
                    <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                      {formatSom(600000)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-zinc-900">
                    <span>{tr("Qaytim:", "Сдача:")}</span>
                    <span style={numberFontStyle} className="tabular-nums font-bold">
                      {formatSom(20000)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {draft.showQrCode && qrPreviewUrl && (
              <div className="pt-2.5 border-t border-dashed border-zinc-300 flex flex-col items-center gap-1">
                <img
                  src={qrPreviewUrl}
                  alt={tr("Chek QR kodi", "QR-код чека")}
                  width={qrSizePx}
                  height={qrSizePx}
                  className="rounded border border-zinc-200 bg-white p-0.5"
                />
                {draft.qrLabel.trim() && (
                  <div className="text-zinc-600 text-center">{draft.qrLabel.trim()}</div>
                )}
              </div>
            )}

            <div
              className={`pt-2.5 border-t border-dashed border-zinc-300 text-zinc-600 space-y-0.5 ${footerAlignClass} ${
                draft.footerItalic ? "italic" : ""
              }`}
            >
              {draft.footerTitle.trim() && (
                <div className={draft.footerBold ? "font-bold text-zinc-900" : "font-normal"}>
                  {draft.footerTitle.trim()}
                </div>
              )}
              {draft.footerNote.trim() && <div>{draft.footerNote.trim()}</div>}
              {draft.extraNote.trim() && (
                <div className="whitespace-pre-line pt-0.5">{draft.extraNote.trim()}</div>
              )}
              {draft.showBrandFooter && (
                <div className="text-[9px] text-zinc-400 pt-1">AvtoStock POS</div>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
