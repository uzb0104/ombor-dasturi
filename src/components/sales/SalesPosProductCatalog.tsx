import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Car,
  Layers,
  LayoutList,
  LayoutGrid,
  Package,
  Plus,
  Flame,
  ZoomIn,
} from "lucide-react";
import { ProductImagePreviewDialog } from "@/components/products/ProductImagePreviewDialog";
import {
  formatSom,
  getEffectiveSellPrice,
  getEffectiveWholesalePrice,
  getProductUnit,
} from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import type { CartItem } from "./SalesPosView";

interface SalesPosProductCatalogProps {
  search: string;
  setSearch: (s: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSearchKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  selectedVehicle: string;
  setSelectedVehicle: (v: string) => void;
  selectedCategory: string;
  setSelectedCategory: (c: string) => void;
  inStockOnly: boolean;
  setInStockOnly: (v: boolean) => void;
  viewMode: "list" | "grid";
  setViewMode: (m: "list" | "grid") => void;
  vehicleBrands: string[];
  categories: string[];
  filteredProducts: Product[];
  topProducts: Product[];
  usdRate: number;
  priceTier?: "retail" | "wholesale";
  reservedByProduct?: Map<string, number>;
  isFullscreen?: boolean;
  cart: CartItem[];
  addToCart: (p: Product) => void;
}

export function SalesPosProductCatalog({
  search,
  setSearch,
  searchInputRef,
  onSearchKeyDown,
  selectedVehicle,
  setSelectedVehicle,
  selectedCategory,
  setSelectedCategory,
  inStockOnly,
  setInStockOnly,
  viewMode,
  setViewMode,
  vehicleBrands,
  categories,
  filteredProducts,
  topProducts,
  usdRate,
  priceTier = "retail",
  reservedByProduct,
  isFullscreen = false,
  cart,
  addToCart,
}: SalesPosProductCatalogProps) {
  const getDisplayPrice = (p: Product) => {
    const ws = getEffectiveWholesalePrice(p, usdRate);
    const retail = getEffectiveSellPrice(p, usdRate);
    return {
      active: priceTier === "wholesale" && ws > 0 ? ws : retail,
      wholesale: ws,
      retail,
    };
  };
  const { lang } = useLang();
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const simpleMode = useStore((s) => s.simpleMode);
  const businessType = useStore((s) => s.businessType);
  const isAutoStore = businessType === "auto";
  const showVehicleFilter = isAutoStore && vehicleBrands.length > 0 && !simpleMode;
  const paneHeightClass = isFullscreen
    ? "lg:h-[calc(100dvh-6.25rem)]"
    : "lg:h-[calc(100dvh-13.75rem)] lg:min-h-[470px]";

  return (
    <div className={`flex flex-col gap-3 min-w-0 ${paneHeightClass}`}>
      {/* Search & Barcode Header */}
      <Card className="p-3.5 rounded-2xl border-border/70 shadow-sm bg-card/70 backdrop-blur-sm space-y-2.5 shrink-0">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            placeholder={
              lang === "ru"
                ? "F2 · Штрих-код, название, SKU или марка..."
                : "F2 · Shtrix-kod, tovar nomi, SKU yoki brend..."
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onSearchKeyDown}
            className="pl-11 pr-10 h-12 text-sm bg-background/90 rounded-xl border-border/80 focus-visible:ring-primary shadow-inner"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
            >
              ✕
            </button>
          )}
        </div>

        {/* Quick Filters */}
        <div
          className={`grid grid-cols-1 ${showVehicleFilter ? "sm:grid-cols-2" : ""} gap-2.5 pt-1`}
        >
          {showVehicleFilter && (
            <div className="flex items-center gap-1.5 bg-muted/30 px-3 py-1.5 rounded-xl border border-border/60">
              <Car className="h-4 w-4 text-muted-foreground shrink-0" />
              <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
                <SelectTrigger className="h-7 border-0 bg-transparent shadow-none p-0 focus:ring-0 text-xs font-medium">
                  <SelectValue placeholder={lang === "ru" ? "Марка авто" : "Mashina brendi"} />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="all">
                    {lang === "ru" ? "Все автомобили" : "Barcha mashinalar"}
                  </SelectItem>
                  {vehicleBrands.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-muted/30 px-3 py-1.5 rounded-xl border border-border/60">
            <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-7 border-0 bg-transparent shadow-none p-0 focus:ring-0 text-xs font-medium">
                <SelectValue placeholder={lang === "ru" ? "Категория" : "Kategoriya"} />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="all">
                  {lang === "ru" ? "Все категории" : "Barcha kategoriyalar"}
                </SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Fast Tap Top Sellers */}
        {topProducts.length > 0 && !search && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 no-scrollbar">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
              <Flame className="h-3.5 w-3.5" />
              Tezkor:
            </span>
            {topProducts.map((tp) => (
              <button
                key={tp.id}
                type="button"
                onClick={() => addToCart(tp)}
                className="shrink-0 rounded-lg border border-border/70 bg-background/80 hover:border-primary/50 hover:bg-primary/5 px-2 py-1 text-[11px] font-medium transition cursor-pointer"
              >
                {tp.name}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Product Cards / List View */}
      <div className="flex-1 min-h-0 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground px-1 flex-wrap shrink-0">
          <div className="flex items-center gap-2">
            <span>
              {lang === "ru" ? "Найдено:" : "Topildi:"}{" "}
              <strong className="text-foreground">{filteredProducts.length}</strong>{" "}
              {lang === "ru" ? "шт." : "ta"}
            </span>
            <button
              type="button"
              onClick={() => setInStockOnly(!inStockOnly)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                inStockOnly
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40"
                  : "bg-muted/40 text-muted-foreground border-border/60 hover:text-foreground"
              }`}
            >
              {lang === "ru" ? "В наличии" : "Omborda bor"}
            </button>
          </div>

          {/* View Mode Switcher */}
          <div className="flex items-center gap-1 bg-muted/50 p-0.5 rounded-lg border border-border/60">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === "list"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title={lang === "ru" ? "Вид списком" : "Ro'yxat shaklida ko'rish"}
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>{lang === "ru" ? "Список" : "Ro'yxat"}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === "grid"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title={lang === "ru" ? "Вид сеткой" : "Kataklar shaklida ko'rish"}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{lang === "ru" ? "Сетка" : "Kataklar"}</span>
            </button>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <Card className="p-12 text-center border-dashed rounded-2xl">
            <Package className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-50" />
            <h3 className="font-semibold text-sm text-foreground">
              {lang === "ru" ? "Товары не найдены" : "Hech qanday tovar topilmadi"}
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              {lang === "ru"
                ? "Попробуйте изменить поисковый запрос или фильтры."
                : "Qidiruv so'zini yoki filtrlarni o'zgartirib ko'ring."}
            </p>
          </Card>
        ) : viewMode === "list" ? (
          /* ── RO'YXAT (LIST) SHAKLI ── */
          <div className="flex-1 min-h-0 space-y-1.5 overflow-x-hidden lg:overflow-y-auto scrollbar-thin px-0.5 pr-1 pb-2">
            {filteredProducts.map((p) => {
              const inCart = cart.find((item) => item.productId === p.id);
              const isOutOfStock = p.quantity <= 0;

              return (
                <div
                  key={p.id}
                  onClick={() => !isOutOfStock && addToCart(p)}
                  className={`group flex items-center justify-between p-3 rounded-xl border transition-all duration-150 cursor-pointer ${
                    inCart
                      ? "bg-primary/5 border-primary shadow-xs ring-1 ring-primary/20"
                      : "bg-card border-border/70 hover:border-primary/50 hover:bg-muted/30"
                  } ${isOutOfStock ? "opacity-50 cursor-not-allowed bg-muted/20" : ""}`}
                >
                  {/* Left: Product identification */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="shrink-0">
                      {p.image ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewProduct(p);
                          }}
                          title="Rasmni kattalashtirish"
                          className="group/img relative h-16 w-16 rounded-xl overflow-hidden border border-border/80 bg-muted/25 p-0.5 hover:ring-2 hover:ring-primary/50 transition cursor-pointer"
                        >
                          <img
                            src={p.image}
                            alt={p.name}
                            className="h-full w-full object-contain rounded-lg"
                          />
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

                  {/* Right: Warehouse Stock & Price */}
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
                            {getProductUnit(p)}
                            {(reservedByProduct?.get(p.id) || 0) > 0 && (
                              <span className="ml-1 text-amber-600 dark:text-amber-400 font-semibold">
                                · Band: {reservedByProduct!.get(p.id)}
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-xs sm:text-sm text-foreground tabular-nums">
                        {formatSom(getDisplayPrice(p).active)}
                      </span>
                      {getDisplayPrice(p).wholesale > 0 && (
                        <span className="text-[10px] text-primary block tabular-nums">
                          {priceTier === "wholesale"
                            ? `Chakana: ${formatSom(getDisplayPrice(p).retail)}`
                            : `Optom: ${formatSom(getDisplayPrice(p).wholesale)}`}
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
                        addToCart(p);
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
        ) : (
          /* ── KATAKLAR (GRID) SHAKLI ── */
          <div className="flex-1 min-h-0 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 overflow-x-hidden lg:overflow-y-auto scrollbar-thin content-start px-0.5 pr-1 pb-2">
            {filteredProducts.map((p) => {
              const inCart = cart.find((item) => item.productId === p.id);
              const isOutOfStock = p.quantity <= 0;

              return (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={isOutOfStock ? -1 : 0}
                  aria-disabled={isOutOfStock}
                  onClick={() => !isOutOfStock && addToCart(p)}
                  onKeyDown={(e) => {
                    if (!isOutOfStock && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      addToCart(p);
                    }
                  }}
                  className={`group relative text-left p-2.5 sm:p-3.5 rounded-2xl border transition-all duration-200 flex flex-col justify-between min-w-0 ${
                    inCart
                      ? "bg-primary/5 border-primary shadow-sm ring-1 ring-primary/20"
                      : "bg-card border-border/70 hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5"
                  } ${isOutOfStock ? "opacity-50 cursor-not-allowed bg-muted/40" : "cursor-pointer"}`}
                >
                  <div>
                    {p.image && (
                      <div className="relative mb-2.5 h-36 sm:h-40 w-full rounded-xl overflow-hidden border border-border/60 bg-muted/25 p-1">
                        <img
                          src={p.image}
                          alt={p.name}
                          className="h-full w-full object-contain rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewProduct(p);
                          }}
                          title="Rasmni kattalashtirish"
                          className="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-lg bg-background/85 text-foreground border border-border/60 shadow-xs hover:bg-primary hover:text-primary-foreground transition cursor-pointer"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      {isAutoStore ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 font-normal bg-muted/60 truncate max-w-[100px]"
                        >
                          {p.vehicle || "Universal"}
                        </Badge>
                      ) : (
                        <span className="text-[10px] text-muted-foreground truncate">
                          {p.category || getProductUnit(p)}
                        </span>
                      )}
                      {inCart && (
                        <Badge className="h-5 px-1.5 text-[10px] font-bold bg-primary text-primary-foreground">
                          {inCart.qty} {getProductUnit(p)}
                        </Badge>
                      )}
                    </div>

                    <h4 className="font-semibold text-xs text-foreground line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                      {p.name}
                    </h4>

                    {p.barcode && (
                      <p className="text-[10px] text-muted-foreground mt-0.5 font-mono truncate">
                        #{p.barcode}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-border/50 flex items-end justify-between">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        {isOutOfStock ? (
                          <span className="text-destructive font-medium">
                            {lang === "ru" ? "Нет в наличии" : "Tugagan"}
                          </span>
                        ) : (
                          <span>
                            {lang === "ru" ? "Остаток:" : "Qoldiq:"} {p.quantity}{" "}
                            {getProductUnit(p)}
                            {(reservedByProduct?.get(p.id) || 0) > 0 && (
                              <span className="ml-1 text-amber-600 dark:text-amber-400 font-semibold">
                                · Band: {reservedByProduct!.get(p.id)}
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-xs sm:text-sm text-foreground tabular-nums">
                        {formatSom(getDisplayPrice(p).active)}
                      </span>
                      {getDisplayPrice(p).wholesale > 0 && (
                        <span className="text-[10px] text-primary block tabular-nums">
                          {priceTier === "wholesale"
                            ? `Chakana: ${formatSom(getDisplayPrice(p).retail)}`
                            : `Optom: ${formatSom(getDisplayPrice(p).wholesale)}`}
                        </span>
                      )}
                    </div>
                    <div
                      className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                        inCart
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground"
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ProductImagePreviewDialog
        product={previewProduct}
        onOpenChange={(open) => {
          if (!open) setPreviewProduct(null);
        }}
        sellPrice={previewProduct ? getDisplayPrice(previewProduct).active : undefined}
        onAddToCart={addToCart}
      />
    </div>
  );
}
