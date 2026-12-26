import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatDateTime, formatNumber, formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { StockCheck } from "@/lib/types";

interface StockCheckDetailsDialogProps {
  check: StockCheck | null;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  onConfirm: (id: string) => Promise<void>;
}

export function StockCheckDetailsDialog({
  check,
  onOpenChange,
  busy,
  onConfirm,
}: StockCheckDetailsDialogProps) {
  const { isRu, tr } = useLocale();
  if (!check) return null;
  const statusLabel = !isRu
    ? check.status
    : check.status === "Tasdiqlangan"
      ? "Подтверждена"
      : "Черновик";
  return (
    <Dialog open={!!check} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span>
              {tr("Reviziya hujjati", "Документ ревизии")} · {check.branch}
            </span>
            <Badge
              variant={check.status === "Tasdiqlangan" ? "default" : "secondary"}
              className="rounded-lg"
            >
              {statusLabel}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs rounded-xl bg-muted/30 p-3">
            <div>
              <div className="text-muted-foreground">{tr("Sana", "Дата")}</div>
              <div className="font-medium mt-0.5">{formatDate(check.date)}</div>
            </div>
            <div>
              <div className="text-muted-foreground">{tr("Yaratuvchi", "Создал")}</div>
              <div className="font-medium mt-0.5">{check.createdByName || "—"}</div>
            </div>
            <div>
              <div className="text-muted-foreground">{tr("Miqdor farqi", "Разница кол-ва")}</div>
              <div
                className={`font-semibold mt-0.5 ${check.totalDiffQty < 0 ? "text-destructive" : check.totalDiffQty > 0 ? "text-emerald-600 dark:text-emerald-400" : ""}`}
              >
                {check.totalDiffQty > 0 ? "+" : ""}
                {formatNumber(check.totalDiffQty)} {tr("dona", "шт.")}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">{tr("Summa farqi", "Разница суммы")}</div>
              <div
                className={`font-semibold mt-0.5 ${check.totalDiffAmount < 0 ? "text-destructive" : check.totalDiffAmount > 0 ? "text-emerald-600 dark:text-emerald-400" : ""}`}
              >
                {check.totalDiffAmount > 0 ? "+" : ""}
                {formatSom(check.totalDiffAmount)}
              </div>
            </div>
          </div>

          {check.note && (
            <div className="text-xs text-muted-foreground rounded-xl border border-border/60 px-3 py-2">
              {tr("Izoh:", "Примечание:")} {check.note}
            </div>
          )}

          {check.confirmedAt && (
            <div className="text-[11px] text-muted-foreground">
              {tr("Tasdiqlangan:", "Подтверждена:")} {formatDateTime(check.confirmedAt)} (
              {check.confirmedByName || "Admin"})
            </div>
          )}

          <div className="rounded-xl border border-border/60 overflow-hidden max-h-[340px] overflow-y-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>{tr("Tovar", "Товар")}</TableHead>
                  <TableHead className="text-right">{tr("Hisobda", "По учёту")}</TableHead>
                  <TableHead className="text-right">{tr("Sanalgan", "Подсчитано")}</TableHead>
                  <TableHead className="text-right">{tr("Farq", "Разница")}</TableHead>
                  <TableHead className="text-right">{tr("Summa farqi", "Разница суммы")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {check.items.map((it) => (
                  <TableRow key={it.productId}>
                    <TableCell>
                      <div className="font-medium text-xs">{it.productName}</div>
                      {it.sku && (
                        <div className="text-[11px] text-muted-foreground font-mono">{it.sku}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      {formatNumber(it.expectedQty)}
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums font-medium">
                      {formatNumber(it.countedQty)}
                    </TableCell>
                    <TableCell
                      className={`text-right text-xs tabular-nums font-semibold ${it.diffQty < 0 ? "text-destructive" : it.diffQty > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}
                    >
                      {it.diffQty > 0 ? "+" : ""}
                      {formatNumber(it.diffQty)}
                    </TableCell>
                    <TableCell
                      className={`text-right text-xs tabular-nums ${it.diffAmount < 0 ? "text-destructive" : it.diffAmount > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}
                    >
                      {it.diffAmount > 0 ? "+" : ""}
                      {formatSom(it.diffAmount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
            {tr("Yopish", "Закрыть")}
          </Button>
          {check.status === "Qoralama" && (
            <Button
              disabled={busy}
              className="rounded-xl gap-1.5"
              onClick={() => onConfirm(check.id)}
            >
              <CheckCircle2 className="h-4 w-4" />
              {busy
                ? tr("Tasdiqlanmoqda...", "Подтверждение...")
                : tr("Tasdiqlash va omborni yangilash", "Подтвердить и обновить склад")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
