import { Ban, Banknote, BarChart3, CheckCircle2, Layers, Store, Trophy, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui-kit";
import { formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { StoreListStats } from "./StoreListTab";

interface SaasDashboardTabProps {
  stats: StoreListStats & { totalUsers: number };
  paymentsSummary: {
    totalAmount: number;
    thisMonthAmount: number;
    pendingAmount?: number;
    count: number;
  };
  paymentsChartData: { ym: string; label: string; summa: number }[];
}

export function SaasDashboardTab({
  stats,
  paymentsSummary,
  paymentsChartData,
}: SaasDashboardTabProps) {
  const { tr } = useLocale();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard
          label={tr("Jami do'konlar", "Всего магазинов")}
          value={`${stats.total} ${tr("ta", "шт.")}`}
          hint={tr("Tizimga ulangan bizneslar", "Подключённые бизнесы")}
          icon={Store}
          accent="primary"
        />
        <StatCard
          label={tr("Faol do'konlar", "Активные магазины")}
          value={`${stats.active} ${tr("ta", "шт.")}`}
          hint={
            stats.grace > 0
              ? tr(`${stats.grace} ta imtiyozli`, `${stats.grace} на льготе`)
              : tr("Ishlayotgan obunalar", "Действующие подписки")
          }
          icon={CheckCircle2}
          accent="success"
        />
        <StatCard
          label={tr("Blok / Muddati tugagan", "Блок / Истёк срок")}
          value={`${stats.blocked + stats.expired} ${tr("ta", "шт.")}`}
          hint={tr(
            `${stats.blocked} blok · ${stats.expired} tugagan`,
            `${stats.blocked} блок · ${stats.expired} истекло`,
          )}
          icon={Ban}
          accent={stats.blocked + stats.expired > 0 ? "destructive" : "info"}
        />
        <StatCard
          label={tr("Jami xodimlar", "Всего сотрудников")}
          value={`${stats.totalUsers} ${tr("nafar", "чел.")}`}
          hint={tr("Barcha do'konlar bo'yicha", "По всем магазинам")}
          icon={Users}
          accent="info"
        />
        <StatCard
          label={tr("Shu oylik tushum", "Поступления за месяц")}
          value={formatSom(paymentsSummary.thisMonthAmount)}
          hint={
            Number(paymentsSummary.pendingAmount || 0) > 0
              ? tr(
                  `Jami: ${formatSom(paymentsSummary.totalAmount)} · Kutilyapti: ${formatSom(paymentsSummary.pendingAmount || 0)}`,
                  `Всего: ${formatSom(paymentsSummary.totalAmount)} · Ожидается: ${formatSom(paymentsSummary.pendingAmount || 0)}`,
                )
              : `${tr("Jami:", "Всего:")} ${formatSom(paymentsSummary.totalAmount)}`
          }
          icon={Banknote}
          accent="success"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 sm:p-5 rounded-2xl border-border/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              {tr("Top do'konlar (Savdo hajmi bo'yicha)", "Топ-магазины (по объёму продаж)")}
            </h3>
            <span className="text-[11px] text-muted-foreground">{tr("Top 5", "Топ 5")}</span>
          </div>
          {stats.topStores.length === 0 ? (
            <div className="text-xs text-muted-foreground py-6 text-center">
              {tr("Hozircha do'konlar mavjud emas", "Магазинов пока нет")}
            </div>
          ) : (
            <div className="space-y-3">
              {stats.topStores.map((st, idx) => {
                const maxAmount = Math.max(1, stats.topStores[0]?.totalSalesAmount || 1);
                const pct = Math.min(
                  100,
                  Math.round(((st.totalSalesAmount || 0) / maxAmount) * 100),
                );
                return (
                  <div key={st.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-medium truncate">{st.name}</span>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {st.plan || "Start"}
                        </Badge>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatSom(st.totalSalesAmount || 0)}
                        </span>
                        <span className="text-[10px] text-muted-foreground ml-1.5">
                          ({st.salesCount || 0} {tr("chek", "чеков")})
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5 rounded-2xl border-border/60 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            {tr("Umumiy tizim ko'rsatkichlari", "Общие показатели системы")}
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
              <div className="text-[11px] text-muted-foreground">
                {tr("Jami do'kon savdosi", "Общий оборот магазинов")}
              </div>
              <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {formatSom(stats.totalTurnover)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
              <div className="text-[11px] text-muted-foreground">
                {tr("Jami cheklar / Tovarlar", "Всего чеков / Товаров")}
              </div>
              <div className="text-sm font-bold tabular-nums mt-0.5">
                {stats.totalSalesCount} {tr("chek", "чек.")} · {stats.totalProductsCount}{" "}
                {tr("xil", "вид.")}
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                {tr("Tariflar bo'yicha taqsimot", "Распределение по тарифам")}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {tr("Bu oy to'lamagan:", "Не оплатили в этом мес.:")} {stats.unpaidThisMonth}{" "}
                {tr("ta", "шт.")}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="text-xs">
                Start: {stats.planCounts.Start} {tr("ta", "шт.")}
              </Badge>
              <Badge variant="outline" className="text-xs">
                Pro: {stats.planCounts.Pro} {tr("ta", "шт.")}
              </Badge>
              <Badge variant="outline" className="text-xs">
                Business: {stats.planCounts.Business} {tr("ta", "шт.")}
              </Badge>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5 rounded-2xl border-border/60">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {tr("So'nggi 6 oylik SaaS tushumi", "Поступления SaaS за последние 6 месяцев")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {tr(
                "Do'konlardan obuna uchun qabul qilingan oylik to'lovlar dinamikasi",
                "Динамика ежемесячных оплат подписок от магазинов",
              )}
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-muted-foreground">
              {tr("Jami tushum", "Всего поступлений")}
            </div>
            <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatSom(paymentsSummary.totalAmount)}
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={paymentsChartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} />
            <YAxis
              stroke="var(--muted-foreground)"
              fontSize={11}
              tickFormatter={(value) =>
                value >= 1e6
                  ? `${(value / 1e6).toFixed(1)}${tr("M", "М")}`
                  : `${Math.round(value / 1e3)}${tr("k", "к")}`
              }
            />
            <Tooltip
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                color: "var(--foreground)",
              }}
              formatter={(value: number) => [formatSom(value), tr("Tushum", "Поступление")]}
            />
            <Bar dataKey="summa" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
