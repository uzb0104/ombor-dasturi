import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SAAS_PLANS, formatDate, formatSom, getSaasPlanLabel } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { SaasPayment, SaasPaymentStatus, SaasPlanConfig, StoreTenant } from "@/lib/types";
import {
  SCHEDULE_CELL_TONE,
  buildMonthRange,
  computeStoreMonthCell,
  formatMonthShortUz,
  getScheduleCellLabel,
  getTashkentMonthStr,
  isStoreGraceActive,
  shiftMonthStr,
} from "./payment-schedule";
import { isExpiredDate } from "./stores-constants";

interface SaasPaymentScheduleCardProps {
  stores: StoreTenant[];
  allPayments: SaasPayment[];
  plansMap: Record<string, SaasPlanConfig>;
  storeFilter: string;
  onOpenPaymentModal: (
    store?: StoreTenant,
    preset?: { billingMonth?: string; amount?: number; status?: SaasPaymentStatus },
  ) => void;
  onOpenGrace: (store: StoreTenant) => void;
}

export function SaasPaymentScheduleCard({
  stores,
  allPayments,
  plansMap,
  storeFilter,
  onOpenPaymentModal,
  onOpenGrace,
}: SaasPaymentScheduleCardProps) {
  const { isRu, tr } = useLocale();
  const currentYm = getTashkentMonthStr();
  const [centerYm, setCenterYm] = useState(currentYm);
  const months = useMemo(() => buildMonthRange(centerYm, 3, 2), [centerYm]);

  const scheduleRows = useMemo(() => {
    const visibleStores =
      storeFilter === "all" ? stores : stores.filter((s) => s.id === storeFilter);
    return visibleStores.map((st) => {
      const storePays = allPayments.filter((p) => p.storeId === st.id);
      const expected =
        plansMap[st.plan]?.monthlyPrice ??
        SAAS_PLANS[st.plan as keyof typeof SAAS_PLANS]?.monthlyPrice ??
        200000;
      const cells = months.map((ym) =>
        computeStoreMonthCell(st, storePays, ym, expected, currentYm),
      );
      return { store: st, expected, cells };
    });
  }, [stores, storeFilter, allPayments, plansMap, months, currentYm]);

  return (
    <Card className="p-4 sm:p-5 rounded-2xl border-border/60 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            {tr(
              "Obunachilar to'lov grafigi (Oylar kesimida)",
              "График оплат подписчиков (по месяцам)",
            )}
          </h3>
          <p className="text-xs text-muted-foreground">
            {tr(
              "Har bir do'kon qaysi oy uchun to'laganini ko'ring; katakchani bosib darhol to'lov kiriting",
              "Просматривайте оплаты каждого магазина по месяцам; нажмите на ячейку, чтобы сразу внести оплату",
            )}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCenterYm((prev) => shiftMonthStr(prev, -1))}
            title={tr("Oldingi oyga surish", "Сдвинуть на прошлый месяц")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => setCenterYm(currentYm)}
          >
            {tr("Joriy oy", "Текущий месяц")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCenterYm((prev) => shiftMonthStr(prev, 1))}
            title={tr("Keyingi oyga surish", "Сдвинуть на следующий месяц")}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[10px]">
        {(["paid", "partial", "pending", "grace", "overdue", "upcoming"] as const).map((k) => (
          <span
            key={k}
            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-medium ${SCHEDULE_CELL_TONE[k].cls}`}
          >
            {getScheduleCellLabel(k, isRu)}
          </span>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[170px]">
                {tr("Do'kon & Tarif", "Магазин и тариф")}
              </TableHead>
              {months.map((ym) => (
                <TableHead
                  key={ym}
                  className={`text-center min-w-[105px] ${
                    ym === currentYm ? "bg-primary/10 text-primary font-bold" : ""
                  }`}
                >
                  {formatMonthShortUz(ym, isRu)}
                </TableHead>
              ))}
              <TableHead className="text-right min-w-[115px]">
                {tr("Ruxsat / Holat", "Доступ / Статус")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scheduleRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={months.length + 2}
                  className="text-center py-8 text-xs text-muted-foreground"
                >
                  {tr("Do'konlar topilmadi", "Магазины не найдены")}
                </TableCell>
              </TableRow>
            ) : (
              scheduleRows.map(({ store, expected, cells }) => {
                const inGrace = isStoreGraceActive(store);
                const strictlyExpired = store.active && isExpiredDate(store.expiresAt) && !inGrace;
                return (
                  <TableRow key={store.id} className="hover:bg-muted/25">
                    <TableCell className="text-xs">
                      <div className="font-semibold">{store.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {getSaasPlanLabel(store.plan || "Start", store.plan || "Start", isRu)} ·{" "}
                        {expected > 0 ? formatSom(expected) : tr("Bepul", "Бесплатно")}
                      </div>
                    </TableCell>
                    {cells.map((cell) => {
                      const tone = SCHEDULE_CELL_TONE[cell.status];
                      const cellLabel = getScheduleCellLabel(cell.status, isRu);
                      const monthLabel = formatMonthShortUz(cell.ym, isRu);
                      const shortAmt =
                        cell.paidAmount > 0
                          ? `${Math.round(cell.paidAmount / 1000)}${tr("k", "к")}`
                          : cell.pendingAmount > 0
                            ? `${Math.round(cell.pendingAmount / 1000)}${tr("k?", "к?")}`
                            : null;
                      const remaining = Math.max(
                        cell.expectedAmount - cell.paidAmount,
                        cell.expectedAmount,
                      );
                      return (
                        <TableCell
                          key={cell.ym}
                          className={`text-center p-1.5 ${
                            cell.ym === currentYm ? "bg-primary/[0.04]" : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPaymentModal(store, {
                                billingMonth: cell.ym,
                                amount:
                                  cell.status === "partial" && cell.expectedAmount > cell.paidAmount
                                    ? cell.expectedAmount - cell.paidAmount
                                    : remaining,
                                status: "To'langan",
                              })
                            }
                            className={`w-full rounded-lg border px-2 py-1.5 text-[11px] font-medium transition hover:opacity-85 cursor-pointer ${tone.cls}`}
                            title={tr(
                              `${store.name} — ${monthLabel}: ${cellLabel} (To'lov kiritish uchun bosing)`,
                              `${store.name} — ${monthLabel}: ${cellLabel} (нажмите для ввода оплаты)`,
                            )}
                          >
                            <div>{cellLabel}</div>
                            {shortAmt && <div className="text-[10px] opacity-85">{shortAmt}</div>}
                          </button>
                        </TableCell>
                      );
                    })}
                    <TableCell className="text-right text-xs whitespace-nowrap">
                      {!store.active ? (
                        <Badge variant="destructive" className="text-[10px]">
                          {tr("Bloklangan", "Заблокирован")}
                        </Badge>
                      ) : inGrace ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] border-indigo-500/40 text-indigo-600 dark:text-indigo-300"
                          onClick={() => onOpenGrace(store)}
                        >
                          <ShieldCheck className="h-3 w-3 mr-1" />
                          {formatDate(store.graceUntil)}
                        </Button>
                      ) : strictlyExpired ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] border-amber-500/50 text-amber-700 dark:text-amber-300"
                          onClick={() => onOpenGrace(store)}
                        >
                          {tr("Vaqtincha ochish", "Открыть временно")}
                        </Button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          {store.expiresAt
                            ? formatDate(store.expiresAt)
                            : tr("Cheksiz", "Бессрочно")}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
