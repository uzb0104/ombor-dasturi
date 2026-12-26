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
import { formatNumber, formatSom, formatUnit, getProductUnit } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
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
  const { isRu, tr } = useLocale();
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
        toast.error(
          tr(
            `Ostatkada bunday shtrix-kod topilmadi: ${code}`,
            `В остатках не найден такой штрих-код: ${code}`,
          ),
        );
      }
    },
    [rows, tr],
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
      { label: tr("Tovar nomi", "Наименование"), key: "name" },
      ...(isAutoStore
        ? [{ label: tr("Mashina", "Авто"), key: "vehicle" }]
        : [{ label: tr("Birlik", "Единица"), key: "unit" }]),
      { label: tr("Kategoriya", "Категория"), key: "category" },
      { label: tr("Kirim (+)", "Приход (+)"), key: "inQty" },
      { label: tr("Chiqim (-)", "Расход (-)"), key: "outQty" },
      { label: tr("Ostatka", "Остаток"), key: "qty" },
      { label: tr("Tan narxi", "Себестоимость"), key: "buyPrice" },
      { label: tr("Sotuv narxi", "Цена продажи"), key: "sellPrice" },
      { label: tr("Ostatka (tan narxda)", "Остаток (закуп)"), key: "buyValue" },
      { label: tr("Ostatka (sotuvda)", "Остаток (продажа)"), key: "sellValue" },
      { label: tr("Filiallar", "Филиалы"), key: "branchDetail" },
    ];
    const exportRows = filtered.map((r) => ({
      name: r.product.name,
      vehicle: r.product.vehicle || "",
      unit: formatUnit(getProductUnit(r.product), isRu),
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
      tr("Ombor Ostatkasi", "Остатки склада"),
      `${tr("ostatka", "ostatki")}_${new Date().toISOString().slice(0, 10)}.xls`,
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
                  ? tr(
                      "Tovar, shtrix-kod, SKU yoki mashina...",
                      "Товар, штрих-код, SKU или авто...",
                    )
                  : tr(
                      "Tovar, shtrix-kod, SKU yoki kategoriya...",
                      "Товар, штрих-код, SKU или категория...",
                    )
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
              title={tr(
                "USB/Bluetooth shtrix-kod skaner bilan istalgan payt urib topishingiz mumkin",
                "Можно в любой момент отсканировать USB/Bluetooth сканером",
              )}
              className="pointer-events-none hidden sm:inline-flex items-center gap-1 absolute right-2 top-1/2 -translate-y-1/2 rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary"
            >
              <ScanBarcode className="h-3 w-3" />
              {tr("Skaner", "Сканер")}
            </span>
          </div>
          {isAutoStore && (
            <Select value={vehFilter} onValueChange={setVehFilter}>
              <SelectTrigger className="w-[155px] h-9 text-xs">
                <SelectValue placeholder={tr("Mashina", "Авто")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Barcha mashinalar", "Все марки авто")}</SelectItem>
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
              <SelectValue placeholder={tr("Kategoriya", "Категория")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tr("Barcha kategoriyalar", "Все категории")}</SelectItem>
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
              <SelectItem value="all">{tr("Barcha qoldiq", "Все остатки")}</SelectItem>
              <SelectItem value="out">{tr("🔴 Tugagan (0)", "🔴 Нет в наличии (0)")}</SelectItem>
              <SelectItem value="low">{tr("🟡 Kam qolgan", "🟡 Мало осталось")}</SelectItem>
              <SelectItem value="ok">{tr("🟢 Yetarli", "🟢 Достаточно")}</SelectItem>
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
            {tr("Mos tovarlar topilmadi.", "Подходящие товары не найдены.")}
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
                  <div className="text-[10px] text-muted-foreground">{tr("Kirim", "Приход")}</div>
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">
                    +{formatNumber(row.inQty)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">{tr("Chiqim", "Расход")}</div>
                  <div className="font-bold text-rose-600 dark:text-rose-400">
                    -{formatNumber(row.outQty)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">
                    {tr("Ostatka", "Остаток")}
                  </div>
                  <div className="font-extrabold text-foreground">{formatNumber(row.qty)}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-border/50 pt-2">
                <span className="font-semibold text-foreground tabular-nums">
                  {tr("Sotuv:", "Продажа:")} {formatSom(row.sellPrice)}
                </span>
                {canSeeCostAndExport && (
                  <span className="text-muted-foreground tabular-nums">
                    {tr("Qiymat:", "Стоимость:")}{" "}
                    <strong className="text-foreground">{formatSom(row.buyValue)}</strong>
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
              <TableHead>{tr("Tovar", "Товар")}</TableHead>
              <TableHead className="text-right text-emerald-600 dark:text-emerald-400">
                {tr("Kirim (+)", "Приход (+)")}
              </TableHead>
              <TableHead className="text-right text-rose-600 dark:text-rose-400">
                {tr("Chiqim (-)", "Расход (-)")}
              </TableHead>
              <TableHead className="text-right font-bold">{tr("Ostatka", "Остаток")}</TableHead>
              {activeBranch === "all" && branches.length > 1 && (
                <TableHead className="hidden lg:table-cell">
                  {tr("Filiallar kesimida", "По филиалам")}
                </TableHead>
              )}
              {canSeeCostAndExport && (
                <TableHead className="hidden sm:table-cell text-right">
                  {tr("Tan narxi", "Себестоимость")}
                </TableHead>
              )}
              <TableHead className="hidden sm:table-cell text-right">
                {tr("Sotuv narxi", "Цена продажи")}
              </TableHead>
              <TableHead className="hidden md:table-cell text-right">
                {tr("Ostatka summasi", "Сумма остатка")}
              </TableHead>
              <TableHead className="text-center">{tr("Holat", "Статус")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pg.paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-10 text-muted-foreground text-sm">
                  {tr("Mos tovarlar topilmadi.", "Подходящие товары не найдены.")}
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
                          {tr("Sotuvda:", "Продажа:")} {formatSom(row.sellValue)}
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
