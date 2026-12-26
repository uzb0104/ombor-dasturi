import { Barcode, Edit, Package, ScanBarcode } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui-kit";
import {
  formatNumber,
  formatPriceBoth,
  formatUnit,
  getEffectiveWholesalePrice,
  getProductUnit,
} from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { Product } from "@/lib/types";

interface ScannedProductDialogProps {
  product: Product | null;
  onOpenChange: (open: boolean) => void;
  usdRate: number;
  isAutoStore: boolean;
  canSeeCost: boolean;
  canEdit?: boolean;
  onEdit?: (id: string) => void;
  branches?: readonly string[];
  branchMap?: Record<string, number>;
  activeBranch?: string;
}

/** Shows instant product stock, prices, image, and branch balances after a barcode scan. */
export function ScannedProductDialog({
  product,
  onOpenChange,
  usdRate,
  isAutoStore,
  canSeeCost,
  canEdit = false,
  onEdit,
  branches = [],
  branchMap,
  activeBranch = "all",
}: ScannedProductDialogProps) {
  const { isRu, tr } = useLocale();
  if (!product) return null;

  const unit = formatUnit(getProductUnit(product), isRu);
  const wholesale = getEffectiveWholesalePrice(product, usdRate);
  const vehicles =
    product.vehicles && product.vehicles.length > 0
      ? product.vehicles
      : product.vehicle
        ? product.vehicle
            .split(/,\s*/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

  return (
    <Dialog open={Boolean(product)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <ScanBarcode className="h-4 w-4" />
            <span>{tr("Skaner orqali topilgan mahsulot", "Товар найден по сканеру")}</span>
          </div>
          <DialogTitle className="text-lg font-bold leading-snug pr-6">{product.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-start gap-3.5">
            {product.image ? (
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border bg-muted/20">
                <img
                  src={product.image}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="grid h-20 w-20 shrink-0 place-items-center rounded-xl border bg-muted/30 text-muted-foreground">
                <Package className="h-8 w-8" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {product.category && (
                  <Badge variant="secondary" className="text-[11px]">
                    {product.category}
                  </Badge>
                )}
                <StatusBadge qty={product.quantity} min={product.minQty} />
              </div>

              {(product.barcode || product.sku) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground font-mono">
                  {product.barcode && (
                    <span className="inline-flex items-center gap-1">
                      <Barcode className="h-3.5 w-3.5 text-primary" />
                      {product.barcode}
                    </span>
                  )}
                  {product.sku && <span>SKU: {product.sku}</span>}
                </div>
              )}

              {isAutoStore && vehicles.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {vehicles.slice(0, 5).map((v) => (
                    <span
                      key={v}
                      className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                    >
                      {v}
                    </span>
                  ))}
                  {vehicles.length > 5 && (
                    <span className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      +{vehicles.length - 5}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] font-medium text-muted-foreground">
                {tr("Ombordagi qoldiq", "Остаток на складе")}
                {activeBranch !== "all" ? ` (${activeBranch})` : ""}
              </div>
              <div className="mt-1 text-lg font-extrabold tabular-nums text-foreground">
                {formatNumber(product.quantity)}{" "}
                <span className="text-xs font-medium text-muted-foreground">{unit}</span>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-primary/5 p-3">
              <div className="text-[11px] font-medium text-muted-foreground">
                {tr("Sotuv narxi", "Цена продажи")}
              </div>
              <div className="mt-1 text-sm font-extrabold tabular-nums text-primary">
                {formatPriceBoth(
                  product.sellPrice,
                  product.sellPriceUsd,
                  usdRate,
                  product.currency,
                )}
              </div>
              {wholesale > 0 && (
                <div className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                  {tr("Optom:", "Опт:")}{" "}
                  {formatPriceBoth(
                    product.attributes?.wholesalePrice || 0,
                    product.attributes?.wholesalePriceUsd,
                    usdRate,
                    product.currency,
                  )}
                </div>
              )}
            </div>
          </div>

          {canSeeCost && (
            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                {tr("Tan narxi (sotib olish):", "Себестоимость (закупка):")}
              </span>
              <span className="font-bold tabular-nums text-foreground">
                {formatPriceBoth(product.buyPrice, product.buyPriceUsd, usdRate, product.currency)}
              </span>
            </div>
          )}

          {branches.length > 1 && branchMap && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr("Filiallar kesimida qoldiq", "Остаток по филиалам")}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {branches.map((br) => {
                  const qty = branchMap[br] || 0;
                  return (
                    <Badge
                      key={br}
                      variant={qty > 0 ? "secondary" : "outline"}
                      className="text-xs font-semibold tabular-nums"
                    >
                      {br}: {formatNumber(qty)} {unit}
                    </Badge>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
            <span className="text-[11px] text-muted-foreground">
              {tr(
                "Yana skanerlab keyingi tovarni ko'rishingiz mumkin",
                "Можно сразу отсканировать следующий товар",
              )}
            </span>
            <div className="flex items-center gap-2 ml-auto">
              {canEdit && onEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const id = product.id;
                    onOpenChange(false);
                    onEdit(id);
                  }}
                >
                  <Edit className="h-3.5 w-3.5 mr-1" />
                  {tr("Tahrirlash", "Редактировать")}
                </Button>
              )}
              <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                {tr("Yopish", "Закрыть")}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
