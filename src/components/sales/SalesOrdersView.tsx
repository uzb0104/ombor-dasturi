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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatCard } from "@/components/ui-kit";
import { formatDate, formatSom, formatUnit } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { CustomerOrder, CustomerOrderStatus, Sale } from "@/lib/types";
import { toast } from "sonner";

interface SalesOrdersViewProps {
  onLoadOrderToPos: (order: CustomerOrder) => void;
  canLoadToPos?: boolean;
}

export function SalesOrdersView({ onLoadOrderToPos, canLoadToPos = true }: SalesOrdersViewProps) {
  const { isRu, tr } = useLocale();
  const {
    customerOrders,
    updateCustomerOrder,
    deleteCustomerOrder,
    addSale,
    branches,
    activeBranch,
    user,
  } = useStore();
  const [statusFilter, setStatusFilter] = useState<"all" | CustomerOrderStatus>("Band qilingan");
  const [search, setSearch] = useState("");
  const [completingOrder, setCompletingOrder] = useState<CustomerOrder | null>(null);
  const [completePayment, setCompletePayment] = useState<"Naqd" | "Karta" | "O'tkazma">("Naqd");

  const handleCompleteOrder = () => {
    if (!completingOrder) return;
    const profit =
      completingOrder.items.reduce((s, it) => s + (it.price - it.buyPrice) * it.qty, 0) -
      (completingOrder.discount || 0);
    const salePayload: Sale = {
      id: `sale_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: new Date().toISOString(),
      customerId: completingOrder.customerId || null,
      sellerId: completingOrder.sellerId || user?.id || "",
      vehicle: "",
      items: completingOrder.items.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        qty: it.qty,
        price: it.price,
        buyPrice: it.buyPrice,
      })),
      discount: completingOrder.discount || 0,
      paymentType: completePayment,
      total: completingOrder.total,
      profit,
      paid: completingOrder.total,
      branch:
        completingOrder.branch ||
        (activeBranch !== "all" ? activeBranch : branches[0] || "Asosiy ombor"),
    };
    addSale(salePayload);
    void updateCustomerOrder(completingOrder.id, { status: "Yakunlangan" });
    setCompletingOrder(null);
    toast.success(
      tr(
        "Zakaz yakunlandi va Sotuvlar tarixiga qo'shildi!",
        "Заказ завершён и добавлен в историю продаж!",
      ),
    );
  };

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
                                className="h-7 text-xs px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                onClick={() => {
                                  setCompletePayment("Naqd");
                                  setCompletingOrder(ord);
                                }}
                                title={tr(
                                  "Zakazni yakunlab Sotuvlar tarixiga o'tkazish",
                                  "Завершить заказ и перенести в историю продаж",
                                )}
                              >
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                {tr("Yakunlash", "Завершить")}
                              </Button>
                              {canLoadToPos && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs px-2.5 cursor-pointer"
                                  onClick={() => onLoadOrderToPos(ord)}
                                >
                                  <ShoppingCart className="h-3 w-3 mr-1" />
                                  {tr("Kassaga olish", "В кассу")}
                                </Button>
                              )}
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

      <Dialog
        open={Boolean(completingOrder)}
        onOpenChange={(open) => {
          if (!open) setCompletingOrder(null);
        }}
      >
        <DialogContent className="max-w-sm bg-card border rounded-2xl shadow-elevated">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              {tr("Zakazni yakunlash", "Завершение заказа")}
            </DialogTitle>
          </DialogHeader>

          {completingOrder && (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{tr("Mijoz:", "Клиент:")}</span>
                  <span className="font-semibold">{completingOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{tr("Jami summa:", "Общая сумма:")}</span>
                  <span className="font-bold tabular-nums">{formatSom(completingOrder.total)}</span>
                </div>
                {completingOrder.prepaid > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>{tr("Avans (Zaklad):", "Аванс:")}</span>
                    <span className="font-semibold tabular-nums">
                      {formatSom(completingOrder.prepaid)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border/50 pt-1.5">
                  <span className="font-semibold">{tr("Qolgan to'lov:", "К оплате:")}</span>
                  <span className="font-bold text-primary tabular-nums">
                    {formatSom(Math.max(0, completingOrder.total - (completingOrder.prepaid || 0)))}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {tr("To'lov turi:", "Способ оплаты:")}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: "Naqd", label: tr("Naqd", "Наличные") },
                      { key: "Karta", label: tr("Karta", "Карта") },
                      { key: "O'tkazma", label: tr("O'tkazma", "Перевод") },
                    ] as const
                  ).map((pm) => (
                    <button
                      key={pm.key}
                      type="button"
                      onClick={() => setCompletePayment(pm.key)}
                      className={`h-8 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                        completePayment === pm.key
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted/40 border-border/60 text-foreground hover:bg-muted"
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCompletingOrder(null)}
            >
              {tr("Bekor qilish", "Отмена")}
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleCompleteOrder}
            >
              {tr("Yakunlash va Sotuvlar tarixiga qo'shish", "Завершить и в продажи")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
