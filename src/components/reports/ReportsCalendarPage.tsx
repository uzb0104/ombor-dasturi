import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Percent,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { exportToExcel } from "@/lib/export";
import { canAccessCostAndExport, formatDateTime, formatSom, formatUsd } from "@/lib/constants";
import { paymentLabel } from "@/lib/i18n/helpers";
import { useLocale, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Sale } from "@/lib/types";
import { toast } from "sonner";
import type { ReportsTab } from "@/routes/_app.reports";
import { ReportsPage } from "./ReportsPage";

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const MONTH_NAMES_UZ = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentyabr",
  "Oktyabr",
  "Noyabr",
  "Dekabr",
];

const MONTH_NAMES_RU = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];

const WEEKDAYS_UZ = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Yak"];
const WEEKDAYS_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function ReportsCalendarPage({ tab = "overview" }: { tab?: ReportsTab }) {
  const t = useT();
  const { isRu, tr } = useLocale();
  const navigate = useNavigate();
  const { sales, expenses, returns, products, customers, branches, activeBranch, usdRate, user } =
    useStore();
  const canShowProfit = canAccessCostAndExport(user);
  const activeRate = usdRate > 0 ? usdRate : 12835;
  const defaultBranch = branches[0] || "Asosiy ombor";
  const today = new Date();
  const todayKey = dayKey(today);

  const [branchFilter, setBranchFilter] = useState<string>(() => activeBranch || "all");
  useEffect(() => {
    setBranchFilter(activeBranch || "all");
  }, [activeBranch]);
  const [monthDate, setMonthDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(() => dayKey(today));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);

  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const [pickerYear, setPickerYear] = useState<number>(year);

  const branchOptions = useMemo(() => {
    const set = new Set<string>(branches);
    sales.forEach((s) => {
      if (s.branch) set.add(s.branch);
    });
    return Array.from(set);
  }, [branches, sales]);

  const branchMatches = (rowBranch?: string) =>
    branchFilter === "all" || (rowBranch || defaultBranch).trim() === branchFilter;

  const monthSales = useMemo(
    () =>
      sales
        .filter((sale) => {
          if (!branchMatches(sale.branch)) return false;
          const date = new Date(sale.date);
          return date.getFullYear() === year && date.getMonth() === month;
        })
        .sort((a, b) => +new Date(b.date) - +new Date(a.date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [month, sales, year, branchFilter, defaultBranch],
  );

  const monthExpenses = useMemo(
    () =>
      expenses.filter((ex) => {
        if (!branchMatches(ex.branch)) return false;
        const date = new Date(ex.date);
        return date.getFullYear() === year && date.getMonth() === month;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses, month, year, branchFilter, defaultBranch],
  );

  const monthReturns = useMemo(
    () =>
      returns.filter((r) => {
        if (!branchMatches(r.branch)) return false;
        const date = new Date(r.date);
        return date.getFullYear() === year && date.getMonth() === month;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [returns, month, year, branchFilter, defaultBranch],
  );

  const yearSales = useMemo(
    () =>
      sales.filter(
        (sale) => branchMatches(sale.branch) && new Date(sale.date).getFullYear() === year,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sales, year, branchFilter, defaultBranch],
  );

  const salesByDay = useMemo(() => {
    const map = new Map<string, Sale[]>();
    monthSales.forEach((sale) => {
      const key = dayKey(new Date(sale.date));
      map.set(key, [...(map.get(key) || []), sale]);
    });
    return map;
  }, [monthSales]);

  const monthTotal = useMemo(() => monthSales.reduce((sum, s) => sum + s.total, 0), [monthSales]);
  const monthProfit = useMemo(
    () => monthSales.reduce((sum, s) => sum + (s.profit || 0), 0),
    [monthSales],
  );
  const monthDiscount = useMemo(
    () => monthSales.reduce((sum, s) => sum + (s.discount || 0), 0),
    [monthSales],
  );
  const monthExpenseTotal = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0),
    [monthExpenses],
  );
  const monthReturnRefund = useMemo(
    () => monthReturns.reduce((sum, r) => sum + (r.totalRefund || 0), 0),
    [monthReturns],
  );

  const years = Array.from({ length: 2035 - 2024 + 1 }, (_, index) => 2024 + index);
  const monthDays = new Date(year, month + 1, 0).getDate();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const days: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: monthDays }, (_, index) => index + 1),
  ];
  const weekdays = isRu ? WEEKDAYS_RU : WEEKDAYS_UZ;
  const monthNames = isRu ? MONTH_NAMES_RU : MONTH_NAMES_UZ;
  const monthLabel = monthNames[month];

  const exportReport = (rows: Sale[], title: string, filename: string) => {
    let rowNum = 1;
    const data = rows.flatMap((sale) => {
      const customer = customers.find((item) => item.id === sale.customerId);
      return sale.items.map((item, index) => {
        const product = products.find((p) => p.id === item.productId);
        const somTotal = index === 0 ? sale.total : 0;
        return {
          number: rowNum++,
          date: formatDateTime(sale.date),
          branch: sale.branch || defaultBranch,
          customer: customer?.name || t("sales.generalCustomer"),
          phone: customer?.phone || "",
          product: product?.name || item.productName || t("sales.unknownProduct"),
          quantity: item.qty,
          priceSom: item.price,
          priceUsd: product?.sellPriceUsd || Number((item.price / activeRate).toFixed(2)),
          discountSom: index === 0 ? sale.discount : 0,
          totalSom: somTotal,
          totalUsd: somTotal > 0 ? Number((somTotal / activeRate).toFixed(2)) : 0,
          payment: paymentLabel(t, sale.paymentType),
        };
      });
    });
    exportToExcel(
      data,
      [
        { label: "№", key: "number" },
        { label: t("reports.date"), key: "date" },
        { label: tr("Filial", "Филиал"), key: "branch" },
        { label: t("sales.customer"), key: "customer" },
        { label: t("common.phone"), key: "phone" },
        { label: t("common.product"), key: "product" },
        { label: t("products.qty"), key: "quantity" },
        { label: `${t("sales.unitPrice")} (${tr("so'm", "сум")})`, key: "priceSom" },
        { label: `${t("sales.unitPrice")} ($)`, key: "priceUsd" },
        { label: `${t("sales.discount")} (${tr("so'm", "сум")})`, key: "discountSom" },
        { label: `${t("common.total")} (${tr("so'm", "сум")})`, key: "totalSom" },
        { label: `${t("common.total")} ($)`, key: "totalUsd" },
        { label: t("sales.payment"), key: "payment" },
      ],
      title,
      filename,
    );
    toast.success(t("reports.excelDownloaded"));
  };

  const exportMonth = () =>
    exportReport(
      monthSales,
      `${tr("Oylik Hisobot", "Месячный отчёт")} - ${monthLabel} ${year}`,
      `oylik_${year}-${String(month + 1).padStart(2, "0")}.xls`,
    );
  const exportYear = () =>
    exportReport(
      yearSales,
      `${tr("Yillik Hisobot", "Годовой отчёт")} - ${year}`,
      `yillik_${year}.xls`,
    );

  const moveMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setMonthDate(next);
    setSelectedDate(dayKey(next));
  };

  const sectionMeta: Record<ReportsTab, { label: string; subtitle: string }> = {
    overview: {
      label: tr("Tahlil va Grafik", "Аналитика и график"),
      subtitle: tr(
        "Sotuv dinamikasi, foyda-zarar (P&L), filiallar va sotuvchilar tahlili",
        "Динамика продаж, прибыль и убытки (P&L), филиалы и продавцы",
      ),
    },
    products: {
      label: tr("Sotilgan tovarlar tahlili", "Анализ проданных товаров"),
      subtitle: tr(
        "Eng ko'p sotilgan mahsulotlar, soni, tushumi va marja tahlili",
        "Самые продаваемые товары, количество, выручка и маржа",
      ),
    },
    sales: {
      label: tr("Sotuvlar ro'yxati", "Список продаж"),
      subtitle: tr(
        "Barcha urilgan cheklar tarixi, filtri va chekni qayta chop etish",
        "История всех чеков, фильтры и повторная печать",
      ),
    },
    calendar: {
      label: tr("Kalendar", "Календарь"),
      subtitle: `${monthLabel} ${year} - ${tr("Kunma-kun savdo kalendari", "Дневной календарь продаж")}`,
    },
  };

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      <PageHeader
        title={`${t("reports.title")} · ${sectionMeta[tab].label}`}
        subtitle={sectionMeta[tab].subtitle}
        actions={
          tab === "calendar" && canShowProfit ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-medium text-xs h-9"
                onClick={exportMonth}
                disabled={!monthSales.length}
              >
                <FileSpreadsheet className="mr-1.5 h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {tr("Oylik Excel", "Excel за месяц")} ({monthLabel})
              </Button>
              <Button
                variant="outline"
                className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-medium text-xs h-9"
                onClick={exportYear}
                disabled={!yearSales.length}
              >
                <FileSpreadsheet className="mr-1.5 h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {tr("Yillik Excel", "Excel за год")} ({year})
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {(["overview", "products", "sales", "calendar"] as ReportsTab[]).map((rTab) => {
          const isAct = tab === rTab;
          return (
            <Link
              key={rTab}
              to="/reports"
              search={rTab === "overview" ? {} : { tab: rTab }}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                isAct
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card text-muted-foreground border-border/70 hover:text-foreground"
              }`}
            >
              {sectionMeta[rTab].label}
            </Link>
          );
        })}
      </div>

      {tab !== "calendar" ? (
        <ReportsPage hideHeader section={tab} />
      ) : (
        <div className="space-y-4">
          {/* Monthly KPI Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <StatCard
              label={tr("Oylik jami sotuv", "Продажи за месяц")}
              value={formatSom(monthTotal)}
              subValue={formatUsd(monthTotal / activeRate)}
              icon={Wallet}
              accent="primary"
            />
            {canShowProfit && (
              <StatCard
                label={tr("Oylik yalpi foyda", "Валовая прибыль за месяц")}
                value={formatSom(monthProfit)}
                subValue={`${tr("Sof:", "Чист.:")} ${formatSom(monthProfit - monthExpenseTotal)}`}
                icon={TrendingUp}
                accent="success"
              />
            )}
            <StatCard
              label={tr("Xarajat / Qaytarish", "Расход / Возвраты")}
              value={formatSom(monthExpenseTotal + monthReturnRefund)}
              subValue={
                monthReturnRefund > 0
                  ? `${tr("Qaytarish:", "Возвраты:")} ${formatSom(monthReturnRefund)}`
                  : undefined
              }
              icon={Receipt}
              accent="destructive"
            />
            <StatCard
              label={tr("Oylik chegirmalar", "Скидки за месяц")}
              value={formatSom(monthDiscount)}
              subValue={monthDiscount > 0 ? formatUsd(monthDiscount / activeRate) : undefined}
              icon={Percent}
              accent="warning"
            />
            <StatCard
              label={tr("Tranzaksiyalar", "Транзакции")}
              value={`${monthSales.length} ${tr("ta", "шт.")}`}
              subValue={
                monthSales.length > 0
                  ? `${tr("O'rtacha:", "Средний:")} ${formatSom(monthTotal / monthSales.length)}`
                  : undefined
              }
              icon={ShoppingCart}
              accent="info"
            />
          </div>

          <Card className="rounded-2xl card-elevated border-border/60">
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => moveMonth(-1)}
                  aria-label={t("reports.previousMonth")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>

                {/* Month Picker Popover Grid */}
                <Popover
                  open={monthPickerOpen}
                  onOpenChange={(v) => {
                    setMonthPickerOpen(v);
                    if (v) setPickerYear(year);
                  }}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="font-bold text-base px-4 h-9 flex items-center gap-2 hover:bg-accent cursor-pointer min-w-44 justify-center"
                    >
                      <span>
                        {monthLabel} {year}
                      </span>
                      <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-200" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 p-4 space-y-4" align="start">
                    <div className="flex items-center justify-between border-b pb-3">
                      <span className="font-semibold text-sm">
                        {tr("Oyni tanlang", "Выберите месяц")}
                      </span>
                      <Select
                        value={String(pickerYear)}
                        onValueChange={(value) => setPickerYear(Number(value))}
                      >
                        <SelectTrigger className="w-24 h-8 text-xs font-semibold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {years.map((item) => (
                            <SelectItem key={item} value={String(item)}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {monthNames.map((name, idx) => {
                        const isSelected = year === pickerYear && month === idx;
                        const isCurrent =
                          today.getFullYear() === pickerYear && today.getMonth() === idx;

                        return (
                          <Button
                            key={name}
                            type="button"
                            variant={isSelected ? "default" : "outline"}
                            size="sm"
                            className={`h-10 text-xs font-medium transition-all ${
                              isSelected ? "font-bold shadow-xs" : ""
                            } ${
                              isCurrent && !isSelected
                                ? "border-primary text-primary font-semibold"
                                : ""
                            }`}
                            onClick={() => {
                              const next = new Date(pickerYear, idx, 1);
                              setMonthDate(next);
                              setSelectedDate(dayKey(next));
                              setMonthPickerOpen(false);
                            }}
                          >
                            {name}
                          </Button>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>

                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => moveMonth(1)}
                  aria-label={t("reports.nextMonth")}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex items-center gap-2">
                {branchOptions.length > 0 && (
                  <Select value={branchFilter} onValueChange={setBranchFilter}>
                    <SelectTrigger className="h-9 w-[175px] text-xs font-medium">
                      <Building2 className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{tr("Barcha filiallar", "Все филиалы")}</SelectItem>
                      {branchOptions.map((b) => (
                        <SelectItem key={b} value={b}>
                          {b}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Badge
                  variant="outline"
                  className="px-3 py-1 font-mono text-xs border-primary/30 bg-primary/5 text-primary"
                >
                  1 $ = {formatSom(activeRate)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-2 sm:px-6 pb-3 sm:pb-6">
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {weekdays.map((weekday) => (
                  <div
                    key={weekday}
                    className="py-1.5 sm:py-2 text-center text-[11px] sm:text-xs text-muted-foreground font-semibold"
                  >
                    {weekday}
                  </div>
                ))}
                {days.map((day, index) => {
                  if (!day) return <div key={`blank-${index}`} />;
                  const key = dayKey(new Date(year, month, day));
                  const rows = salesByDay.get(key) || [];
                  const amount = rows.reduce((sum, sale) => sum + sale.total, 0);
                  const amountUsd = amount / activeRate;
                  const isToday = key === todayKey;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => navigate({ to: "/report-day/$date", params: { date: key } })}
                      className={`flex min-h-14 sm:min-h-20 min-w-0 flex-col rounded-lg border p-1 sm:p-2 text-left hover:border-primary/60 transition-all ${
                        selectedDate === key
                          ? "border-primary bg-primary/10"
                          : isToday
                            ? "border-emerald-500/60 bg-emerald-500/5"
                            : "border-border/60"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs sm:text-sm font-semibold">{day}</span>
                        {isToday && (
                          <span className="hidden sm:inline text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                            {tr("Bugun", "Сегодня")}
                          </span>
                        )}
                      </div>
                      {rows.length > 0 && (
                        <>
                          <span className="mt-auto text-[9px] sm:text-[10px] text-muted-foreground truncate">
                            {t("reports.saleCount", { count: rows.length })}
                          </span>
                          <span className="truncate text-[9px] sm:text-[10px] font-semibold text-primary">
                            {formatSom(amount)}
                          </span>
                          <span className="hidden sm:block truncate text-[9px] text-muted-foreground">
                            {formatUsd(amountUsd)}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
