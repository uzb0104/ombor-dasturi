import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatSom, type StoreBusinessType } from "@/lib/constants";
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
  const sampleItems =
    businessType === "construction"
      ? [
          { name: "Sement M400 (50 kg)", qtyLabel: "10 × 46,000 so'm", total: "460,000 so'm" },
          { name: "Kabel VVGng 3x2.5", qtyLabel: "10 × 14,000 so'm", total: "140,000 so'm" },
        ]
      : businessType === "general"
        ? [
            { name: "Namuna mahsulot 1", qtyLabel: "1 × 430,000 so'm", total: "430,000 so'm" },
            { name: "Namuna mahsulot 2", qtyLabel: "2 × 85,000 so'm", total: "170,000 so'm" },
          ]
        : [
            {
              name: "Castrol EDGE 5W-30 (4L)",
              qtyLabel: "1 × 430,000 so'm",
              total: "430,000 so'm",
            },
            { name: "Moy filtri MANN W712/95", qtyLabel: "2 × 85,000 so'm", total: "170,000 so'm" },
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
    draft.qrText.trim() || `${storeTitle} | Chek #20260042 | 580,000 so'm | 21/12/2026`;
  const qrPreviewUrl = useMemo(
    () => (draft.showQrCode ? buildQrDataUrl(qrPreviewPayload, qrSizePx) : ""),
    [draft.showQrCode, qrPreviewPayload, qrSizePx],
  );

  return (
    <div className="xl:col-span-5 xl:sticky xl:top-4">
      <Card className="p-5 rounded-2xl bg-muted/30">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="font-semibold text-sm">Jonli ko&apos;rinish</h4>
            <p className="text-[11px] text-muted-foreground">Namuna chek ({draft.paperWidth} mm)</p>
          </div>
          <Badge variant="outline" className="text-[11px]">
            {draft.paperWidth} mm • {draft.fontFamily}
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
                <div className="text-zinc-500">{branchName || "Asosiy filial"}</div>
              )}
              {draft.address.trim() && <div className="text-zinc-600">{draft.address.trim()}</div>}
              {draft.phone.trim() && (
                <div className="text-zinc-600 tabular-nums">{draft.phone.trim()}</div>
              )}
              {draft.socialText.trim() && (
                <div className="text-zinc-600">{draft.socialText.trim()}</div>
              )}
              <div className="text-zinc-500 pt-1">Chek #20260042 • 21/12/2026 14:35</div>
            </div>

            {(draft.showCustomer || draft.showSeller) && (
              <div className="space-y-0.5 border-b border-dashed border-zinc-300 pb-2.5">
                {draft.showCustomer && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Mijoz:</span>
                      <span className="font-medium">Alisher Karimov</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Tel:</span>
                      <span style={numberFontStyle} className="tabular-nums">
                        +998 90 123 45 67
                      </span>
                    </div>
                  </>
                )}
                {draft.showSeller && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Kassir:</span>
                    <span>{sellerName || "Kassir"}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-zinc-500">To&apos;lov:</span>
                  <span className="font-bold">Naqd</span>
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
                <span>Summa:</span>
                <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                  {formatSom(600000)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Chegirma:</span>
                <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                  -{formatSom(20000)}
                </span>
              </div>
              <div
                style={{ fontSize: `${Math.max(draft.numberFontSize + 2, 14)}px` }}
                className="flex justify-between font-black pt-1 border-t border-zinc-300"
              >
                <span>JAMI:</span>
                <span className="tabular-nums">{formatSom(580000)}</span>
              </div>
              {draft.showChange && (
                <div className="pt-1 space-y-0.5 text-zinc-600">
                  <div className="flex justify-between">
                    <span>Qabul qilindi:</span>
                    <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                      {formatSom(600000)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-zinc-900">
                    <span>Qaytim:</span>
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
                  alt="Chek QR kodi"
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
