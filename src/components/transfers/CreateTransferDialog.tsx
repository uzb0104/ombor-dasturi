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
  const [pickerOpen, setPickerOpen] = useState(false);
  const totalDraftUnits = draftItems.reduce((s, it) => s + (Number(it.qty) || 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-primary" />
            Yangi filialga ko&apos;chirish hujjati
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {branches.length < 2 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              Ko&apos;chirish uchun kamida 2 ta ombor/filial bo&apos;lishi kerak. Yuqoridagi{" "}
              <b>Filiallar</b> tugmasi orqali yangi filial qo&apos;shing.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Sana</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => onDateChange(e.target.value)}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Hujjat holati</Label>
              <Select
                value={docStatus}
                onValueChange={(v) => onDocStatusChange(v as "Tasdiqlangan" | "Kutilmoqda")}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Tasdiqlangan">Darhol o&apos;tkazish (Tasdiqlangan)</SelectItem>
                  <SelectItem value="Kutilmoqda">Yo&apos;lda (Kutilmoqda)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div>
              <Label className="text-xs">Qayerdan (Chiqish ombori) *</Label>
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
              title="Almashtirish"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </Button>
            <div>
              <Label className="text-xs">Qayerga (Qabul qiluvchi filial) *</Label>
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
                  Ko&apos;chiriladigan tovarlar ({draftItems.length} xil ·{" "}
                  {formatNumber(totalDraftUnits)} dona)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Ombordagi barcha {formatNumber(products.length)} xil tovardan keraklisini soni
                  bilan tanlang
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setPickerOpen(true)}
                className="h-9 gap-1.5"
              >
                <PackagePlus className="h-4 w-4" />
                Tovarlar tanlash
              </Button>
            </div>

            {draftItems.length === 0 ? (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="w-full rounded-lg border border-dashed border-border/80 bg-background/60 py-6 text-center text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition cursor-pointer"
              >
                Hali tovar tanlanmagan. <b>&quot;Tovarlar tanlash&quot;</b> tugmasini bosing.
              </button>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden bg-background">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tovar</TableHead>
                      <TableHead className="text-right">Ombor qoldig&apos;i</TableHead>
                      <TableHead className="text-right w-28">Miqdor</TableHead>
                      <TableHead className="w-36 hidden sm:table-cell">Qoladigan zaxira</TableHead>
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
                            {formatNumber(avail)} dona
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
                                  {over ? "Yetmaydi" : `${formatNumber(remaining)} qoladi`}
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
            <Label className="text-xs">Izoh (ixtiyoriy)</Label>
            <Input
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="Masalan: Filial 1 vitrina to'ldirish uchun..."
              className="mt-1 h-9 text-xs"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button onClick={onSubmit} disabled={saving || branches.length < 2}>
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
