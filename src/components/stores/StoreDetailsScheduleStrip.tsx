import { CalendarDays } from "lucide-react";
import { SAAS_PLANS } from "@/lib/constants";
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
} from "./payment-schedule";

interface StoreDetailsScheduleStripProps {
  store: StoreTenant;
  storePayments: SaasPayment[];
  plansMap: Record<string, SaasPlanConfig>;
  onSelectMonth: (preset: {
    billingMonth: string;
    amount: number;
    status: SaasPaymentStatus;
  }) => void;
}

export function StoreDetailsScheduleStrip({
  store,
  storePayments,
  plansMap,
  onSelectMonth,
}: StoreDetailsScheduleStripProps) {
  const { isRu, tr } = useLocale();
  const inGrace = isStoreGraceActive(store);
  const currentYm = getTashkentMonthStr();
  const miniMonths = buildMonthRange(currentYm, 3, 2);
  const expectedPrice =
    plansMap[store.plan]?.monthlyPrice ??
    SAAS_PLANS[store.plan as keyof typeof SAAS_PLANS]?.monthlyPrice ??
    200000;

  return (
    <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-primary" />
          {tr("6 oylik to'lov grafigi", "График оплат за 6 месяцев")}
        </span>
        {inGrace && store.graceNote && (
          <span className="text-[11px] text-indigo-600 dark:text-indigo-300">
            {tr("Imtiyoz izohi:", "Примечание льготы:")} {store.graceNote}
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {miniMonths.map((ym) => {
          const cell = computeStoreMonthCell(store, storePayments, ym, expectedPrice, currentYm);
          const tone = SCHEDULE_CELL_TONE[cell.status];
          return (
            <button
              key={ym}
              type="button"
              onClick={() =>
                onSelectMonth({
                  billingMonth: ym,
                  amount:
                    cell.status === "partial" && cell.expectedAmount > cell.paidAmount
                      ? cell.expectedAmount - cell.paidAmount
                      : cell.expectedAmount,
                  status: "To'langan",
                })
              }
              className={`rounded-lg border px-2 py-1.5 text-center text-[11px] transition hover:opacity-80 cursor-pointer ${tone.cls}`}
            >
              <div className="font-semibold">{formatMonthShortUz(cell.ym, isRu)}</div>
              <div className="text-[10px]">{getScheduleCellLabel(cell.status, isRu)}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
