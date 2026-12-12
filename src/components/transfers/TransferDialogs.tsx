import { ArrowLeftRight, ArrowRight, Building2, Plus, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { BranchesManagement } from "@/components/settings/BranchesManagement";
import { formatDate, formatDateTime, formatNumber } from "@/lib/constants";
import type { Product, StockTransfer } from "@/lib/types";
import { statusBadgeCls } from "./transfer-print";

export type DraftItem = {
  productId: string;
  productName: string;
  sku?: string | null;
  qty: number;
};

interface BranchesManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: string[];
  addBranch: (name: string) => void;
  updateBranch: (oldName: string, newName: string) => void;
  deleteBranch: (name: string) => void;
}

export function BranchesManagementDialog({
  open,
  onOpenChange,
  branches,
  addBranch,
  updateBranch,
  deleteBranch,
}: BranchesManagementDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Ombor va filiallarni boshqarish
          </DialogTitle>
        </DialogHeader>
        <BranchesManagement
          branches={branches}
          add={addBranch}
          update={updateBranch}
          remove={deleteBranch}
        />
      </DialogContent>
    </Dialog>
  );
}

interface CreateTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: string[];
  date: string;
  onDateChange: (value: string) => void;
  docStatus: "Tasdiqlangan" | "Kutilmoqda";
  onDocStatusChange: (value: "Tasdiqlangan" | "Kutilmoqda") => void;
  fromBranch: string;
  onFromBranchChange: (value: string) => void;
  toBranch: string;
  onToBranchChange: (value: string) => void;
  onSwapBranches: () => void;
  productQuery: string;
  onProductQueryChange: (value: string) => void;
  pickerProducts: Product[];
  productStockById: Map<string, Record<string, number>>;
  selectedProdId: string;
  onSelectedProdIdChange: (value: string) => void;
  selectedQty: number;
  onSelectedQtyChange: (value: number) => void;
  onAddDraftItem: () => void;
  draftItems: DraftItem[];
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
  date,
  onDateChange,
  docStatus,
  onDocStatusChange,
  fromBranch,
  onFromBranchChange,
  toBranch,
  onToBranchChange,
  onSwapBranches,
  productQuery,
  onProductQueryChange,
  pickerProducts,
  productStockById,
  selectedProdId,
  onSelectedProdIdChange,
  selectedQty,
  onSelectedQtyChange,
  onAddDraftItem,
  draftItems,
  onUpdateDraftItemQty,
  onRemoveDraftItem,
  note,
  onNoteChange,
  saving,
  onSubmit,
}: CreateTransferDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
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

          <div className="rounded-xl border border-border p-3 bg-muted/20 space-y-2.5">
            <Label className="text-xs font-semibold">
              Ko&apos;chiriladigan tovarlarni qo&apos;shish
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_90px_auto] gap-2 items-center">
              <Input
                value={productQuery}
                onChange={(e) => onProductQueryChange(e.target.value)}
                placeholder="Tovar qidirish..."
                className="h-9 text-xs min-w-0"
              />
              <Select value={selectedProdId} onValueChange={onSelectedProdIdChange}>
                <SelectTrigger className="h-9 w-full min-w-0 text-xs">
                  <SelectValue placeholder="Tovarni tanlang" />
                </SelectTrigger>
                <SelectContent className="w-[var(--radix-select-trigger-width)] max-h-64">
                  {pickerProducts.map((p) => {
                    const avail = productStockById.get(p.id)?.[fromBranch] || 0;
                    return (
                      <SelectItem key={p.id} value={p.id} className="text-xs">
                        {p.name} ({fromBranch}: {avail} dona)
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <Input
                type="number"
                min={1}
                value={selectedQty}
                onChange={(e) => onSelectedQtyChange(Math.max(1, Number(e.target.value) || 1))}
                className="h-9 text-xs"
              />
              <Button type="button" size="sm" onClick={onAddDraftItem} className="h-9 gap-1">
                <Plus className="h-3.5 w-3.5" />
                Qo&apos;shish
              </Button>
            </div>

            {draftItems.length > 0 && (
              <div className="border border-border rounded-lg overflow-hidden bg-background">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tovar</TableHead>
                      <TableHead className="text-right">Ombor qoldig&apos;i</TableHead>
                      <TableHead className="text-right w-28">Miqdor</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {draftItems.map((it) => {
                      const avail = productStockById.get(it.productId)?.[fromBranch] || 0;
                      const over = docStatus === "Tasdiqlangan" && it.qty > avail;
                      return (
                        <TableRow key={it.productId}>
                          <TableCell className="text-xs font-medium">{it.productName}</TableCell>
                          <TableCell
                            className={`text-right text-xs tabular-nums ${
                              over ? "text-destructive font-semibold" : "text-muted-foreground"
                            }`}
                          >
                            {avail} dona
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
                              className="h-8 text-xs text-right"
                            />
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

interface TransferDetailsDialogProps {
  transfer: StockTransfer | null;
  onClose: () => void;
  onPrint: (tr: StockTransfer) => void;
}

export function TransferDetailsDialog({ transfer, onClose, onPrint }: TransferDetailsDialogProps) {
  return (
    <Dialog
      open={Boolean(transfer)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-primary" />
            Ko&apos;chirish hujjati: {transfer?.id}
          </DialogTitle>
        </DialogHeader>

        {transfer && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Sana: {formatDate(transfer.date)}</span>
                <Badge className={`text-[10px] border-none ${statusBadgeCls(transfer.status)}`}>
                  {transfer.status}
                </Badge>
              </div>
              <div className="flex items-center gap-2 font-semibold text-sm pt-1">
                <span>{transfer.fromBranch}</span>
                <ArrowRight className="h-4 w-4 text-primary" />
                <span>{transfer.toBranch}</span>
              </div>
              <p className="text-muted-foreground">
                Yaratdi: {transfer.createdByName || "—"} · {formatDateTime(transfer.createdAt)}
              </p>
              {transfer.confirmedByName && (
                <p className="text-muted-foreground">
                  Tasdiqladi: {transfer.confirmedByName}
                  {transfer.confirmedAt ? ` (${formatDateTime(transfer.confirmedAt)})` : ""}
                </p>
              )}
              {transfer.note && <p className="text-foreground pt-1">Izoh: {transfer.note}</p>}
            </div>

            <div className="border border-border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tovar</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Miqdor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transfer.items.map((it) => (
                    <TableRow key={it.productId}>
                      <TableCell className="text-xs font-medium">{it.productName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {it.sku || "—"}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {formatNumber(it.qty)} dona
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <DialogFooter>
          {transfer && (
            <Button variant="outline" className="gap-1.5" onClick={() => onPrint(transfer)}>
              <Printer className="h-4 w-4" />
              Nakladnoy chop etish
            </Button>
          )}
          <Button onClick={onClose}>Yopish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
