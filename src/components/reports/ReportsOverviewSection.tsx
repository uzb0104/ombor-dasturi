import {
  Building2,
  LineChart as LineChartIcon,
  Percent,
  Receipt,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui-kit";
import { formatSom, formatUsd } from "@/lib/constants";
import type {
  buildBranchBreakdown,
  buildDailyTrendPoints,
  buildPaymentBreakdown,
  buildSellerBreakdown,
  computeFinancialSummary,
} from "@/lib/report-analytics";
import { paymentLabel } from "@/lib/i18n/helpers";
import { useLocale, type useT } from "@/lib/i18n";
import { ReportsChart } from "@/components/ReportsChart";

interface ReportsOverviewSectionProps {
  summary: ReturnType<typeof computeFinancialSummary>;
  chartPoints: ReturnType<typeof buildDailyTrendPoints>;
  paymentBreakdown: ReturnType<typeof buildPaymentBreakdown>;
  branchBreakdown: ReturnType<typeof buildBranchBreakdown>;
  sellerBreakdown: ReturnType<typeof buildSellerBreakdown>;
  canShowProfit: boolean;
  activeRate: number;
  t: ReturnType<typeof useT>;
}

export function ReportsOverviewSection({
  summary,
  chartPoints,
  paymentBreakdown,
  branchBreakdown,
  sellerBreakdown,
  canShowProfit,
  activeRate,
  t,
}: ReportsOverviewSectionProps) {
  const { tr } = useLocale();
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          label={tr("Jami sotuv", "Общие продажи")}
          value={formatSom(summary.totalSales)}
          subValue={formatUsd(summary.totalSales / activeRate)}
          icon={Wallet}
          accent="primary"
        />
        {canShowProfit && (
          <StatCard
            label={tr("Yalpi foyda", "Валовая прибыль")}
            value={formatSom(summary.totalProfit)}
            subValue={`${tr("Marja:", "Маржа:")} ${summary.marginPct.toFixed(1)}%`}
            icon={TrendingUp}
            accent="success"
          />
        )}
        {canShowProfit && (
          <StatCard
            label={tr("Sof qoldiq (P&L)", "Чистый остаток (P&L)")}
            value={formatSom(summary.netOperatingProfit)}
            subValue={formatUsd(summary.netOperatingProfit / activeRate)}
            icon={Wallet}
            accent={summary.netOperatingProfit >= 0 ? "success" : "destructive"}
          />
        )}
        <StatCard
          label={tr("Xarajatlar", "Расходы")}
          value={formatSom(summary.totalExpense)}
          subValue={
            summary.totalReturnsRefund > 0
              ? `${tr("Qaytarish:", "Возвраты:")} ${formatSom(summary.totalReturnsRefund)}`
              : undefined
          }
          icon={summary.totalReturnsRefund > 0 ? RotateCcw : Receipt}
          accent="destructive"
        />
        <StatCard
          label={tr("Chegirmalar", "Скидки")}
          value={formatSom(summary.totalDiscount)}
          subValue={
            summary.totalDiscount > 0 ? formatUsd(summary.totalDiscount / activeRate) : undefined
          }
          icon={Percent}
          accent="warning"
        />
        <StatCard
          label={tr("Cheklar / Tovarlar", "Чеки / Товары")}
          value={`${summary.txCount} ${tr("ta", "шт.")}`}
          subValue={`${summary.itemsSold} ${tr("dona", "шт.")} · ${tr("O'rt:", "Ср.:")} ${formatSom(summary.avgCheck)}`}
          icon={ShoppingCart}
          accent="info"
        />
      </div>

      <Card className="rounded-2xl card-elevated border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <LineChartIcon className="h-4 w-4 text-primary" />
              {tr("Sotuv dinamikasi (kunlar kesimida)", "Динамика продаж (по дням)")}
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              {chartPoints.length} {tr("kun ma'lumoti", "дн. данных")}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ReportsChart data={chartPoints} showProfit={canShowProfit} />
        </CardContent>
      </Card>

      {paymentBreakdown.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {paymentBreakdown.map(({ type, count, total, sharePct }) => (
            <Card key={type} className="rounded-xl border-border/60">
              <CardContent className="p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground font-medium uppercase">
                      {paymentLabel(t, type)}
                    </div>
                    <div className="text-base font-bold mt-0.5 tabular-nums">
                      {formatSom(total)}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {formatUsd(total / activeRate)}
                    </div>
                  </div>
                  <Badge variant="secondary" className="text-xs font-semibold">
                    {count} {tr("ta", "шт.")} · {sharePct.toFixed(0)}%
                  </Badge>
                </div>
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${Math.min(100, sharePct)}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {(branchBreakdown.length > 0 || sellerBreakdown.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="rounded-2xl card-elevated border-border/60">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                {tr("Filiallar kesimida savdo", "Продажи по филиалам")}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {branchBreakdown.length === 0 ? (
                <div className="text-xs text-muted-foreground py-4 text-center">
                  {tr("Ma'lumotlar yo'q", "Нет данных")}
                </div>
              ) : (
                branchBreakdown.map((b) => (
                  <div key={b.branch} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{b.branch}</span>
                      <span className="tabular-nums font-medium">
                        {formatSom(b.total)}{" "}
                        <span className="text-muted-foreground">
                          ({b.count} {tr("chek", "чек.")} · {b.sharePct.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, b.sharePct)}%` }}
                      />
                    </div>
                    {canShowProfit && (
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 text-right tabular-nums">
                        {tr("Foyda:", "Прибыль:")} +{formatSom(b.profit)}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl card-elevated border-border/60">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" />
                {tr("Sotuvchilar (kassirlar) reytingi", "Рейтинг продавцов (кассиров)")}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {sellerBreakdown.length === 0 ? (
                <div className="text-xs text-muted-foreground py-4 text-center">
                  {tr("Ma'lumotlar yo'q", "Нет данных")}
                </div>
              ) : (
                sellerBreakdown.map((s, idx) => (
                  <div key={s.sellerKey} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">
                        {idx + 1}. {s.name}
                      </span>
                      <span className="tabular-nums font-medium">
                        {formatSom(s.total)}{" "}
                        <span className="text-muted-foreground">
                          ({s.count} {tr("ta", "шт.")} · {s.sharePct.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${Math.min(100, s.sharePct)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-muted-foreground text-right tabular-nums flex items-center justify-end gap-2">
                      <span>
                        {tr("O'rtacha chek:", "Средний чек:")} {formatSom(s.avgCheck)}
                      </span>
                      {s.commissionPct > 0 && (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          · {tr("Bonus", "Бонус")} ({s.commissionPct}%): +{formatSom(s.bonusAmount)}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
