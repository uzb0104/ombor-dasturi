import { Receipt, Check, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatSom } from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import type { Sale } from "@/lib/types";
import { getPaymentLabel } from "./thermal-receipt";

export interface PendingCheckoutData {
  salePayload: Sale;
  cashForReceipt: number;
  customerName: string | null;
  itemsCount: number;
  changeAmount: number;
}

interface SalesPosCheckoutConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: PendingCheckoutData | null;
  onConfirm: (withReceipt: boolean) => void;
}

export function SalesPosCheckoutConfirmDialog({
  open,
  onOpenChange,
  pending,
  onConfirm,
}: SalesPosCheckoutConfirmDialogProps) {
  const { lang } = useLang();

  if (!pending) return null;

  const { salePayload, customerName, itemsCount, changeAmount } = pending;
  const paymentLabel = getPaymentLabel(salePayload.paymentType, lang);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden bg-background border-border/80 shadow-2xl gap-0">
        <DialogHeader className="p-5 pb-3 pr-11 border-b border-border/60 bg-muted/20 text-left">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                {lang === "ru" ? "Нужен ли чек?" : "Chek chiqarish kerakmi?"}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {lang === "ru"
                  ? "Выберите, распечатать чек или просто сохранить продажу"
                  : "Chek chiqarilsinmi yoki cheksiz saqlansinmi?"}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="p-5 space-y-2.5 text-sm">
          <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                {lang === "ru" ? "Итого к оплате:" : "Jami to'lov:"}
              </span>
              <span className="text-lg font-black text-primary tabular-nums">
                {formatSom(salePayload.total)}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {lang === "ru" ? "Способ оплаты:" : "To'lov turi:"}
              </span>
              <Badge variant="secondary" className="text-[11px] font-semibold">
                {paymentLabel}
              </Badge>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {lang === "ru" ? "Позиций:" : "Mahsulotlar:"}
              </span>
              <span className="font-semibold text-foreground">
                {itemsCount} {lang === "ru" ? "наим." : "xil"}
              </span>
            </div>

            {customerName && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {lang === "ru" ? "Клиент:" : "Mijoz:"}
                </span>
                <span className="font-semibold text-foreground truncate max-w-[200px]">
                  {customerName}
                </span>
              </div>
            )}

            {changeAmount > 0 && (
              <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border/60">
                <span className="text-muted-foreground">
                  {lang === "ru" ? "Сдача клиенту:" : "Qaytim:"}
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatSom(changeAmount)}
                </span>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="p-4 bg-muted/30 border-t border-border/60 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end sm:space-x-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onConfirm(false)}
            className="w-full sm:w-auto"
          >
            <X className="h-4 w-4 mr-1.5 text-muted-foreground" />
            {lang === "ru" ? "Нет, сохранить без чека" : "Yo'q, cheksiz saqlash"}
          </Button>
          <Button
            type="button"
            variant="default"
            onClick={() => onConfirm(true)}
            className="w-full sm:w-auto font-bold"
          >
            <Check className="h-4 w-4 mr-1.5" />
            {lang === "ru" ? "Да, выдать чек" : "Ha, chek chiqarish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
