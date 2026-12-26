import type { RefObject } from "react";
import { Hand, ScanBarcode, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { useLocale } from "@/lib/i18n";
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
  const { tr } = useLocale();
  const isAutoStore = useStore((s) => s.businessType) === "auto";
  return (
    <div className="rounded-xl border border-border/70 bg-muted/25 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          {tr("Kiritish usuli", "Способ ввода")}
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
            {tr("Skaner (Shtrix-kod)", "Сканер (Штрих-код)")}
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
            {tr("Shtrix-kodsiz (Ruchnoy)", "Без штрих-кода (Вручную)")}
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
              placeholder={tr(
                "Skaner bilan urib kiriting yoki qo'lda yozing...",
                "Отсканируйте или введите вручную...",
              )}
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
              title={tr(
                "Tovar uchun avtomatik ichki shtrix-kod yaratish",
                "Создать внутренний штрих-код автоматически",
              )}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {tr("Kod yaratish", "Создать код")}
            </Button>
            <Input
              value={sku}
              onChange={(e) => onSkuChange(e.target.value)}
              placeholder={tr("SKU / Artikul", "SKU / Артикул")}
              className="w-28 h-9 text-xs font-mono"
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            {isAutoStore
              ? tr(
                  "Shtrix-kod talab qilinmaydi — tovar nomi va mashina rusumi bo'yicha qo'lda kiritiladi.",
                  "Штрих-код не требуется — товар вводится по названию и марке авто.",
                )
              : tr(
                  "Shtrix-kod talab qilinmaydi — tovar nomi va kategoriya bo'yicha qo'lda kiritiladi.",
                  "Штрих-код не требуется — товар вводится по названию и категории.",
                )}
          </p>
          <Input
            value={sku}
            onChange={(e) => onSkuChange(e.target.value)}
            placeholder={tr("Artikul / SKU (ixtiyoriy)", "Артикул / SKU (необяз.)")}
            className="w-44 h-8 text-xs font-mono"
          />
        </div>
      )}

      {barcodeMatch && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs">
          <span>
            {tr("Bu shtrix-kod bazada bor:", "Этот штрих-код уже есть в базе:")}{" "}
            <strong>{barcodeMatch.name}</strong> ({tr("Qoldiq:", "Остаток:")}{" "}
            <strong>
              {barcodeMatch.quantity} {tr("ta", "шт.")}
            </strong>
            )
          </span>
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={() => onApplyMatch(barcodeMatch)}
            className="h-7 text-xs"
          >
            {tr("Tovarni yuklash", "Загрузить товар")}
          </Button>
        </div>
      )}
    </div>
  );
}
