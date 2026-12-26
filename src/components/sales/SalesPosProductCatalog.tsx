import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Search,
  Car,
  Layers,
  LayoutList,
  LayoutGrid,
  Package,
  Flame,
  ChevronDown,
  X,
} from "lucide-react";
import { ProductImagePreviewDialog } from "@/components/products/ProductImagePreviewDialog";
import { PosCatalogItemsList } from "./pos/PosCatalogItemsList";
import { PosFilterGridOverlay } from "./pos/PosFilterGridOverlay";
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
  const [openFilter, setOpenFilter] = useState<"vehicle" | "category" | null>(null);
  const filterCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openFilter) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (filterCardRef.current && !filterCardRef.current.contains(e.target as Node)) {
        setOpenFilter(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [openFilter]);

  const simpleMode = useStore((s) => s.simpleMode);
  const businessType = useStore((s) => s.businessType);
  const isAutoStore = businessType === "auto";
  const showVehicleFilter = isAutoStore && vehicleBrands.length > 0 && !simpleMode;
  const paneHeightClass = isFullscreen ? "lg:h-[calc(100dvh-3rem)]" : "lg:h-full lg:min-h-0";

  const allVehiclesLabel = lang === "ru" ? "Все автомобили" : "Barcha mashinalar";
  const allCategoriesLabel = lang === "ru" ? "Все категории" : "Barcha kategoriyalar";

  const filterPanels = [
    ...(showVehicleFilter
      ? [
          {
            key: "vehicle" as const,
            icon: Car,
            value: selectedVehicle,
            setValue: setSelectedVehicle,
            allLabel: allVehiclesLabel,
            title: lang === "ru" ? "Все автомобили" : "Mashinalar ro'yxati",
            searchPlaceholder: lang === "ru" ? "Поиск марки..." : "Mashina qidirish...",
            emptyLabel: lang === "ru" ? "Автомобили не найдены" : "Mashina topilmadi",
            options: vehicleBrands,
          },
        ]
      : []),
    {
      key: "category" as const,
      icon: Layers,
      value: selectedCategory,
      setValue: setSelectedCategory,
      allLabel: allCategoriesLabel,
      title: lang === "ru" ? "Все категории" : "Kategoriyalar ro'yxati",
      searchPlaceholder: lang === "ru" ? "Поиск категории..." : "Kategoriya qidirish...",
      emptyLabel: lang === "ru" ? "Категории не найдены" : "Kategoriya topilmadi",
      options: categories,
    },
  ];
  const activePanel = filterPanels.find((p) => p.key === openFilter) ?? null;

  return (
    <div className={`flex flex-col gap-2 min-w-0 ${paneHeightClass}`}>
      {/* Search & Barcode Header */}
      <Card
        ref={filterCardRef}
        className="relative z-30 p-2.5 rounded-xl border-border/70 shadow-sm bg-card/70 backdrop-blur-sm space-y-1.5 shrink-0"
      >
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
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
            className="pl-9 pr-8 h-9 text-xs sm:text-sm bg-background/90 rounded-lg border-border/80 focus-visible:ring-primary shadow-inner"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
            >
              ✕
            </button>
          )}
        </div>

        {/* Quick Visual Grid Filters */}
        <div className={`grid grid-cols-1 ${showVehicleFilter ? "sm:grid-cols-2" : ""} gap-2`}>
          {filterPanels.map((panel) => {
            const Icon = panel.icon;
            const isOpen = openFilter === panel.key;
            const isFiltered = panel.value !== "all";
            return (
              <div key={panel.key} className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => setOpenFilter((prev) => (prev === panel.key ? null : panel.key))}
                  className={`h-8 w-full flex items-center gap-1.5 pl-2.5 ${
                    isFiltered ? "pr-12" : "pr-7"
                  } rounded-lg border text-xs font-semibold transition cursor-pointer text-left ${
                    isOpen
                      ? "bg-primary/15 border-primary text-foreground ring-1 ring-primary/30"
                      : isFiltered
                        ? "bg-primary/10 border-primary/50 text-foreground"
                        : "bg-muted/30 border-border/60 text-foreground hover:bg-muted/50 hover:border-border"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isFiltered || isOpen ? "text-primary" : "text-muted-foreground"
                    }`}
                  />
                  <span className="truncate flex-1">
                    {isFiltered ? panel.value : panel.allLabel}
                  </span>
                </button>
                {isFiltered && (
                  <button
                    type="button"
                    onClick={() => panel.setValue("all")}
                    className="absolute right-6 h-5 w-5 inline-flex items-center justify-center rounded-md hover:bg-primary/20 text-muted-foreground hover:text-foreground transition cursor-pointer"
                    title={lang === "ru" ? "Сбросить" : "Tozalash"}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
                <ChevronDown
                  className={`pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 ${
                    isOpen ? "rotate-180 text-primary" : ""
                  }`}
                />
              </div>
            );
          })}
        </div>

        <PosFilterGridOverlay
          open={Boolean(activePanel)}
          title={activePanel?.title ?? ""}
          allLabel={activePanel?.allLabel ?? ""}
          searchPlaceholder={activePanel?.searchPlaceholder ?? ""}
          emptyLabel={activePanel?.emptyLabel ?? ""}
          options={activePanel?.options ?? []}
          value={activePanel?.value ?? "all"}
          onSelect={(val) => activePanel?.setValue(val)}
          onClose={() => setOpenFilter(null)}
        />

        {/* Fast Tap Top Sellers */}
        {topProducts.length > 0 && !search && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
              <Flame className="h-3 w-3" />
              {lang === "ru" ? "Быстрые:" : "Tezkor:"}
            </span>
            {topProducts.map((tp) => (
              <button
                key={tp.id}
                type="button"
                onClick={() => addToCart(tp)}
                className="shrink-0 rounded-md border border-border/70 bg-background/80 hover:border-primary/50 hover:bg-primary/5 px-2 py-0.5 text-[10px] font-medium transition cursor-pointer"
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
