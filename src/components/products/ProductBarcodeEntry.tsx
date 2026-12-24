import type { RefObject } from "react";
import { Hand, ScanBarcode, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/types";
import { generateInternalBarcode } from "./product-form-helpers";

interface ProductBarcodeEntryProps {
  entryMode: "scanner" | "manual";
  onSelectScanner: () => void;
  onSelectManual: () => void;
  barcode: string;
  sku: string;
  onBarcodeChange: (val: string) => void;
  onSkuChange: (val: string) => void;
  barcodeInputRef: RefObject<HTMLInputElement | null>;
  nameInputRef: RefObject<HTMLInputElement | null>;
  barcodeMatch: Product | null;
  onApplyMatch: (match: Product) => void;
}

export function ProductBarcodeEntry({
  entryMode,
  onSelectScanner,
  onSelectManual,
  barcode,
  sku,
  onBarcodeChange,
  onSkuChange,
  barcodeInputRef,
  nameInputRef,
  barcodeMatch,
  onApplyMatch,
}: ProductBarcodeEntryProps) {
  const isAutoStore = useStore((s) => s.businessType) === "auto";
  return (
    <div className="rounded-xl border border-border/70 bg-muted/25 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Kiritish usuli
        </span>
        <div className="inline-flex rounded-lg border border-border/70 bg-background p-0.5">
          <button
            type="button"
            onClick={onSelectScanner}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer",
              entryMode === "scanner"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <ScanBarcode className="h-3.5 w-3.5" />
            Skaner (Shtrix-kod)
          </button>
          <button
            type="button"
            onClick={onSelectManual}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer",
              entryMode === "manual"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Hand className="h-3.5 w-3.5" />
            Shtrix-kodsiz (Ruchnoy)
          </button>
        </div>
      </div>

      {entryMode === "scanner" ? (
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
          <div className="relative">
            <ScanBarcode className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary" />
            <Input
              ref={barcodeInputRef}
              value={barcode}
              onChange={(e) => onBarcodeChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (barcodeMatch) {
                    onApplyMatch(barcodeMatch);
                  } else if (barcode.trim()) {
                    nameInputRef.current?.focus();
                  }
                }
              }}
              placeholder="Skaner bilan urib kiriting yoki qo'lda yozing..."
              className="pl-9 font-mono text-xs sm:text-sm"
            />
          </div>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onBarcodeChange(generateInternalBarcode())}
              className="h-9 text-xs gap-1"
              title="Tovar uchun avtomatik ichki shtrix-kod yaratish"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Kod yaratish
            </Button>
            <Input
              value={sku}
              onChange={(e) => onSkuChange(e.target.value)}
              placeholder="SKU / Artikul"
              className="w-28 h-9 text-xs font-mono"
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            {isAutoStore
              ? "Shtrix-kod talab qilinmaydi — tovar nomi va mashina rusumi bo'yicha qo'lda kiritiladi."
              : "Shtrix-kod talab qilinmaydi — tovar nomi va kategoriya bo'yicha qo'lda kiritiladi."}
          </p>
          <Input
            value={sku}
            onChange={(e) => onSkuChange(e.target.value)}
            placeholder="Artikul / SKU (ixtiyoriy)"
            className="w-44 h-8 text-xs font-mono"
          />
        </div>
      )}

      {barcodeMatch && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs">
          <span>
            Bu shtrix-kod bazada bor: <strong>{barcodeMatch.name}</strong> (Qoldiq:{" "}
            <strong>{barcodeMatch.quantity} ta</strong>)
          </span>
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={() => onApplyMatch(barcodeMatch)}
            className="h-7 text-xs"
          >
            Tovarni yuklash
          </Button>
        </div>
      )}
    </div>
  );
}
