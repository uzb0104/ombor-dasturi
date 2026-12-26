import { useState } from "react";
import { ArrowLeftRight, PackagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { formatNumber } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { TransferProductPickerDialog } from "./TransferProductPickerDialog";

export type DraftItem = {
  productId: string;
  productName: string;
  sku?: string | null;
  qty: number;
};

interface CreateTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: string[];
  products: Product[];
  categories: string[];
  date: string;
  onDateChange: (value: string) => void;
  docStatus: "Tasdiqlangan" | "Kutilmoqda";
  onDocStatusChange: (value: "Tasdiqlangan" | "Kutilmoqda") => void;
  fromBranch: string;
  onFromBranchChange: (value: string) => void;
  toBranch: string;
  onToBranchChange: (value: string) => void;
  onSwapBranches: () => void;
  productStockById: Map<string, Record<string, number>>;
  draftItems: DraftItem[];
  onSetDraftItems: (items: DraftItem[]) => void;
  onUpdateDraftItemQty: (productId: string, qty: number) => void;
  onRemoveDraftItem: (productId: string) => void;
  note: string;
  onNoteChange: (value: string) => void;
  saving: boolean;
  onSubmit: () => void;
}

export function CreateTransferDialog({
  open,
  onOpenChange,
  branches,
  products,
  categories,
  date,
  onDateChange,
  docStatus,
  onDocStatusChange,
  fromBranch,
  onFromBranchChange,
  toBranch,
  onToBranchChange,
  onSwapBranches,
  productStockById,
  draftItems,
  onSetDraftItems,
  onUpdateDraftItemQty,
  onRemoveDraftItem,
  note,
  onNoteChange,
  saving,
  onSubmit,
}: CreateTransferDialogProps) {
  const { isRu, tr } = useLocale();
  const [pickerOpen, setPickerOpen] = useState(false);
  const totalDraftUnits = draftItems.reduce((s, it) => s + (Number(it.qty) || 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-primary" />
            {tr("Yangi filialga ko'chirish hujjati", "Новый документ перемещения")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {branches.length < 2 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              {isRu ? (
                <>
                  Для перемещения необходимо минимум 2 склада/филиала. Добавьте новый филиал через
                  кнопку <b>Филиалы</b> выше.
                </>
              ) : (
                <>
                  Ko&apos;chirish uchun kamida 2 ta ombor/filial bo&apos;lishi kerak. Yuqoridagi{" "}
                  <b>Filiallar</b> tugmasi orqali yangi filial qo&apos;shing.
                </>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{tr("Sana", "Дата")}</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => onDateChange(e.target.value)}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">{tr("Hujjat holati", "Статус документа")}</Label>
              <Select
                value={docStatus}
                onValueChange={(v) => onDocStatusChange(v as "Tasdiqlangan" | "Kutilmoqda")}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Tasdiqlangan">
                    {tr("Darhol o'tkazish (Tasdiqlangan)", "Провести сразу (Подтверждён)")}
                  </SelectItem>
                  <SelectItem value="Kutilmoqda">
                    {tr("Yo'lda (Kutilmoqda)", "В пути (В ожидании)")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div>
              <Label className="text-xs">
                {tr("Qayerdan (Chiqish ombori) *", "Откуда (Склад отправления) *")}
              </Label>
              <Select value={fromBranch} onValueChange={onFromBranchChange}>
                <SelectTrigger className="mt-1 h-9 text-xs">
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
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9 shrink-0 mx-auto"
              onClick={onSwapBranches}
              title={tr("Almashtirish", "Поменять местами")}
            >
              <ArrowLeftRight className="h-4 w-4" />
            </Button>
            <div>
              <Label className="text-xs">
                {tr("Qayerga (Qabul qiluvchi filial) *", "Куда (Филиал получения) *")}
              </Label>
              <Select value={toBranch} onValueChange={onToBranchChange}>
                <SelectTrigger className="mt-1 h-9 text-xs">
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
          </div>

          <div className="rounded-xl border border-border p-3.5 bg-muted/20 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label className="text-xs font-semibold">
                  {tr(
                    `Ko'chiriladigan tovarlar (${draftItems.length} xil · ${formatNumber(totalDraftUnits)} dona)`,
                    `Перемещаемые товары (${draftItems.length} поз. · ${formatNumber(totalDraftUnits)} шт.)`,
                  )}
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  {tr(
                    `Ombordagi barcha ${formatNumber(products.length)} xil tovardan keraklisini soni bilan tanlang`,
                    `Выберите нужные товары и количество из ${formatNumber(products.length)} позиций на складе`,
                  )}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setPickerOpen(true)}
                className="h-9 gap-1.5"
              >
                <PackagePlus className="h-4 w-4" />
                {tr("Tovarlar tanlash", "Выбрать товары")}
              </Button>
            </div>

            {draftItems.length === 0 ? (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="w-full rounded-lg border border-dashed border-border/80 bg-background/60 py-6 text-center text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition cursor-pointer"
              >
                {isRu ? (
                  <>
                    Товары ещё не выбраны. Нажмите кнопку <b>«Выбрать товары»</b>.
                  </>
                ) : (
                  <>
                    Hali tovar tanlanmagan. <b>&quot;Tovarlar tanlash&quot;</b> tugmasini bosing.
                  </>
                )}
              </button>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden bg-background">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tr("Tovar", "Товар")}</TableHead>
                      <TableHead className="text-right">
                        {tr("Ombor qoldig'i", "Остаток на складе")}
                      </TableHead>
                      <TableHead className="text-right w-28">{tr("Miqdor", "Кол-во")}</TableHead>
                      <TableHead className="w-36 hidden sm:table-cell">
                        {tr("Qoladigan zaxira", "Останется")}
                      </TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {draftItems.map((it) => {
                      const avail = productStockById.get(it.productId)?.[fromBranch] || 0;
                      const over = docStatus === "Tasdiqlangan" && it.qty > avail;
                      const pct =
                        avail > 0 ? Math.min(100, Math.round((it.qty / avail) * 100)) : 100;
                      const remaining = avail - it.qty;
                      return (
                        <TableRow key={it.productId}>
                          <TableCell className="text-xs font-medium">{it.productName}</TableCell>
                          <TableCell
                            className={`text-right text-xs tabular-nums ${
                              over ? "text-destructive font-semibold" : "text-muted-foreground"
                            }`}
                          >
                            {formatNumber(avail)} {tr("dona", "шт.")}
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              min={1}
                              value={it.qty}
                              onChange={(e) =>
                                onUpdateDraftItemQty(
                                  it.productId,
                                  Math.max(1, Number(e.target.value) || 1),
                                )
                              }
                              className={`h-8 text-xs text-right tabular-nums ${
                                over ? "border-destructive text-destructive" : ""
                              }`}
                            />
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] tabular-nums">
                                <span
                                  className={
                                    over
                                      ? "text-destructive font-semibold"
                                      : "text-emerald-600 dark:text-emerald-400"
                                  }
                                >
                                  {over
                                    ? tr("Yetmaydi", "Не хватает")
                                    : `${formatNumber(remaining)} ${tr("qoladi", "ост.")}`}
                                </span>
                                <span className="text-muted-foreground">{pct}%</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  className={`h-full transition-all ${
                                    over
                                      ? "bg-destructive"
                                      : pct >= 85
                                        ? "bg-amber-500"
                                        : "bg-primary"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive"
                              onClick={() => onRemoveDraftItem(it.productId)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          <TransferProductPickerDialog
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            products={products}
            categories={categories}
            productStockById={productStockById}
            fromBranch={fromBranch}
            toBranch={toBranch}
            docStatus={docStatus}
            existingItems={draftItems}
            onConfirmSelection={onSetDraftItems}
          />

          <div>
            <Label className="text-xs">{tr("Izoh (ixtiyoriy)", "Примечание (необяз.)")}</Label>
            <Input
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder={tr(
                "Masalan: Filial 1 vitrina to'ldirish uchun...",
                "Например: пополнение витрины Филиал 1...",
              )}
              className="mt-1 h-9 text-xs"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button onClick={onSubmit} disabled={saving || branches.length < 2}>
            {saving ? tr("Saqlanmoqda...", "Сохранение...") : tr("Saqlash", "Сохранить")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
