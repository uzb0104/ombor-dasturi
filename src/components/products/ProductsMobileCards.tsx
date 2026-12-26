import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui-kit";
import { Edit, Package, Trash2 } from "lucide-react";
import { formatPriceBoth, formatUnit, getProductUnit } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { Product } from "@/lib/types";

interface ProductsMobileCardsProps {
  products: Product[];
  usdRate: number;
  isAutoStore: boolean;
  canManage: boolean;
  canSeeCost: boolean;
  emptyLabel: string;
  onPreview: (p: Product) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string, name: string) => void;
}

/** Renders touch-friendly mobile product cards on small screens. */
export function ProductsMobileCards({
  products,
  usdRate,
  isAutoStore,
  canManage,
  canSeeCost,
  emptyLabel,
  onPreview,
  onEdit,
  onDelete,
}: ProductsMobileCardsProps) {
  const { isRu, tr } = useLocale();
  return (
    <div className="md:hidden space-y-2.5">
      {products.length === 0 ? (
        <div className="rounded-xl border border-border/60 py-10 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </div>
      ) : (
        products.map((p) => {
          const vehicles =
            p.vehicles && p.vehicles.length > 0
              ? p.vehicles
              : p.vehicle
                ? p.vehicle
                    .split(/,\s*/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                : [];
          return (
            <div
              key={p.id}
              className="rounded-2xl border border-border/70 bg-card/80 p-3 space-y-2.5 shadow-xs"
            >
              <div className="flex items-start gap-3">
                {p.image ? (
                  <button
                    type="button"
                    onClick={() => onPreview(p)}
                    className="relative h-14 w-14 rounded-xl overflow-hidden border border-border/80 bg-muted/25 p-0.5 shrink-0"
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      className="h-full w-full object-contain rounded-lg"
                    />
                  </button>
                ) : (
                  <div className="h-14 w-14 rounded-xl bg-muted/60 grid place-items-center shrink-0">
                    <Package className="h-5 w-5 text-muted-foreground" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-sm leading-snug text-foreground line-clamp-2">
                      {p.name}
                    </div>
                    <StatusBadge qty={p.quantity} min={p.minQty} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                    {p.category && (
                      <span className="rounded bg-muted px-1.5 py-0.5 font-medium">
                        {p.category}
                      </span>
                    )}
                    {isAutoStore &&
                      vehicles.slice(0, 2).map((v) => (
                        <span
                          key={v}
                          className="rounded bg-primary/10 text-primary px-1.5 py-0.5 font-medium"
                        >
                          {v}
                        </span>
                      ))}
                    {isAutoStore && vehicles.length > 2 && (
                      <span className="text-[10px] font-semibold text-primary">
                        +{vehicles.length - 2}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2">
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-foreground tabular-nums">
                    {formatPriceBoth(p.sellPrice, p.sellPriceUsd, usdRate, p.currency)}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {tr("Qoldiq:", "Остаток:")}{" "}
                      <strong className="text-foreground">{p.quantity}</strong>{" "}
                      {formatUnit(getProductUnit(p), isRu)}
                    </span>
                    {canSeeCost && (
                      <span>
                        {tr("Tan:", "Закуп:")}{" "}
                        {formatPriceBoth(p.buyPrice, p.buyPriceUsd, usdRate, p.currency)}
                      </span>
                    )}
                  </div>
                </div>

                {canManage && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-lg"
                      onClick={() => onEdit(p.id)}
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10"
                      onClick={() => onDelete(p.id, p.name)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
