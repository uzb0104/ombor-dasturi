import { useCallback, useMemo, useState } from "react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge, PaginationBar } from "@/components/ui-kit";
import { usePagination } from "@/lib/ui-hooks";
import { exportToExcel } from "@/lib/export";
import { formatNumber, formatSom, getProductUnit } from "@/lib/constants";
import type { ProductOstatkaRow } from "@/lib/inventory-movements";
import { useStore } from "@/lib/store";
import { findProductByScanCode, useHardwareBarcodeScanner } from "@/lib/use-hardware-scanner";
import { ScannedProductDialog } from "@/components/products/ScannedProductDialog";
import { Download, ScanBarcode, Search } from "lucide-react";
import { toast } from "sonner";

interface OstatkaTableTabProps {
  rows: ProductOstatkaRow[];
  categories: readonly string[];
  vehicleBrands: readonly string[];
  branches: readonly string[];
  activeBranch: string;
  canSeeCostAndExport: boolean;
}

export function OstatkaTableTab({
  rows,
  categories,
  vehicleBrands,
  branches,
  activeBranch,
  canSeeCostAndExport,
}: OstatkaTableTabProps) {
  const isAutoStore = useStore((s) => s.businessType) === "auto";
  const usdRate = useStore((s) => s.usdRate);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [vehFilter, setVehFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "out" | "low" | "ok">("all");
  const [scannedRow, setScannedRow] = useState<ProductOstatkaRow | null>(null);

  const handleScanCode = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      const matchedProduct = findProductByScanCode(
        rows.map((r) => r.product),
        code,
      );
      const matchedRow = matchedProduct
        ? rows.find((r) => r.product.id === matchedProduct.id) || null
        : null;
      setSearch(code);
      if (matchedRow) {
        setScannedRow(matchedRow);
      } else {
        toast.error(`Ostatkada bunday shtrix-kod topilmadi: ${code}`);
      }
    },
    [rows],
  );

  useHardwareBarcodeScanner({
    enabled: true,
    onScan: handleScanCode,
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return rows.filter((r) => {
      if (catFilter !== "all" && r.product.category !== catFilter) return false;
      if (
        vehFilter !== "all" &&
        r.product.vehicle !== vehFilter &&
        !(r.product.vehicles && r.product.vehicles.includes(vehFilter))
      ) {
        return false;
      }
      if (stockFilter === "out" && r.qty > 0) return false;
      if (stockFilter === "low" && (r.qty <= 0 || r.qty > r.product.minQty)) return false;
      if (stockFilter === "ok" && r.qty <= r.product.minQty) return false;
      if (!q) return true;
      return [
        r.product.name,
        r.product.sku,
        r.product.barcode,
        r.product.vehicle,
        r.product.category,
      ].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(q),
      );
    });
  }, [rows, search, catFilter, vehFilter, stockFilter]);

  const pg = usePagination(filtered, 50);

  const handleExport = () => {
    const headers = [
      { label: "Tovar nomi", key: "name" },
      ...(isAutoStore
        ? [{ label: "Mashina", key: "vehicle" }]
        : [{ label: "Birlik", key: "unit" }]),
      { label: "Kategoriya", key: "category" },
      { label: "Kirim (+)", key: "inQty" },
      { label: "Chiqim (-)", key: "outQty" },
      { label: "Ostatka", key: "qty" },
      { label: "Tan narxi", key: "buyPrice" },
      { label: "Sotuv narxi", key: "sellPrice" },
      { label: "Ostatka (tan narxda)", key: "buyValue" },
      { label: "Ostatka (sotuvda)", key: "sellValue" },
      { label: "Filiallar", key: "branchDetail" },
    ];
    const exportRows = filtered.map((r) => ({
      name: r.product.name,
      vehicle: r.product.vehicle || "",
      unit: getProductUnit(r.product),
      category: r.product.category || "",
      inQty: r.inQty,
      outQty: r.outQty,
      qty: r.qty,
      buyPrice: r.buyPrice,
      sellPrice: r.sellPrice,
      buyValue: r.buyValue,
      sellValue: r.sellValue,
      branchDetail: branches.map((b) => `${b}: ${r.branchMap[b] || 0}`).join(" | "),
    }));
    exportToExcel(
      exportRows,
      headers,
      "Ombor Ostatkasi",
      `ostatka_${new Date().toISOString().slice(0, 10)}.xls`,
    );
  };

  return (
    <Card className="p-4 rounded-2xl border-border/60 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[230px] flex-1 max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={
                isAutoStore
                  ? "Tovar, shtrix-kod, SKU yoki mashina..."
                  : "Tovar, shtrix-kod, SKU yoki kategoriya..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && search.trim()) {
                  e.preventDefault();
                  handleScanCode(search.trim());
                }
              }}
              className="pl-9 pr-24 h-9 text-sm"
            />
            <span
              title="USB/Bluetooth shtrix-kod skaner bilan istalgan payt urib topishingiz mumkin"
              className="pointer-events-none hidden sm:inline-flex items-center gap-1 absolute right-2 top-1/2 -translate-y-1/2 rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary"
            >
              <ScanBarcode className="h-3 w-3" />
              Skaner
            </span>
          </div>
          {isAutoStore && (
            <Select value={vehFilter} onValueChange={setVehFilter}>
              <SelectTrigger className="w-[155px] h-9 text-xs">
                <SelectValue placeholder="Mashina" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha mashinalar</SelectItem>
                {vehicleBrands.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-[155px] h-9 text-xs">
              <SelectValue placeholder="Kategoriya" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Barcha kategoriyalar</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={stockFilter}
            onValueChange={(v) => setStockFilter(v as typeof stockFilter)}
          >
            <SelectTrigger className="w-[145px] h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Barcha qoldiq</SelectItem>
              <SelectItem value="out">🔴 Tugagan (0)</SelectItem>
              <SelectItem value="low">🟡 Kam qolgan</SelectItem>
              <SelectItem value="ok">🟢 Yetarli</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {canSeeCostAndExport && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="h-4 w-4 mr-1.5" />
            Excel
          </Button>
        )}
      </div>

      {/* Mobile Cards View */}
      <div className="md:hidden space-y-2.5">
        {pg.paged.length === 0 ? (
          <div className="rounded-xl border border-border/50 py-10 text-center text-sm text-muted-foreground">
            Mos tovarlar topilmadi.
          </div>
        ) : (
          pg.paged.map((row) => (
            <div
              key={row.product.id}
              className="rounded-2xl border border-border/70 bg-card/80 p-3 space-y-2.5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-foreground leading-snug">
                    {row.product.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {[
                      isAutoStore ? row.product.vehicle : null,
                      row.product.category,
                      row.product.sku,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <StatusBadge qty={row.qty} min={row.product.minQty} />
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center rounded-xl bg-muted/35 p-2 text-xs tabular-nums">
                <div>
                  <div className="text-[10px] text-muted-foreground">Kirim</div>
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">
                    +{formatNumber(row.inQty)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">Chiqim</div>
                  <div className="font-bold text-rose-600 dark:text-rose-400">
                    -{formatNumber(row.outQty)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">Ostatka</div>
                  <div className="font-extrabold text-foreground">{formatNumber(row.qty)}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-border/50 pt-2">
                <span className="font-semibold text-foreground tabular-nums">
                  Sotuv: {formatSom(row.sellPrice)}
                </span>
                {canSeeCostAndExport && (
                  <span className="text-muted-foreground tabular-nums">
                    Qiymat: <strong className="text-foreground">{formatSom(row.buyValue)}</strong>
                  </span>
                )}
              </div>

              {activeBranch === "all" && branches.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  {branches.map((br) => {
                    const q = row.branchMap[br] || 0;
                    return (
                      <Badge
                        key={br}
                        variant={q > 0 ? "secondary" : "outline"}
                        className="text-[10px] px-1.5 py-0"
                      >
                        {br}: {q}
                      </Badge>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-border/50">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="w-10 text-center">№</TableHead>
              <TableHead>Tovar</TableHead>
              <TableHead className="text-right text-emerald-600 dark:text-emerald-400">
                Kirim (+)
              </TableHead>
              <TableHead className="text-right text-rose-600 dark:text-rose-400">
                Chiqim (-)
              </TableHead>
              <TableHead className="text-right font-bold">Ostatka</TableHead>
              {activeBranch === "all" && branches.length > 1 && (
                <TableHead className="hidden lg:table-cell">Filiallar kesimida</TableHead>
              )}
              {canSeeCostAndExport && (
                <TableHead className="hidden sm:table-cell text-right">Tan narxi</TableHead>
              )}
              <TableHead className="hidden sm:table-cell text-right">Sotuv narxi</TableHead>
              <TableHead className="hidden md:table-cell text-right">Ostatka summasi</TableHead>
              <TableHead className="text-center">Holat</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pg.paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-10 text-muted-foreground text-sm">
                  Mos tovarlar topilmadi.
                </TableCell>
              </TableRow>
            ) : (
              pg.paged.map((row, idx) => (
                <TableRow key={row.product.id} className="hover:bg-muted/30">
                  <TableCell className="text-center text-xs text-muted-foreground font-mono">
                    {(pg.page - 1) * pg.pageSize + idx + 1}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-sm">{row.product.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {[
                        isAutoStore ? row.product.vehicle : null,
                        row.product.category,
                        row.product.sku,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    +{formatNumber(row.inQty)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-xs font-semibold text-rose-600 dark:text-rose-400">
                    -{formatNumber(row.outQty)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-bold text-sm">
                    {formatNumber(row.qty)}
                  </TableCell>
                  {activeBranch === "all" && branches.length > 1 && (
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {branches.map((br) => {
                          const q = row.branchMap[br] || 0;
                          return (
                            <Badge
                              key={br}
                              variant={q > 0 ? "secondary" : "outline"}
                              className="text-[10px] font-medium px-1.5 py-0"
                            >
                              {br}: {q}
                            </Badge>
                          );
                        })}
                      </div>
                    </TableCell>
                  )}
                  {canSeeCostAndExport && (
                    <TableCell className="hidden sm:table-cell text-right tabular-nums text-xs text-muted-foreground">
                      {formatSom(row.buyPrice)}
                    </TableCell>
                  )}
                  <TableCell className="hidden sm:table-cell text-right tabular-nums text-xs">
                    {formatSom(row.sellPrice)}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-right tabular-nums">
                    {canSeeCostAndExport ? (
                      <div>
                        <div className="text-xs font-bold">{formatSom(row.buyValue)}</div>
                        <div className="text-[10px] text-muted-foreground">
                          Sotuvda: {formatSom(row.sellValue)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold">{formatSom(row.sellValue)}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge qty={row.qty} min={row.product.minQty} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PaginationBar {...pg} />

      <ScannedProductDialog
        product={scannedRow ? { ...scannedRow.product, quantity: scannedRow.qty } : null}
        onOpenChange={(open) => {
          if (!open) setScannedRow(null);
        }}
        usdRate={usdRate}
        isAutoStore={isAutoStore}
        canSeeCost={canSeeCostAndExport}
        branches={branches}
        activeBranch={activeBranch}
        branchMap={scannedRow?.branchMap}
      />
    </Card>
  );
}
