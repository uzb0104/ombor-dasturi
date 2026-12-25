import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BulkBar, PaginationBar, SelectCell, SortButton, StatusBadge } from "@/components/ui-kit";
import type { useSelection } from "@/lib/ui-hooks";
import { Search, Edit, Trash2, Package, ScanBarcode, ZoomIn } from "lucide-react";
import { formatPriceBoth, getEffectiveWholesalePrice, getProductUnit } from "@/lib/constants";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { ProductImagePreviewDialog } from "./ProductImagePreviewDialog";

interface ProductsTableProps {
  search: string;
  setSearch: (v: string) => void;
  veh: string;
  setVeh: (v: string) => void;
  cat: string;
  setCat: (v: string) => void;
  vehicleBrands: readonly string[];
  sortedCategories: string[];
  sel: ReturnType<typeof useSelection>;
  allChecked: boolean;
  allFilteredIds: string[];
  sortConfig: { key: string; direction: "ascending" | "descending" } | null;
  requestSort: (key: string) => void;
  pg: {
    paged: Product[];
    page: number;
    setPage: (p: number) => void;
    totalPages: number;
    totalItems: number;
    pageSize: number;
  };
  usdRate: number;
  canManage?: boolean;
  canSeeCost?: boolean;
  t: (k: string, vars?: Record<string, string | number>) => string;
  onEdit: (id: string) => void;
  onDelete: (id: string, name: string) => void;
  onBulkDelete: () => void;
  onBarcodeEnter?: (code: string) => void;
}

export function ProductsTable({
  search,
  setSearch,
  veh,
  setVeh,
  cat,
  setCat,
  vehicleBrands,
  sortedCategories,
  sel,
  allChecked,
  allFilteredIds,
  sortConfig,
  requestSort,
  pg,
  usdRate,
  canManage = true,
  canSeeCost = true,
  t,
  onEdit,
  onDelete,
  onBulkDelete,
  onBarcodeEnter,
}: ProductsTableProps) {
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const businessType = useStore((s) => s.businessType);
  const isAutoStore = businessType === "auto";

  return (
    <Card className="p-4 rounded-2xl card-elevated border-border/60">
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:gap-3 mb-4">
        <div className="relative flex-1 min-w-45">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("products.search")}
            className="pl-9 pr-28"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && search.trim() && onBarcodeEnter) {
                e.preventDefault();
                onBarcodeEnter(search.trim());
              }
            }}
          />
          <span
            title="USB/Bluetooth shtrix-kod skaner bilan istalgan payt urib topishingiz mumkin"
            className="pointer-events-none hidden sm:inline-flex items-center gap-1 absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary"
          >
            <ScanBarcode className="h-3 w-3" />
            Skaner tayyor
          </span>
        </div>
        {isAutoStore && (
          <Select value={veh} onValueChange={setVeh}>
            <SelectTrigger className="sm:w-45">
              <SelectValue placeholder={t("products.brand")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("products.allBrands")}</SelectItem>
              {vehicleBrands.map((b) => (
                <SelectItem key={b} value={b}>
                  {b}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="sm:w-45">
            <SelectValue placeholder={t("products.category")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("products.allCategories")}</SelectItem>
            {sortedCategories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {canManage && (
        <BulkBar
          count={sel.count}
          onDelete={onBulkDelete}
          onClear={sel.clear}
          label={t("products.bulk")}
        />
      )}

      {/* Mobile Cards View */}
      <div className="md:hidden space-y-2.5">
        {pg.paged.length === 0 ? (
          <div className="rounded-xl border border-border/60 py-10 text-center text-sm text-muted-foreground">
            {t("products.notFound")}
          </div>
        ) : (
          pg.paged.map((p) => {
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
                      onClick={() => setPreviewProduct(p)}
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
                        Qoldiq: <strong className="text-foreground">{p.quantity}</strong>{" "}
                        {getProductUnit(p)}
                      </span>
                      {canSeeCost && (
                        <span>
                          Tan: {formatPriceBoth(p.buyPrice, p.buyPriceUsd, usdRate, p.currency)}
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

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-border/60">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow>
              <TableHead className="w-10">
                {canManage && (
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(v) => sel.toggleAll(allFilteredIds, !!v)}
                    aria-label={t("common.selectAll")}
                  />
                )}
              </TableHead>
              <TableHead>
                <SortButton
                  label={t("common.name")}
                  sortKey="name"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                />
              </TableHead>
              {isAutoStore && (
                <TableHead className="hidden sm:table-cell">
                  <SortButton
                    label={t("common.brand")}
                    sortKey="vehicle"
                    sortConfig={sortConfig}
                    onSort={requestSort}
                  />
                </TableHead>
              )}
              <TableHead className="hidden lg:table-cell">
                <SortButton
                  label={t("products.category")}
                  sortKey="category"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                />
              </TableHead>
              <TableHead className="text-right">
                <SortButton
                  label={t("products.qty")}
                  sortKey="quantity"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                />
              </TableHead>
              {canSeeCost && (
                <TableHead className="text-right">
                  <SortButton
                    label={t("products.buyPrice")}
                    sortKey="buyPrice"
                    sortConfig={sortConfig}
                    onSort={requestSort}
                  />
                </TableHead>
              )}
              <TableHead className="text-right">
                <SortButton
                  label="Sotuv / Optom"
                  sortKey="sellPrice"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                />
              </TableHead>
              <TableHead className="hidden sm:table-cell text-center">
                {t("common.status")}
              </TableHead>
              <TableHead className="sticky right-0 z-20 bg-muted/30 text-right pr-4">
                {t("common.actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pg.paged.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={canSeeCost ? (isAutoStore ? 9 : 8) : isAutoStore ? 8 : 7}
                  className="text-center py-10 text-muted-foreground"
                >
                  {t("products.notFound")}
                </TableCell>
              </TableRow>
            )}
            {pg.paged.map((p) => (
              <TableRow
                key={p.id}
                className="group/row hover:bg-muted/40 transition-colors"
                data-state={sel.has(p.id) ? "selected" : undefined}
              >
                <TableCell>
                  <SelectCell checked={sel.has(p.id)} onChange={() => sel.toggle(p.id)} />
                </TableCell>
                <TableCell className="font-semibold">
                  <div className="flex items-center gap-2.5">
                    {p.image ? (
                      <button
                        type="button"
                        onClick={() => setPreviewProduct(p)}
                        className="group/img relative h-14 w-14 rounded-xl overflow-hidden border border-border/80 bg-muted/25 p-0.5 shrink-0 hover:ring-2 hover:ring-primary/50 transition cursor-pointer"
                        title="Rasmni kattalashtirish"
                      >
                        <img
                          src={p.image}
                          alt={p.name}
                          className="h-full w-full object-contain rounded-lg"
                        />
                        <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-md bg-background/85 text-foreground shadow-xs opacity-80 group-hover/img:opacity-100 transition">
                          <ZoomIn className="h-3 w-3" />
                        </span>
                      </button>
                    ) : (
                      <div className="h-14 w-14 rounded-xl bg-muted/70 grid place-items-center shrink-0">
                        <Package className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-foreground text-sm">
                        {p.name}
                        {p.attributes?.amperage && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            · {p.attributes.amperage}Ah {p.attributes.voltage}
                          </span>
                        )}
                        {p.attributes?.tireSize && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            · {p.attributes.tireSize}{" "}
                            {p.attributes.tireSeason && p.attributes.tireSeason !== "Universal"
                              ? `(${p.attributes.tireSeason})`
                              : ""}
                          </span>
                        )}
                        {p.attributes?.unitBrand && (
                          <span className="ml-2 text-xs font-semibold text-primary">
                            {p.attributes.unitBrand}
                          </span>
                        )}
                      </div>
                      <div className="sm:hidden text-xs text-muted-foreground font-normal mt-0.5">
                        {isAutoStore && p.vehicle ? `${p.vehicle} · ` : ""}
                        {p.category}
                      </div>
                    </div>
                  </div>
                </TableCell>
                {isAutoStore && (
                  <TableCell className="hidden sm:table-cell font-medium">
                    <div className="flex flex-wrap gap-1 max-w-[220px]">
                      {(p.vehicles && p.vehicles.length > 0
                        ? p.vehicles
                        : p.vehicle
                          ? p.vehicle.split(/,\s*/)
                          : []
                      )
                        .slice(0, 3)
                        .map((v) => (
                          <span
                            key={v}
                            className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-muted text-foreground border border-border/80"
                          >
                            {v}
                          </span>
                        ))}
                      {(p.vehicles || (p.vehicle ? p.vehicle.split(/,\s*/) : [])).length > 3 && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                          +{(p.vehicles || (p.vehicle ? p.vehicle.split(/,\s*/) : [])).length - 3}
                        </span>
                      )}
                    </div>
                  </TableCell>
                )}
                <TableCell className="hidden lg:table-cell text-sm">{p.category}</TableCell>
                <TableCell className="text-right tabular-nums font-semibold whitespace-nowrap">
                  {p.quantity}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    {getProductUnit(p)}
                  </span>
                </TableCell>
                {canSeeCost && (
                  <TableCell className="text-right tabular-nums text-xs font-semibold whitespace-nowrap">
                    {formatPriceBoth(p.buyPrice, p.buyPriceUsd, usdRate, p.currency)}
                  </TableCell>
                )}
                <TableCell className="text-right tabular-nums text-xs whitespace-nowrap">
                  <div className="font-semibold text-foreground">
                    {formatPriceBoth(p.sellPrice, p.sellPriceUsd, usdRate, p.currency)}
                  </div>
                  {getEffectiveWholesalePrice(p, usdRate) > 0 && (
                    <div className="text-[10px] text-primary font-medium">
                      Optom:{" "}
                      {formatPriceBoth(
                        p.attributes?.wholesalePrice || 0,
                        p.attributes?.wholesalePriceUsd,
                        usdRate,
                        p.currency,
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell className="hidden sm:table-cell text-center">
                  <StatusBadge qty={p.quantity} min={p.minQty} />
                </TableCell>
                <TableCell className="sticky right-0 z-10 whitespace-nowrap bg-background text-right pr-4 group-hover/row:bg-muted/40">
                  {canManage ? (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={t("common.edit")}
                        onClick={() => onEdit(p.id)}
                        className="h-8 w-8"
                      >
                        <Edit className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={t("common.delete")}
                        onClick={() => onDelete(p.id, p.name)}
                        className="h-8 w-8 hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">Katalog</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <PaginationBar {...pg} />

      <ProductImagePreviewDialog
        product={previewProduct}
        onOpenChange={(open) => {
          if (!open) setPreviewProduct(null);
        }}
      />
    </Card>
  );
}
