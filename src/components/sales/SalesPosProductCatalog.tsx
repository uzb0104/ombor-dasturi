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
import { Search, Car, Layers, LayoutList, LayoutGrid, Package, Flame } from "lucide-react";
import { ProductImagePreviewDialog } from "@/components/products/ProductImagePreviewDialog";
import { PosCatalogItemsList } from "./pos/PosCatalogItemsList";
import { getEffectiveSellPrice, getEffectiveWholesalePrice } from "@/lib/constants";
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
              {lang === "ru" ? "Быстрые:" : "Tezkor:"}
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
        ) : (
          <PosCatalogItemsList
            products={filteredProducts}
            viewMode={viewMode}
            isAutoStore={isAutoStore}
            lang={lang}
            usdRate={usdRate}
            priceTier={priceTier}
            reservedByProduct={reservedByProduct}
            cart={cart}
            onAddToCart={addToCart}
            onPreviewProduct={setPreviewProduct}
          />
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
