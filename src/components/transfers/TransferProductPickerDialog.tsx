import { useEffect, useMemo, useState } from "react";
import { Check, Minus, Package, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { formatNumber, formatUnit, getProductUnit } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import type { DraftItem } from "./TransferDialogs";

interface TransferProductPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  categories: string[];
  productStockById: Map<string, Record<string, number>>;
  fromBranch: string;
  toBranch: string;
  docStatus: "Tasdiqlangan" | "Kutilmoqda";
  existingItems: DraftItem[];
  onConfirmSelection: (items: DraftItem[]) => void;
}

const PAGE_SIZE = 40;

export function TransferProductPickerDialog({
  open,
  onOpenChange,
  products,
  categories,
  productStockById,
  fromBranch,
  toBranch,
  docStatus,
  existingItems,
  onConfirmSelection,
}: TransferProductPickerDialogProps) {
  const { isRu, tr } = useLocale();
  const isAutoStore = useStore((s) => s.businessType) === "auto";
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [page, setPage] = useState(1);
  const [qtyByProductId, setQtyByProductId] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, number> = {};
    for (const it of existingItems) {
      if (it.qty > 0) initial[it.productId] = it.qty;
    }
    setQtyByProductId(initial);
    setSearch("");
    setCategory("all");
    setPage(1);
  }, [open, existingItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      const avail = productStockById.get(p.id)?.[fromBranch] || 0;
      if (onlyAvailable && avail <= 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.barcode || "").toLowerCase().includes(q) ||
        (p.vehicle || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
      );
    });
  }, [products, category, onlyAvailable, productStockById, fromBranch, search]);

  useEffect(() => {
    setPage(1);
  }, [search, category, onlyAvailable]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page],
  );

  const setProductQty = (productId: string, nextQty: number) => {
    setQtyByProductId((prev) => {
      const copy = { ...prev };
      if (nextQty <= 0) {
        delete copy[productId];
      } else {
        copy[productId] = nextQty;
      }
      return copy;
    });
  };

  const selectedSummary = useMemo(() => {
    let count = 0;
    let totalUnits = 0;
    let overCount = 0;
    for (const [pid, qty] of Object.entries(qtyByProductId)) {
      if (qty <= 0) continue;
      count += 1;
      totalUnits += qty;
      const avail = productStockById.get(pid)?.[fromBranch] || 0;
      if (docStatus === "Tasdiqlangan" && qty > avail) {
        overCount += 1;
      }
    }
    return { count, totalUnits, overCount };
  }, [qtyByProductId, productStockById, fromBranch, docStatus]);

  const handleSave = () => {
    const nextItems: DraftItem[] = [];
    for (const p of products) {
      const qty = qtyByProductId[p.id];
      if (!qty || qty <= 0) continue;
      nextItems.push({
        productId: p.id,
        productName: p.name,
        sku: p.sku || null,
        qty,
      });
    }
    onConfirmSelection(nextItems);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col gap-3">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <span className="flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" />
              {tr("Ombordan ko'chiriladigan tovarlarni tanlash", "Выбор товаров для перемещения")}
            </span>
            <Badge variant="outline" className="text-xs font-normal">
              {fromBranch} → {toBranch} · {tr("Jami", "Всего")} {formatNumber(products.length)}{" "}
              {tr("xil tovar", "поз. товаров")}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        {/* Filterlar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAutoStore
                  ? tr(
                      "Nomi, SKU, barkod yoki avtomobil rusumi bo'yicha qidirish...",
                      "Поиск по названию, SKU, штрих-коду или марке авто...",
                    )
                  : tr(
                      "Nomi, SKU, barkod yoki kategoriya bo'yicha qidirish...",
                      "Поиск по названию, SKU, штрих-коду или категории...",
                    )
              }
              className="pl-9 h-9 text-xs"
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-[180px] h-9 text-xs">
              <SelectValue placeholder={tr("Barcha kategoriyalar", "Все категории")} />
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
          <label className="flex items-center gap-2 text-xs border border-border rounded-lg px-3 h-9 cursor-pointer hover:bg-muted/40 select-none">
            <Checkbox
              checked={onlyAvailable}
              onCheckedChange={(v) => setOnlyAvailable(Boolean(v))}
            />
            <span>
              {isRu ? `Только в наличии (${fromBranch})` : `Faqat ${fromBranch} da borlari`}
            </span>
          </label>
        </div>

        {/* Jadval */}
        <div className="flex-1 min-h-[260px] max-h-[430px] overflow-y-auto rounded-xl border border-border">
          <Table>
            <TableHeader className="bg-muted/40 sticky top-0 z-10">
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>
                  {isAutoStore
                    ? tr("Tovar / Avto / SKU", "Товар / Авто / SKU")
                    : tr("Tovar / Kategoriya / SKU", "Товар / Категория / SKU")}
                </TableHead>
                <TableHead className="text-right w-32">{fromBranch}</TableHead>
                <TableHead className="text-right w-28 hidden sm:table-cell">{toBranch}</TableHead>
                <TableHead className="w-44 text-center">
                  {tr("O'tkazish miqdori", "Количество")}
                </TableHead>
                <TableHead className="w-40 hidden md:table-cell">
                  {tr("Qoldiq holati", "Состояние остатка")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-10 text-xs text-muted-foreground"
                  >
                    {tr("Mos tovar topilmadi.", "Подходящие товары не найдены.")}
                  </TableCell>
                </TableRow>
              ) : (
                paged.map((p) => {
                  const stockMap = productStockById.get(p.id) || {};
                  const avail = Number(stockMap[fromBranch] || 0);
                  const destAvail = Number(stockMap[toBranch] || 0);
                  const qty = qtyByProductId[p.id] || 0;
                  const checked = qty > 0;
                  const over = docStatus === "Tasdiqlangan" && qty > avail;
                  const pct =
                    avail > 0 ? Math.min(100, Math.round((qty / avail) * 100)) : qty > 0 ? 100 : 0;
                  const remaining = avail - qty;

                  return (
                    <TableRow
                      key={p.id}
                      className={
                        checked ? "bg-primary/[0.04] hover:bg-primary/[0.07]" : "hover:bg-muted/30"
                      }
                    >
                      <TableCell>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => {
                            if (v)
                              setProductQty(
                                p.id,
                                avail > 0 ? 1 : docStatus === "Kutilmoqda" ? 1 : 0,
                              );
                            else setProductQty(p.id, 0);
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-xs text-foreground">{p.name}</div>
                        <div className="text-[11px] text-muted-foreground flex flex-wrap gap-1.5 mt-0.5">
                          {isAutoStore && p.vehicle && <span>{p.vehicle}</span>}
                          {p.category && (
                            <span>{isAutoStore && p.vehicle ? `· ${p.category}` : p.category}</span>
                          )}
                          {(p.sku || p.barcode) && (
                            <span className="font-mono">· {p.sku || p.barcode}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        <span
                          className={
                            avail > 0 ? "font-semibold text-foreground" : "text-muted-foreground"
                          }
                        >
                          {formatNumber(avail)} {formatUnit(getProductUnit(p), isRu)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums text-muted-foreground hidden sm:table-cell">
                        {formatNumber(destAvail)} {formatUnit(getProductUnit(p), isRu)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            disabled={qty <= 0}
                            onClick={() => setProductQty(p.id, Math.max(0, qty - 1))}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <Input
                            type="number"
                            min={0}
                            value={qty || ""}
                            placeholder="0"
                            onChange={(e) =>
                              setProductQty(p.id, Math.max(0, Number(e.target.value) || 0))
                            }
                            className={`h-7 w-16 text-center text-xs tabular-nums px-1 ${
                              over ? "border-destructive text-destructive" : ""
                            }`}
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            onClick={() => setProductQty(p.id, qty + 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                          {avail > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-1.5 text-[10px] text-primary"
                              onClick={() => setProductQty(p.id, avail)}
                              title={tr("Hammasi", "Все")}
                            >
                              Max
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] tabular-nums">
                            <span
                              className={
                                over
                                  ? "text-destructive font-semibold"
                                  : checked
                                    ? "text-emerald-600 dark:text-emerald-400 font-medium"
                                    : "text-muted-foreground"
                              }
                            >
                              {checked
                                ? over
                                  ? `${tr("Yetarli emas", "Недостаточно")} (${avail})`
                                  : `${tr("Qoladi:", "Остаток:")} ${formatNumber(remaining)}`
                                : `${formatNumber(avail)} ${tr("mavjud", "в наличии")}`}
                            </span>
                            {checked && <span className="text-muted-foreground">{pct}%</span>}
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full transition-all duration-200 ${
                                over
                                  ? "bg-destructive"
                                  : pct >= 85
                                    ? "bg-amber-500"
                                    : checked
                                      ? "bg-primary"
                                      : "bg-transparent"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Sahifalash va umumiy tanlov holati */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div>
            {tr("Ko'rsatilmoqda:", "Показано:")} <strong>{paged.length}</strong> /{" "}
            {formatNumber(filtered.length)} {tr("ta mahsulot · Tanlangan:", "товаров · Выбрано:")}{" "}
            <strong className="text-foreground">{selectedSummary.count}</strong> {tr("xil", "поз.")}{" "}
            (<strong className="text-foreground">{formatNumber(selectedSummary.totalUnits)}</strong>{" "}
            {tr("dona", "шт.")})
            {selectedSummary.overCount > 0 && (
              <span className="ml-2 text-destructive font-medium">
                · {selectedSummary.overCount}{" "}
                {tr("ta tovarda qoldiq yetarli emas", "поз. с нехваткой остатка")}
              </span>
            )}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {tr("Oldingi", "Назад")}
              </Button>
              <span className="px-1.5 tabular-nums">
                {page} / {totalPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {tr("Keyingi", "Вперёд")}
              </Button>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={selectedSummary.count === 0}
            className="gap-1.5"
          >
            <Check className="h-4 w-4" />
            {tr("Tanlanganlarni qo'shish", "Добавить выбранные")} ({selectedSummary.count})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
