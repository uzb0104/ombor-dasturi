import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardCheck, PackagePlus, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { normalizeBranchStock } from "@/lib/branch-stock";
import { formatNumber, formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { CreateStockCheckPayload, Product, StockCheckStatus } from "@/lib/types";

type DraftRow = {
  productId: string;
  productName: string;
  sku?: string | null;
  expectedQty: number;
  countedQty: number;
  unitPrice: number;
  note: string;
};

interface CreateStockCheckDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: string[];
  products: Product[];
  saving: boolean;
  onSubmit: (payload: CreateStockCheckPayload) => Promise<boolean>;
}

export function CreateStockCheckDialog({
  open,
  onOpenChange,
  branches,
  products,
  saving,
  onSubmit,
}: CreateStockCheckDialogProps) {
  const { tr } = useLocale();
  const [branch, setBranch] = useState(() => branches[0] || "Asosiy ombor");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<DraftRow[]>([]);

  useEffect(() => {
    if (!open) return;
    if (branches.length > 0 && !branches.includes(branch)) {
      setBranch(branches[0]);
    }
  }, [open, branches, branch]);

  const stockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      const normalized = normalizeBranchStock(p, branches);
      map.set(p.id, Number(normalized[branch] || 0));
    }
    return map;
  }, [products, branches, branch]);

  const handleBranchChange = (nextBranch: string) => {
    setBranch(nextBranch);
    setRows((prev) =>
      prev.map((r) => {
        const prod = products.find((p) => p.id === r.productId);
        if (!prod) return r;
        const normalized = normalizeBranchStock(prod, branches);
        return { ...r, expectedQty: Number(normalized[nextBranch] || 0) };
      }),
    );
  };

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    const existingIds = new Set(rows.map((r) => r.productId));
    return products
      .filter((p) => {
        if (existingIds.has(p.id)) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.sku || "").toLowerCase().includes(q) ||
          (p.barcode || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [products, rows, search]);

  const addProduct = (p: Product) => {
    const expected = stockMap.get(p.id) || 0;
    setRows((prev) => [
      {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        expectedQty: expected,
        countedQty: expected,
        unitPrice: Number(p.buyPrice || 0),
        note: "",
      },
      ...prev,
    ]);
    setSearch("");
  };

  const loadProductsIntoCheck = (onlyWithStock: boolean) => {
    const existingIds = new Set(rows.map((r) => r.productId));
    const additions: DraftRow[] = [];
    for (const p of products) {
      if (existingIds.has(p.id)) continue;
      const expected = stockMap.get(p.id) || 0;
      if (onlyWithStock && expected <= 0) continue;
      additions.push({
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        expectedQty: expected,
        countedQty: expected,
        unitPrice: Number(p.buyPrice || 0),
        note: "",
      });
    }
    setRows((prev) => [...prev, ...additions]);
  };

  const totals = useMemo(() => {
    let diffQty = 0;
    let diffAmount = 0;
    let mismatches = 0;
    for (const r of rows) {
      const dq = r.countedQty - r.expectedQty;
      if (dq !== 0) mismatches += 1;
      diffQty += dq;
      diffAmount += dq * r.unitPrice;
    }
    return { diffQty, diffAmount, mismatches };
  }, [rows]);

  const handleSave = async (status: StockCheckStatus) => {
    if (rows.length === 0) return;
    const ok = await onSubmit({
      branch,
      date,
      status,
      note: note.trim(),
      items: rows.map((r) => ({
        productId: r.productId,
        countedQty: r.countedQty,
        note: r.note,
      })),
    });
    if (ok) {
      setRows([]);
      setNote("");
      setSearch("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            {tr("Yangi inventarizatsiya (reviziya)", "Новая инвентаризация (ревизия)")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>{tr("Ombor / Filial *", "Склад / Филиал *")}</Label>
              <Select value={branch} onValueChange={handleBranchChange}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{tr("Sana", "Дата")}</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label>{tr("Izoh", "Примечание")}</Label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tr(
                  "Masalan: Oylik to'liq reviziya...",
                  "Например: ежемесячная ревизия...",
                )}
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && searchResults.length > 0) {
                      e.preventDefault();
                      const exact = searchResults.find(
                        (p) =>
                          p.sku?.toLowerCase() === search.trim().toLowerCase() ||
                          p.barcode?.toLowerCase() === search.trim().toLowerCase(),
                      );
                      addProduct(exact || searchResults[0]);
                    }
                  }}
                  placeholder={tr(
                    "Tovar nomi, SKU yoki barkodni yozib qo'shing...",
                    "Введите название, SKU или штрих-код...",
                  )}
                  className="pl-9 rounded-xl"
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl gap-1.5"
                  onClick={() => loadProductsIntoCheck(true)}
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  {tr("Qoldiqdagilarni yuklash", "Загрузить с остатком")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => loadProductsIntoCheck(false)}
                >
                  {tr("Barchasini yuklash", "Загрузить все")}
                </Button>
              </div>
            </div>

            {search.trim() && searchResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProduct(p)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-left text-xs hover:border-primary/50 hover:bg-accent/50 transition"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{p.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.sku || p.barcode || tr("Kodsiz", "Без кода")} ·{" "}
                        {tr("Hisobda:", "По учёту:")} {stockMap.get(p.id) || 0} {tr("dona", "шт.")}
                      </div>
                    </div>
                    <Plus className="h-3.5 w-3.5 text-primary shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border/60 overflow-hidden max-h-[340px] overflow-y-auto">
            <Table>
              <TableHeader className="bg-muted/40 sticky top-0 z-10">
                <TableRow>
                  <TableHead>{tr("Tovar", "Товар")}</TableHead>
                  <TableHead className="text-right w-24">{tr("Hisobda", "По учёту")}</TableHead>
                  <TableHead className="text-right w-32">
                    {tr("Haqiqiy (Sanalgan)", "Факт (Подсчёт)")}
                  </TableHead>
                  <TableHead className="text-right w-24">{tr("Farq", "Разница")}</TableHead>
                  <TableHead className="text-right w-32">
                    {tr("Summa farqi", "Разница суммы")}
                  </TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-8 text-xs text-muted-foreground"
                    >
                      {tr(
                        "Tekshiriladigan tovarlarni qidirib qo'shing yoki yuqoridagi tugma orqali yuklang.",
                        "Найдите и добавьте товары для проверки или загрузите кнопкой выше.",
                      )}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => {
                    const diff = r.countedQty - r.expectedQty;
                    const diffMoney = diff * r.unitPrice;
                    return (
                      <TableRow key={r.productId}>
                        <TableCell>
                          <div className="font-medium text-xs">{r.productName}</div>
                          {r.sku && (
                            <div className="text-[11px] text-muted-foreground font-mono">
                              {r.sku}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {formatNumber(r.expectedQty)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            min={0}
                            value={r.countedQty}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setRows((prev) =>
                                prev.map((it) =>
                                  it.productId === r.productId ? { ...it, countedQty: val } : it,
                                ),
                              );
                            }}
                            className="h-8 w-24 ml-auto text-right rounded-lg text-xs tabular-nums"
                          />
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          <span
                            className={
                              diff > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : diff < 0
                                  ? "text-destructive"
                                  : "text-muted-foreground"
                            }
                          >
                            {diff > 0 ? "+" : ""}
                            {formatNumber(diff)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          <span
                            className={
                              diffMoney > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : diffMoney < 0
                                  ? "text-destructive"
                                  : "text-muted-foreground"
                            }
                          >
                            {diffMoney > 0 ? "+" : ""}
                            {formatSom(diffMoney)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              setRows((prev) => prev.filter((it) => it.productId !== r.productId))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {rows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-3.5 py-2.5 text-xs">
              <div>
                {tr("Tekshirilmoqda:", "Проверяется:")} <strong>{rows.length}</strong>{" "}
                {tr("ta tovar · Tafovutli:", "товаров · С расхождением:")}{" "}
                <strong>{totals.mismatches}</strong> {tr("ta", "поз.")}
              </div>
              <div className="flex items-center gap-4">
                <span>
                  {tr("Miqdor farqi:", "Разница кол-ва:")}{" "}
                  <strong
                    className={
                      totals.diffQty > 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : totals.diffQty < 0
                          ? "text-destructive"
                          : ""
                    }
                  >
                    {totals.diffQty > 0 ? "+" : ""}
                    {formatNumber(totals.diffQty)} {tr("dona", "шт.")}
                  </strong>
                </span>
                <span>
                  {tr("Tannarx bo'yicha farq:", "Разница по себест.:")}{" "}
                  <strong
                    className={
                      totals.diffAmount > 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : totals.diffAmount < 0
                          ? "text-destructive"
                          : ""
                    }
                  >
                    {totals.diffAmount > 0 ? "+" : ""}
                    {formatSom(totals.diffAmount)}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={saving || rows.length === 0}
            className="rounded-xl"
            onClick={() => handleSave("Qoralama")}
          >
            {tr("Qoralama saqlash", "Сохранить черновик")}
          </Button>
          <Button
            type="button"
            disabled={saving || rows.length === 0}
            className="rounded-xl gap-1.5"
            onClick={() => handleSave("Tasdiqlangan")}
          >
            <CheckCircle2 className="h-4 w-4" />
            {saving
              ? tr("Saqlanmoqda...", "Сохранение...")
              : tr("Tasdiqlash va omborni yangilash", "Подтвердить и обновить склад")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
