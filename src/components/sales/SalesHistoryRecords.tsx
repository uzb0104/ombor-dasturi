import { Eye, RotateCcw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatSom, formatUnit, getProductUnit } from "@/lib/constants";
import { getDateLocale, useLocale } from "@/lib/i18n";
import { getPaymentLabel } from "./thermal-receipt";
import type { Product, Sale } from "@/lib/types";

interface SalesHistoryRecordsProps {
  sales: Sale[];
  products: Product[];
  page: number;
  pageSize: number;
  isAutoStore: boolean;
  canReturn: boolean;
  onPreview: (sale: Sale) => void;
  onReturn: (saleId: string) => void;
  onDelete: (saleId: string) => void;
}

/** Renders sales history records as mobile cards (< md) and desktop table (>= md). */
export function SalesHistoryRecords({
  sales,
  products,
  page,
  pageSize,
  isAutoStore,
  canReturn,
  onPreview,
  onReturn,
  onDelete,
}: SalesHistoryRecordsProps) {
  const { lang, isRu, tr } = useLocale();
  const locale = getDateLocale();
  return (
    <>
      <div className="md:hidden space-y-2.5">
        {sales.length === 0 ? (
          <div className="rounded-xl border border-border/60 py-10 text-center text-sm text-muted-foreground">
            {tr("Sotuvlar topilmadi.", "Продажи не найдены.")}
          </div>
        ) : (
          sales.map((sale, idx) => {
            const isDebt = sale.paymentType === "Qarz";
            const paid = isDebt ? (sale.paid ?? 0) : sale.total;
            const remaining = isDebt ? Math.max(0, sale.total - paid) : 0;
            const orderNumber = (page - 1) * pageSize + idx + 1;
            return (
              <div
                key={sale.id}
                className="rounded-2xl border border-border/70 bg-card/80 p-3 space-y-2 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex h-6 px-2 items-center justify-center rounded-md bg-muted font-bold text-foreground tabular-nums">
                      #{orderNumber}
                    </span>
                    <span>
                      {formatDate(sale.date)} ·{" "}
                      {new Date(sale.date).toLocaleTimeString(locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <Badge
                    variant={
                      sale.paymentType === "Qarz"
                        ? "destructive"
                        : sale.paymentType === "Karta"
                          ? "secondary"
                          : "outline"
                    }
                    className="text-[10px]"
                  >
                    {getPaymentLabel(sale.paymentType, lang)}
                  </Badge>
                </div>

                <div className="space-y-1 text-xs">
                  {sale.items.slice(0, 3).map((item, itemIdx) => {
                    const p = products.find((prod) => prod.id === item.productId);
                    const name = p?.name || item.productName || tr("Mahsulot", "Товар");
                    return (
                      <div key={itemIdx} className="flex justify-between gap-2">
                        <span className="font-semibold text-foreground truncate">{name}</span>
                        <span className="text-muted-foreground shrink-0 tabular-nums">
                          {item.qty} {formatUnit(getProductUnit(p), isRu)}
                        </span>
                      </div>
                    );
                  })}
                  {sale.items.length > 3 && (
                    <div className="text-[11px] text-primary font-medium">
                      + {tr("yana", "ещё")} {sale.items.length - 3} {tr("ta tovar", "поз.")}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2">
                  <div className="text-xs">
                    <div className="font-extrabold text-foreground tabular-nums">
                      {formatSom(sale.total)}
                    </div>
                    {remaining > 0 && (
                      <div className="text-[11px] font-semibold text-destructive tabular-nums">
                        {tr("Qarz:", "Долг:")} {formatSom(remaining)}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-lg"
                      onClick={() => onPreview(sale)}
                      title={tr("Chek", "Чек")}
                    >
                      <Eye className="h-3.5 w-3.5 text-primary" />
                    </Button>
                    {canReturn && (
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-lg"
                        onClick={() => onReturn(sale.id)}
                        title={tr("Vozvrat", "Возврат")}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-lg text-destructive"
                      onClick={() => onDelete(sale.id)}
                      title={tr("Bekor qilish", "Отменить")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="hidden md:block overflow-x-auto rounded-xl border border-border/60">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="w-14 text-center font-bold">№</TableHead>
              <TableHead className="w-32 font-bold">{tr("Sana", "Дата")}</TableHead>
              <TableHead className="min-w-64 font-bold">
                {tr("Xarid qilingan tovarlar", "Купленные товары")}
              </TableHead>
              <TableHead className="text-right font-bold w-20">{tr("Soni", "Кол-во")}</TableHead>
              <TableHead className="text-right font-bold w-32">
                {tr("Jami summa", "Итого")}
              </TableHead>
              <TableHead className="text-right font-bold w-28">
                {tr("To'langan", "Оплачено")}
              </TableHead>
              <TableHead className="text-right font-bold w-28">
                {tr("Qarz qoldig'i", "Остаток долга")}
              </TableHead>
              <TableHead className="text-center font-bold w-24">{tr("To'lov", "Оплата")}</TableHead>
              <TableHead className="text-right pr-4 font-bold w-24">
                {tr("Amallar", "Действия")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                  {tr("Sotuvlar topilmadi.", "Продажи не найдены.")}
                </TableCell>
              </TableRow>
            ) : (
              sales.map((sale, idx) => {
                const isDebt = sale.paymentType === "Qarz";
                const paid = isDebt ? (sale.paid ?? 0) : sale.total;
                const remaining = isDebt ? Math.max(0, sale.total - paid) : 0;
                const totalQty = sale.items.reduce((s, i) => s + i.qty, 0);
                const orderNumber = (page - 1) * pageSize + idx + 1;

                return (
                  <TableRow key={sale.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="text-center">
                      <span className="inline-flex items-center justify-center h-6 w-6 rounded-md bg-muted/60 text-xs font-bold text-muted-foreground tabular-nums">
                        {orderNumber}
                      </span>
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      <div className="font-medium text-foreground">{formatDate(sale.date)}</div>
                      <div className="text-[10px] text-muted-foreground/70">
                        {new Date(sale.date).toLocaleTimeString(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </TableCell>

                    <TableCell className="min-w-[280px]">
                      <div className="space-y-2 py-1">
                        {sale.items.slice(0, 3).map((item, itemIdx) => {
                          const p = products.find((prod) => prod.id === item.productId);
                          const name = p?.name || item.productName || tr("Mahsulot", "Товар");
                          const vehicle = p?.vehicle || sale.vehicle;

                          return (
                            <div key={itemIdx} className="space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-xs text-foreground">
                                  {name}
                                </span>
                                <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                                  ({item.qty} {formatUnit(getProductUnit(p), isRu)})
                                </span>
                              </div>

                              {isAutoStore && vehicle && (
                                <div className="flex items-center flex-wrap gap-1">
                                  <span className="inline-block text-[10px] font-medium text-muted-foreground/90 bg-muted/60 px-1.5 py-0.2 rounded border border-border/60">
                                    {vehicle}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        {sale.items.length > 3 && (
                          <div className="text-[11px] text-primary font-medium">
                            + {tr("yana", "ещё")} {sale.items.length - 3} {tr("ta tovar", "поз.")}
                          </div>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-right text-xs font-semibold tabular-nums">
                      {totalQty} {tr("ta", "шт.")}
                    </TableCell>

                    <TableCell className="text-right text-xs sm:text-sm font-bold text-foreground tabular-nums">
                      {formatSom(sale.total)}
                    </TableCell>

                    <TableCell className="text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatSom(paid)}
                    </TableCell>

                    <TableCell className="text-right text-xs font-semibold tabular-nums">
                      {remaining > 0 ? (
                        <span className="text-destructive font-bold">{formatSom(remaining)}</span>
                      ) : (
                        <span className="text-muted-foreground/60">—</span>
                      )}
                    </TableCell>

                    <TableCell className="text-center">
                      <Badge
                        variant={
                          sale.paymentType === "Qarz"
                            ? "destructive"
                            : sale.paymentType === "Karta"
                              ? "secondary"
                              : "outline"
                        }
                        className="text-[10px] font-semibold px-2 py-0.5"
                      >
                        {getPaymentLabel(sale.paymentType, lang)}
                      </Badge>
                      {sale.paymentType === "Aralash" && (
                        <div className="text-[9px] text-muted-foreground mt-0.5 tabular-nums">
                          {formatSom(sale.cashPaid ?? 0)} /{" "}
                          {formatSom(
                            sale.cardPaid ?? Math.max(0, sale.total - (sale.cashPaid ?? 0)),
                          )}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="text-right pr-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onPreview(sale)}
                          title={tr("Chekni ko'rish / Chop etish", "Просмотр / печать чека")}
                          className="h-8 w-8 text-muted-foreground hover:text-primary rounded-lg"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>

                        {canReturn && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onReturn(sale.id)}
                            title={tr("Vozvrat / Tovar qaytarish", "Возврат товара")}
                            className="h-8 w-8 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400 rounded-lg"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onDelete(sale.id)}
                          title={tr("Bekor qilish", "Отменить")}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
