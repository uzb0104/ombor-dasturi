import React from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatSom } from "@/lib/constants";

interface ProductPriceSectionProps {
  buyCurrency: "UZS" | "USD";
  setBuyCurrency: (v: "UZS" | "USD") => void;
  buyPrice: number;
  buyPriceUsd: number;
  sellPrice: number;
  sellPriceUsd: number;
  wholesalePrice: number;
  wholesalePriceUsd: number;
  onPriceChange: (val: number, isUsd: boolean) => void;
  onSellPriceChange: (val: number, isUsd: boolean) => void;
  onWholesalePriceChange: (val: number, isUsd: boolean) => void;
  usdRate: number;
}

export function ProductPriceSection({
  buyCurrency,
  setBuyCurrency,
  buyPrice,
  buyPriceUsd,
  sellPrice,
  sellPriceUsd,
  wholesalePrice,
  wholesalePriceUsd,
  onPriceChange,
  onSellPriceChange,
  onWholesalePriceChange,
  usdRate,
}: ProductPriceSectionProps) {
  const isUsd = buyCurrency === "USD";
  const retailMarginPct =
    buyPrice > 0 && sellPrice > buyPrice
      ? Math.round(((sellPrice - buyPrice) / buyPrice) * 100)
      : 0;

  return (
    <div className="border rounded-2xl p-4 bg-muted/10 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
          <span className="text-emerald-600 font-bold">$</span>
          <span>Narxlar (Dollar $ va So&apos;m)</span>
        </div>
        <Select value={buyCurrency} onValueChange={(v: "UZS" | "USD") => setBuyCurrency(v)}>
          <SelectTrigger className="w-[130px] h-8 text-xs shrink-0 font-medium">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="USD">Dollar ($)</SelectItem>
            <SelectItem value="UZS">So&apos;m (UZS)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-foreground">Sotib olish (Tan narxi)</Label>
          <Input
            type="number"
            step={isUsd ? "0.01" : "1"}
            min="0"
            value={isUsd ? buyPriceUsd || "" : buyPrice || ""}
            onChange={(e) => {
              const val = Math.max(0, +e.target.value);
              onPriceChange(val, isUsd);
            }}
            placeholder="0"
          />
          {buyPrice > 0 && usdRate > 0 && (
            <div className="text-[11px] text-muted-foreground font-medium">
              {isUsd ? `≈ ${formatSom(buyPrice)}` : `≈ $${buyPriceUsd}`}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-1">
            <Label className="text-xs font-semibold text-foreground">Chakana sotuv</Label>
            {retailMarginPct > 0 && (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                +{retailMarginPct}%
              </span>
            )}
          </div>
          <Input
            type="number"
            step={isUsd ? "0.01" : "1"}
            min="0"
            value={isUsd ? sellPriceUsd || "" : sellPrice || ""}
            onChange={(e) => {
              const val = Math.max(0, +e.target.value);
              onSellPriceChange(val, isUsd);
            }}
            placeholder="0"
          />
          {sellPrice > 0 && usdRate > 0 && (
            <div className="text-[11px] text-muted-foreground font-medium">
              {isUsd ? `≈ ${formatSom(sellPrice)}` : `≈ $${sellPriceUsd}`}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-foreground">
            Optom narx <span className="text-muted-foreground font-normal">(ixtiyoriy)</span>
          </Label>
          <Input
            type="number"
            step={isUsd ? "0.01" : "1"}
            min="0"
            value={isUsd ? wholesalePriceUsd || "" : wholesalePrice || ""}
            onChange={(e) => {
              const val = Math.max(0, +e.target.value);
              onWholesalePriceChange(val, isUsd);
            }}
            placeholder="Chakana bilan bir xil"
          />
          {wholesalePrice > 0 && usdRate > 0 && (
            <div className="text-[11px] text-muted-foreground font-medium">
              {isUsd ? `≈ ${formatSom(wholesalePrice)}` : `≈ $${wholesalePriceUsd}`}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
