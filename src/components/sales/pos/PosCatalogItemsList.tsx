import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Package, Plus, ZoomIn } from "lucide-react";
import {
  formatSom,
  formatUnit,
  getEffectiveSellPrice,
  getEffectiveWholesalePrice,
  getProductUnit,
} from "@/lib/constants";
import type { Product } from "@/lib/types";
import type { CartItem } from "../SalesPosView";

interface PosCatalogItemsListProps {
  products: Product[];
  viewMode: "list" | "grid";
  isAutoStore: boolean;
  lang: "uz" | "ru" | "uz_cyr";
  usdRate: number;
  priceTier: "retail" | "wholesale";
  reservedByProduct?: Map<string, number>;
  cart: CartItem[];
  onAddToCart: (p: Product) => void;
  onPreviewProduct: (p: Product) => void;
}

/** Renders POS catalog items in either compact list rows or large-photo grid cards. */
export function PosCatalogItemsList({
  products,
  viewMode,
  isAutoStore,
  lang,
  usdRate,
  priceTier,
  reservedByProduct,
  cart,
  onAddToCart,
  onPreviewProduct,
}: PosCatalogItemsListProps) {
  const getDisplayPrice = (p: Product) => {
    const ws = getEffectiveWholesalePrice(p, usdRate);
    const retail = getEffectiveSellPrice(p, usdRate);
    return {
      active: priceTier === "wholesale" && ws > 0 ? ws : retail,
      wholesale: ws,
      retail,
    };
  };

  if (viewMode === "list") {
    return (
      <div className="flex-1 min-h-0 overflow-x-hidden lg:overflow-y-auto scrollbar-thin px-0.5 pr-1 pb-2">
        <div className="space-y-1.5">
          {products.map((p) => {
            const inCart = cart.find((item) => item.productId === p.id);
            const isOutOfStock = p.quantity <= 0;
            const display = getDisplayPrice(p);

            return (
              <div
                key={p.id}
                onClick={() => !isOutOfStock && onAddToCart(p)}
                className={`group flex items-center justify-between p-3 rounded-xl border transition-all duration-150 cursor-pointer ${
                  inCart
                    ? "bg-primary/5 border-primary shadow-xs ring-1 ring-primary/20"
                    : "bg-card border-border/70 hover:border-primary/50 hover:bg-muted/30"
                } ${isOutOfStock ? "opacity-50 cursor-not-allowed bg-muted/20" : ""}`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="shrink-0">
                    {p.image ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPreviewProduct(p);
                        }}
                        title={lang === "ru" ? "Увеличить фото" : "Rasmni kattalashtirish"}
                        className="group/img relative h-16 w-16 sm:h-20 sm:w-20 rounded-xl overflow-hidden border border-border/80 bg-muted/25 hover:ring-2 hover:ring-primary/50 transition cursor-pointer"
                      >
                        <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                        {inCart && (
                          <span className="absolute top-1 left-1 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground shadow-xs">
                            {inCart.qty}x
                          </span>
                        )}
                        <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-md bg-background/85 text-foreground shadow-xs opacity-80 group-hover/img:opacity-100 transition">
                          <ZoomIn className="h-3 w-3" />
                        </span>
                      </button>
                    ) : (
                      <div
                        className={`h-14 w-14 rounded-xl flex items-center justify-center font-bold text-xs transition-colors ${
                          inCart
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
                        }`}
                      >
                        {inCart ? `${inCart.qty}x` : <Package className="h-5 w-5" />}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      {isAutoStore && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 font-medium bg-muted/60 shrink-0 max-w-[140px] truncate"
                        >
                          {p.vehicle || "Universal"}
                        </Badge>
                      )}
                      {p.category && (
                        <span className="text-[11px] text-muted-foreground truncate">
                          {p.category}
                        </span>
                      )}
                      {p.barcode && (
                        <span className="text-[10px] font-mono text-muted-foreground/70 hidden md:inline truncate max-w-[120px]">
                          #{p.barcode}
                        </span>
                      )}
                    </div>
                    <h4 className="font-semibold text-xs sm:text-sm text-foreground truncate mt-0.5 group-hover:text-primary transition-colors">
                      {p.name}
                    </h4>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-2 sm:ml-3">
                  <div className="text-right">
                    <span className="text-[11px] text-muted-foreground block">
                      {isOutOfStock ? (
                        <span className="text-destructive font-semibold">
                          {lang === "ru" ? "Нет в наличии" : "Tugagan"}
                        </span>
                      ) : (
                        <span>
                          {lang === "ru" ? "Остаток:" : "Qoldiq:"}{" "}
                          <strong className="text-foreground">{p.quantity}</strong>{" "}
                          {formatUnit(getProductUnit(p), lang === "ru")}
                          {(reservedByProduct?.get(p.id) || 0) > 0 && (
                            <span className="ml-1 text-amber-600 dark:text-amber-400 font-semibold">
                              · {lang === "ru" ? "Бронь:" : "Band:"} {reservedByProduct!.get(p.id)}
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                    <span className="font-bold text-xs sm:text-sm text-foreground tabular-nums">
                      {formatSom(display.active)}
                    </span>
                    {display.wholesale > 0 && (
                      <span className="text-[10px] text-primary block tabular-nums">
                        {priceTier === "wholesale"
                          ? `${lang === "ru" ? "Розн." : "Chakana"}: ${formatSom(display.retail)}`
                          : `${lang === "ru" ? "Опт" : "Optom"}: ${formatSom(display.wholesale)}`}
                      </span>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="icon"
                    variant={inCart ? "default" : "outline"}
                    disabled={isOutOfStock}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddToCart(p);
                    }}
                    className="h-8 w-8 rounded-lg shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-x-hidden lg:overflow-y-auto scrollbar-thin px-0.5 pr-1 pb-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
        {products.map((p) => {
          const inCart = cart.find((item) => item.productId === p.id);
          const isOutOfStock = p.quantity <= 0;
          const display = getDisplayPrice(p);
          const unitLabel = formatUnit(getProductUnit(p), lang === "ru");

          return (
            <div
              key={p.id}
              role="button"
              tabIndex={isOutOfStock ? -1 : 0}
              aria-disabled={isOutOfStock}
              onClick={() => !isOutOfStock && onAddToCart(p)}
              onKeyDown={(e) => {
                if (!isOutOfStock && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onAddToCart(p);
                }
              }}
              className={`group relative text-left rounded-2xl border overflow-hidden transition-all duration-200 flex flex-col min-w-0 ${
                inCart
                  ? "bg-primary/5 border-primary shadow-md ring-2 ring-primary/25"
                  : "bg-card border-border/75 hover:border-primary/55 hover:shadow-lg hover:-translate-y-0.5"
              } ${isOutOfStock ? "opacity-50 cursor-not-allowed bg-muted/40" : "cursor-pointer"}`}
            >
              {/* Large Restaurant/Cafe POS Top Photo */}
              <div className="relative shrink-0 h-36 sm:h-40 w-full overflow-hidden bg-muted/35 border-b border-border/50">
                {p.image ? (
                  <img
                    src={p.image}
                    alt={p.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-muted/60 to-muted/20">
                    <Package className="h-11 w-11 text-muted-foreground/35" />
                  </div>
                )}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

                {inCart && (
                  <Badge className="absolute top-2 left-2 h-6 px-2 text-xs font-extrabold bg-primary text-primary-foreground shadow-md">
                    {inCart.qty} {unitLabel}
                  </Badge>
                )}

                {p.image && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPreviewProduct(p);
                    }}
                    title={lang === "ru" ? "Увеличить фото" : "Rasmni kattalashtirish"}
                    className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-xl bg-background/85 backdrop-blur-sm text-foreground border border-border/60 shadow-sm hover:bg-primary hover:text-primary-foreground transition cursor-pointer"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                )}

                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                      isOutOfStock
                        ? "bg-destructive/90 text-destructive-foreground"
                        : "bg-slate-950/75 text-white"
                    }`}
                  >
                    {isOutOfStock
                      ? lang === "ru"
                        ? "Нет"
                        : "Tugagan"
                      : `${p.quantity} ${unitLabel}`}
                    {(reservedByProduct?.get(p.id) || 0) > 0 && !isOutOfStock && (
                      <span className="ml-1 text-amber-300">
                        · {lang === "ru" ? "Бронь:" : "Band:"} {reservedByProduct!.get(p.id)}
                      </span>
                    )}
                  </span>
                  {isAutoStore && p.vehicle && (
                    <span className="truncate max-w-[95px] rounded-md bg-slate-950/70 backdrop-blur-md px-1.5 py-0.5 text-[10px] font-medium text-slate-100">
                      {p.vehicle}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom Tile Body */}
              <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                <div>
                  <h4 className="font-bold text-xs sm:text-sm text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                    {p.name}
                  </h4>
                  {p.category && (
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                      {p.category}
                    </p>
                  )}
                </div>

                <div className="flex items-end justify-between gap-2 pt-1.5 border-t border-border/50">
                  <div className="min-w-0">
                    <span className="font-black text-sm sm:text-base text-primary tabular-nums block truncate">
                      {formatSom(display.active)}
                    </span>
                    {display.wholesale > 0 && (
                      <span className="text-[10px] text-muted-foreground block tabular-nums truncate">
                        {priceTier === "wholesale"
                          ? `${lang === "ru" ? "Розн." : "Chakana"}: ${formatSom(display.retail)}`
                          : `${lang === "ru" ? "Опт" : "Optom"}: ${formatSom(display.wholesale)}`}
                      </span>
                    )}
                  </div>
                  <div
                    className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      inCart
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-muted text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground"
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
