import { useMemo, useState } from "react";
import { BookmarkCheck, CheckCircle2, Search, ShoppingCart, Trash2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatCard } from "@/components/ui-kit";
import { formatDate, formatSom, formatUnit } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { CustomerOrder, CustomerOrderStatus } from "@/lib/types";
import { toast } from "sonner";

interface SalesOrdersViewProps {
  onLoadOrderToPos: (order: CustomerOrder) => void;
}

export function SalesOrdersView({ onLoadOrderToPos }: SalesOrdersViewProps) {
  const { isRu, tr } = useLocale();
  const { customerOrders, updateCustomerOrder, deleteCustomerOrder } = useStore();
  const [statusFilter, setStatusFilter] = useState<"all" | CustomerOrderStatus>("Band qilingan");
  const [search, setSearch] = useState("");

  const activeReserved = useMemo(
    () => customerOrders.filter((o) => o.status === "Band qilingan"),
    [customerOrders],
  );
  const totalReservedSum = useMemo(
    () => activeReserved.reduce((s, o) => s + (o.total || 0), 0),
    [activeReserved],
  );
  const totalPrepaidSum = useMemo(
    () => activeReserved.reduce((s, o) => s + (o.prepaid || 0), 0),
    [activeReserved],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customerOrders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone || "").toLowerCase().includes(q) ||
        (o.note || "").toLowerCase().includes(q) ||
        o.items.some((it) => it.productName.toLowerCase().includes(q))
      );
    });
  }, [customerOrders, statusFilter, search]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label={tr("Faol buyurtmalar (Band)", "Активные заказы (Бронь)")}
          value={`${activeReserved.length} ${tr("ta", "шт.")}`}
          icon={BookmarkCheck}
          accent="primary"
        />
        <StatCard
          label={tr("Band qilingan summa", "Сумма брони")}
          value={formatSom(totalReservedSum)}
          icon={ShoppingCart}
          accent="info"
        />
        <StatCard
          label={tr("Olingan zaklad (Avans)", "Полученный аванс")}
          value={formatSom(totalPrepaidSum)}
          icon={CheckCircle2}
          accent="success"
        />
      </div>

      <Card className="rounded-2xl p-4 border-border/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr("Mijoz, telefon yoki tovar...", "Клиент, телефон или товар...")}
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-muted/50 border border-border/60">
            {(["Band qilingan", "Yakunlangan", "Bekor qilingan", "all"] as const).map((st) => {
              const label =
                st === "all"
                  ? tr("Barchasi", "Все")
                  : st === "Band qilingan"
                    ? tr("Band qilingan", "Забронировано")
                    : st === "Yakunlangan"
                      ? tr("Yakunlangan", "Завершено")
                      : tr("Bekor qilingan", "Отменено");
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    statusFilter === st
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/60">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead>{tr("Mijoz / Olib ketish", "Клиент / Самовывоз")}</TableHead>
                <TableHead>{tr("Tovarlar", "Товары")}</TableHead>
                <TableHead className="text-right">{tr("Jami", "Итого")}</TableHead>
                <TableHead className="text-right">{tr("Avans (Zaklad)", "Аванс")}</TableHead>
                <TableHead className="text-right">
                  {tr("Qolgan to'lov", "Остаток оплаты")}
                </TableHead>
                <TableHead className="text-center">{tr("Holat", "Статус")}</TableHead>
                <TableHead className="text-right pr-4">{tr("Amallar", "Действия")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-10 text-muted-foreground text-xs"
                  >
                    {tr(
                      'Buyurtmalar topilmadi. Kassa savatidan "Zakaz" tugmasi bilan tovar band qilishingiz mumkin.',
                      "Заказы не найдены. Вы можете забронировать товары из корзины кассы кнопкой «Заказ».",
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((ord) => {
                  const remaining = Math.max(0, ord.total - (ord.prepaid || 0));
                  return (
                    <TableRow key={ord.id} className="hover:bg-muted/30">
                      <TableCell>
                        <div className="font-semibold text-xs">{ord.customerName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {ord.customerPhone || tr("Tel yo'q", "Нет телефона")}
                          {ord.dueDate
                            ? ` · ${tr("Muddat:", "Срок:")} ${formatDate(ord.dueDate)}`
                            : ""}
                        </div>
                        {ord.note && (
                          <div className="text-[10px] text-primary mt-0.5">{ord.note}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs max-w-64">
                        <div className="space-y-0.5">
                          {ord.items.slice(0, 3).map((it, idx) => (
                            <div key={idx} className="truncate">
                              <span className="font-medium">{it.productName}</span>{" "}
                              <span className="text-muted-foreground">
                                ({it.qty} {formatUnit(it.unit || "dona", isRu)})
                              </span>
                            </div>
                          ))}
                          {ord.items.length > 3 && (
                            <div className="text-[10px] text-primary">
                              + {ord.items.length - 3} {tr("xil tovar", "поз.")}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs tabular-nums">
                        {formatSom(ord.total)}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                        {ord.prepaid > 0 ? formatSom(ord.prepaid) : "—"}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {formatSom(remaining)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={
                            ord.status === "Yakunlangan"
                              ? "default"
                              : ord.status === "Bekor qilingan"
                                ? "secondary"
                                : "outline"
                          }
                          className={
                            ord.status === "Band qilingan"
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]"
                              : "text-[10px]"
                          }
                        >
                          {ord.status === "Band qilingan"
                            ? tr("Band qilingan", "Забронировано")
                            : ord.status === "Yakunlangan"
                              ? tr("Yakunlangan", "Завершено")
                              : tr("Bekor qilingan", "Отменено")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right pr-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {ord.status === "Band qilingan" && (
                            <>
                              <Button
                                size="sm"
                                className="h-7 text-xs px-2.5"
                                onClick={() => onLoadOrderToPos(ord)}
                              >
                                <ShoppingCart className="h-3 w-3 mr-1" />
                                {tr("Kassaga olish", "В кассу")}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-amber-600 hover:bg-amber-500/10"
                                title={tr("Buyurtmani bekor qilish", "Отменить заказ")}
                                onClick={() => {
                                  void updateCustomerOrder(ord.id, { status: "Bekor qilingan" });
                                  toast.info(tr("Buyurtma bekor qilindi", "Заказ отменён"));
                                }}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                            title={tr("O'chirish", "Удалить")}
                            onClick={() => {
                              void deleteCustomerOrder(ord.id);
                              toast.success(tr("Buyurtma o'chirildi", "Заказ удалён"));
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </Card>
    </div>
  );
}
