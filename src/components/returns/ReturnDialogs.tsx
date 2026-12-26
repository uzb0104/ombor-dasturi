import { RotateCcw } from "lucide-react";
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
import { formatDateTime, formatSom, formatUnit } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Sale, SaleReturn } from "@/lib/types";

export interface ReturnSaleRow {
  productId: string;
  productName: string;
  soldQty: number;
  alreadyReturned: number;
  remaining: number;
  unitRefund: number;
  buyPrice: number;
}

export interface ReturnSummary {
  totalRefund: number;
  profitReduction: number;
  debtReduction: number;
  totalQty: number;
}

export type ReturnPaymentMethod = "Naqd" | "Karta" | "O'tkazma" | "Qarzdan chegirish";

interface CreateReturnDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saleSearch: string;
  onSaleSearchChange: (value: string) => void;
  selectedSaleId: string;
  onSelectSale: (saleId: string) => void;
  selectedSale: Sale | undefined;
  pickerSales: Sale[];
  formatSaleOption: (sale: Sale) => string;
  branches: string[];
  targetBranch: string;
  onTargetBranchChange: (value: string) => void;
  paymentMethod: ReturnPaymentMethod;
  onPaymentMethodChange: (value: ReturnPaymentMethod) => void;
  returnDate: string;
  onReturnDateChange: (value: string) => void;
  saleRows: ReturnSaleRow[];
  qtyMap: Record<string, number>;
  onQtyChange: (productId: string, qty: number) => void;
  reason: string;
  onReasonChange: (value: string) => void;
  returnSummary: ReturnSummary;
  saving: boolean;
  onSubmit: () => void;
}

export function CreateReturnDialog({
  open,
  onOpenChange,
  saleSearch,
  onSaleSearchChange,
  selectedSaleId,
  onSelectSale,
  selectedSale,
  pickerSales,
  formatSaleOption,
  branches,
  targetBranch,
  onTargetBranchChange,
  paymentMethod,
  onPaymentMethodChange,
  returnDate,
  onReturnDateChange,
  saleRows,
  qtyMap,
  onQtyChange,
  reason,
  onReasonChange,
  returnSummary,
  saving,
  onSubmit,
}: CreateReturnDialogProps) {
  const { tr } = useLocale();
  const isAutoStore = useStore((s) => s.businessType) === "auto";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-amber-500" />
            {tr("Sotuvdan tovar qaytarish (Vozvrat)", "Возврат товара из продажи")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <Label className="text-xs">{tr("Sotuvni qidirish", "Поиск продажи")}</Label>
              <Input
                value={saleSearch}
                onChange={(e) => onSaleSearchChange(e.target.value)}
                placeholder={tr("Tovar, mijoz yoki sana...", "Товар, клиент или дата...")}
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div className="min-w-0">
              <Label className="text-xs">{tr("Sotuv hujjati *", "Документ продажи *")}</Label>
              <Select value={selectedSaleId} onValueChange={onSelectSale}>
                <SelectTrigger className="mt-1 h-9 w-full min-w-0 text-xs">
                  <SelectValue placeholder={tr("Sotuvni tanlang", "Выберите продажу")} />
                </SelectTrigger>
                <SelectContent className="w-[var(--radix-select-trigger-width)] max-h-64">
                  {pickerSales.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                      {tr("Mos sotuv topilmadi", "Подходящих продаж не найдено")}
                    </div>
                  ) : (
                    pickerSales.map((s) => (
                      <SelectItem key={s.id} value={s.id} className="text-xs">
                        {formatSaleOption(s)}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="min-w-0">
              <Label className="text-xs">{tr("Qabul qiluvchi filial", "Принимающий филиал")}</Label>
              <Select value={targetBranch} onValueChange={onTargetBranchChange}>
                <SelectTrigger className="mt-1 h-9 w-full min-w-0 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {branches.map((b) => (
                    <SelectItem key={b} value={b} className="text-xs">
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0">
              <Label className="text-xs">{tr("Qaytarish usuli", "Способ возврата")}</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => onPaymentMethodChange(v as ReturnPaymentMethod)}
              >
                <SelectTrigger className="mt-1 h-9 w-full min-w-0 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Naqd" className="text-xs">
                    {tr("Naqd pul", "Наличные")}
                  </SelectItem>
                  <SelectItem value="Karta" className="text-xs">
                    {tr("Karta", "Карта")}
                  </SelectItem>
                  <SelectItem value="O'tkazma" className="text-xs">
                    {tr("O'tkazma", "Перевод")}
                  </SelectItem>
                  <SelectItem value="Qarzdan chegirish" className="text-xs">
                    {tr("Qarzdan chegirish", "Списание с долга")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0">
              <Label className="text-xs">{tr("Sana", "Дата")}</Label>
              <Input
                type="date"
                value={returnDate}
                onChange={(e) => onReturnDateChange(e.target.value)}
                className="mt-1 h-9 w-full text-xs"
              />
            </div>
          </div>

          {selectedSale && (
            <div className="border border-border rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tr("Tovar", "Товар")}</TableHead>
                    <TableHead className="text-right">{tr("Sotilgan", "Продано")}</TableHead>
                    <TableHead className="text-right">{tr("Mumkin", "Доступно")}</TableHead>
                    <TableHead className="text-right">
                      {tr("1 dona narxi", "Цена за ед.")}
                    </TableHead>
                    <TableHead className="text-right w-28">{tr("Qaytarish", "Возврат")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {saleRows.map((row) => (
                    <TableRow key={row.productId}>
                      <TableCell className="text-xs font-medium">{row.productName}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {row.soldQty}
                        {row.alreadyReturned > 0 ? ` (-${row.alreadyReturned})` : ""}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {row.remaining}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {formatSom(row.unitRefund)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min={0}
                          max={row.remaining}
                          disabled={row.remaining <= 0}
                          value={qtyMap[row.productId] ?? 0}
                          onChange={(e) => {
                            const raw = Math.max(0, Number(e.target.value) || 0);
                            onQtyChange(row.productId, Math.min(row.remaining, raw));
                          }}
                          className="h-8 text-xs text-right"
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <div>
            <Label className="text-xs">
              {tr("Qaytarish sababi (ixtiyoriy)", "Причина возврата (необяз.)")}
            </Label>
            <Input
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder={
                isAutoStore
                  ? tr(
                      "Masalan: Avtomobilga mos kelmadi, zavod brak...",
                      "Например: Не подошло к авто, заводской брак...",
                    )
                  : tr(
                      "Masalan: O'lchami to'g'ri kelmadi, ortiqcha qoldi...",
                      "Например: Не подошёл размер, лишнее...",
                    )
              }
              className="mt-1 h-9 text-xs"
            />
          </div>

          {selectedSale && returnSummary.totalQty > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {tr("Jami qaytariladigan summa:", "Общая сумма возврата:")}
                </span>
                <span className="font-bold text-foreground">
                  {formatSom(returnSummary.totalRefund)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {tr("Sotuv foydasidan ayriladi:", "Вычет из прибыли продажи:")}
                </span>
                <span className="font-semibold text-destructive">
                  -{formatSom(returnSummary.profitReduction)}
                </span>
              </div>
              {returnSummary.debtReduction > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {tr("Mijoz qarzidan ayriladi:", "Списание с долга клиента:")}
                  </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    -{formatSom(returnSummary.debtReduction)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button
            onClick={onSubmit}
            disabled={saving || !selectedSale || returnSummary.totalQty === 0}
          >
            {saving
              ? tr("Saqlanmoqda...", "Сохранение...")
              : tr("Vozvratni tasdiqlash", "Подтвердить возврат")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ReturnDetailsDialogProps {
  viewingReturn: SaleReturn | null;
  onClose: () => void;
}

export function ReturnDetailsDialog({ viewingReturn, onClose }: ReturnDetailsDialogProps) {
  const { isRu, tr } = useLocale();
  const methodLabel = (m: string) => {
    if (!isRu) return m;
    if (m === "Naqd") return "Наличные";
    if (m === "Karta") return "Карта";
    if (m === "O'tkazma") return "Перевод";
    if (m === "Qarzdan chegirish") return "Списание с долга";
    return m;
  };
  return (
    <Dialog
      open={Boolean(viewingReturn)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-amber-500" />
            {tr("Vozvrat hujjati:", "Документ возврата:")} {viewingReturn?.id}
          </DialogTitle>
        </DialogHeader>

        {viewingReturn && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <p>
                <b>{tr("Sotuv ID:", "ID продажи:")}</b>{" "}
                <span className="font-mono">{viewingReturn.saleId}</span> ·{" "}
                <b>{tr("Mijoz:", "Клиент:")}</b> {viewingReturn.customerName}
              </p>
              <p>
                <b>{tr("Filial:", "Филиал:")}</b> {viewingReturn.branch} ·{" "}
                <b>{tr("Usul:", "Способ:")}</b> {methodLabel(viewingReturn.paymentMethod)}
              </p>
              <p>
                <b>{tr("Qabul qildi:", "Принял:")}</b> {viewingReturn.createdByName || "—"} ·{" "}
                {formatDateTime(viewingReturn.createdAt)}
              </p>
              {viewingReturn.reason && (
                <p>
                  <b>{tr("Sabab:", "Причина:")}</b> {viewingReturn.reason}
                </p>
              )}
            </div>

            <div className="border border-border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tr("Tovar", "Товар")}</TableHead>
                    <TableHead className="text-right">{tr("Soni", "Кол-во")}</TableHead>
                    <TableHead className="text-right">{tr("Summa", "Сумма")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewingReturn.items.map((it) => (
                    <TableRow key={it.productId}>
                      <TableCell className="text-xs font-medium">{it.productName}</TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {it.qty} {formatUnit("dona", isRu)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {formatSom(it.refundAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button onClick={onClose}>{tr("Yopish", "Закрыть")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
