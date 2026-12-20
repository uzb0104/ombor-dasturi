import { Ban, Banknote, BarChart3, CheckCircle2, Layers, Store, Trophy, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui-kit";
import { formatSom } from "@/lib/constants";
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
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard
          label="Jami do'konlar"
          value={`${stats.total} ta`}
          hint="Tizimga ulangan bizneslar"
          icon={Store}
          accent="primary"
        />
        <StatCard
          label="Faol do'konlar"
          value={`${stats.active} ta`}
          hint={stats.grace > 0 ? `${stats.grace} ta imtiyozli` : "Ishlayotgan obunalar"}
          icon={CheckCircle2}
          accent="success"
        />
        <StatCard
          label="Blok / Muddati tugagan"
          value={`${stats.blocked + stats.expired} ta`}
          hint={`${stats.blocked} blok · ${stats.expired} tugagan`}
          icon={Ban}
          accent={stats.blocked + stats.expired > 0 ? "destructive" : "info"}
        />
        <StatCard
          label="Jami xodimlar"
          value={`${stats.totalUsers} nafar`}
          hint="Barcha do'konlar bo'yicha"
          icon={Users}
          accent="info"
        />
        <StatCard
          label="Shu oylik tushum"
          value={formatSom(paymentsSummary.thisMonthAmount)}
          hint={
            Number(paymentsSummary.pendingAmount || 0) > 0
              ? `Jami: ${formatSom(paymentsSummary.totalAmount)} · Kutilyapti: ${formatSom(paymentsSummary.pendingAmount || 0)}`
              : `Jami: ${formatSom(paymentsSummary.totalAmount)}`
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
              Top do&apos;konlar (Savdo hajmi bo&apos;yicha)
            </h3>
            <span className="text-[11px] text-muted-foreground">Top 5</span>
          </div>
          {stats.topStores.length === 0 ? (
            <div className="text-xs text-muted-foreground py-6 text-center">
              Hozircha do&apos;konlar mavjud emas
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
                          ({st.salesCount || 0} chek)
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
            Umumiy tizim ko&apos;rsatkichlari
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
              <div className="text-[11px] text-muted-foreground">Jami do&apos;kon savdosi</div>
              <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {formatSom(stats.totalTurnover)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
              <div className="text-[11px] text-muted-foreground">Jami cheklar / Tovarlar</div>
              <div className="text-sm font-bold tabular-nums mt-0.5">
                {stats.totalSalesCount} chek · {stats.totalProductsCount} xil
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                Tariflar bo&apos;yicha taqsimot
              </span>
              <span className="text-[11px] text-muted-foreground">
                Bu oy to&apos;lamagan: {stats.unpaidThisMonth} ta
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="text-xs">
                Start: {stats.planCounts.Start} ta
              </Badge>
              <Badge variant="outline" className="text-xs">
                Pro: {stats.planCounts.Pro} ta
              </Badge>
              <Badge variant="outline" className="text-xs">
                Business: {stats.planCounts.Business} ta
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
              So&apos;nggi 6 oylik SaaS tushumi
            </h3>
            <p className="text-xs text-muted-foreground">
              Do&apos;konlardan obuna uchun qabul qilingan oylik to&apos;lovlar dinamikasi
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-muted-foreground">Jami tushum</div>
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
                value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : `${Math.round(value / 1e3)}k`
              }
            />
            <Tooltip
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                color: "var(--foreground)",
              }}
              formatter={(value: number) => [formatSom(value), "Tushum"]}
            />
            <Bar dataKey="summa" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
