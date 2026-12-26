import { ArrowLeftRight, ArrowRight, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { formatDate, formatDateTime, formatNumber } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { StockTransfer } from "@/lib/types";
import { statusBadgeCls, transferStatusLabel } from "./transfer-print";

interface TransferDetailsDialogProps {
  transfer: StockTransfer | null;
  onClose: () => void;
  onPrint: (tr: StockTransfer) => void;
}

export function TransferDetailsDialog({ transfer, onClose, onPrint }: TransferDetailsDialogProps) {
  const { isRu, tr } = useLocale();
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
            {tr("Ko'chirish hujjati:", "Документ перемещения:")} {transfer?.id}
          </DialogTitle>
        </DialogHeader>

        {transfer && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {tr("Sana:", "Дата:")} {formatDate(transfer.date)}
                </span>
                <Badge className={`text-[10px] border-none ${statusBadgeCls(transfer.status)}`}>
                  {transferStatusLabel(transfer.status, isRu)}
                </Badge>
              </div>
              <div className="flex items-center gap-2 font-semibold text-sm pt-1">
                <span>{transfer.fromBranch}</span>
                <ArrowRight className="h-4 w-4 text-primary" />
                <span>{transfer.toBranch}</span>
              </div>
              <p className="text-muted-foreground">
                {tr("Yaratdi:", "Создал:")} {transfer.createdByName || "—"} ·{" "}
                {formatDateTime(transfer.createdAt)}
              </p>
              {transfer.confirmedByName && (
                <p className="text-muted-foreground">
                  {tr("Tasdiqladi:", "Подтвердил:")} {transfer.confirmedByName}
                  {transfer.confirmedAt ? ` (${formatDateTime(transfer.confirmedAt)})` : ""}
                </p>
              )}
              {transfer.note && (
                <p className="text-foreground pt-1">
                  {tr("Izoh:", "Примечание:")} {transfer.note}
                </p>
              )}
            </div>

            <div className="border border-border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tr("Tovar", "Товар")}</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">{tr("Miqdor", "Количество")}</TableHead>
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
                        {formatNumber(it.qty)} {tr("dona", "шт.")}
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
              {tr("Nakladnoy chop etish", "Печать накладной")}
            </Button>
          )}
          <Button onClick={onClose}>{tr("Yopish", "Закрыть")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
