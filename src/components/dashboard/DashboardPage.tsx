import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import { StatCard, PageHeader } from "@/components/ui-kit";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { canAccessCostAndExport, formatSom, hasRoutePermission } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import {
  Wallet,
  TrendingUp,
  Calendar,
  CalendarDays,
  PiggyBank,
  AlertTriangle,
  Package,
  ShoppingCart,
  ArrowDownToLine,
} from "lucide-react";
import { useT, useLocale } from "@/lib/i18n";
import { DashboardHeroBanner } from "./DashboardHeroBanner";
import { DashboardDetailDialog, type DetailKind } from "./DashboardDetailDialog";

export function DashboardPage() {
  const t = useT();
  const { lang, tr } = useLocale();
  const {
    user,
    activeStoreId,
    products: rawProducts,
    branches,
    activeBranch,
    sales,
    expenses,
    employees,
    customers,
    suppliers,
    usedBatteries = [],
    vehicleFilter,
    setVehicleFilter,
    vehicleBrands,
    businessType,
    usdRate,
    usdRateMode,
  } = useStore();

  const canSeeCostAndProfit = canAccessCostAndExport(user);
  const products = useMemo(
    () =>
      activeBranch === "all"
        ? rawProducts
        : rawProducts.map((p) => ({
            ...p,
            quantity: getProductBranchQty(p, activeBranch, branches),
          })),
    [rawProducts, activeBranch, branches],
  );
  const [detail, setDetail] = useState<DetailKind>(null);

  const filtered = useMemo(() => {
    if (vehicleFilter === "all") return { products, sales };
    const matchVehicle = (p: { vehicle?: string; vehicles?: string[] }) =>
      p.vehicle === vehicleFilter ||
      (p.vehicles && p.vehicles.includes(vehicleFilter)) ||
      (p.vehicle && p.vehicle.includes(vehicleFilter));

    const productIds = new Set(products.filter(matchVehicle).map((p) => p.id));
    return {
      products: products.filter(matchVehicle),
      sales: sales.filter((s) => s.items.some((i) => productIds.has(i.productId))),
    };
  }, [products, sales, vehicleFilter]);

  const warehouseValue = filtered.products.reduce(
    (a, p) => a + (p.buyPrice || 0) * (p.quantity || 0),
    0,
  );
  const totalProductsCount = filtered.products.length;
  const totalItemsQty = filtered.products.reduce((a, p) => a + (p.quantity || 0), 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const monthAgo = new Date(today);
  monthAgo.setDate(monthAgo.getDate() - 30);

  const sum = (arr: typeof filtered.sales) => arr.reduce((a, s) => a + (s.total || 0), 0);
  const sumProfit = (arr: typeof filtered.sales) => arr.reduce((a, s) => a + (s.profit || 0), 0);

  const todaySalesList = filtered.sales.filter((s) => new Date(s.date) >= today);
  const weekSalesList = filtered.sales.filter((s) => new Date(s.date) >= weekAgo);
  const monthSalesList = filtered.sales.filter((s) => new Date(s.date) >= monthAgo);

  const todaySales = sum(todaySalesList);
  const todayProfit = sumProfit(todaySalesList);
  const weekSales = sum(weekSalesList);
  const monthSales = sum(monthSalesList);
  const totalProfit = sumProfit(filtered.sales);
  const totalExpenses = expenses.reduce((a, e) => a + (e.amount || 0), 0);
  const netProfit = totalProfit - totalExpenses;

  // Faqat mijozlar qarzi (nasiyalar)
  const customerDebt = customers.reduce((a, c) => a + (c.debt || 0), 0);
  const debtCustomersCount = customers.filter((c) => (c.debt || 0) > 0).length;

  const lowStock = filtered.products
    .filter((p) => p.quantity > 0 && p.quantity <= p.minQty)
    .slice(0, 6);
  const outStock = filtered.products.filter((p) => p.quantity === 0).slice(0, 4);
  const mobileQuickActions = [
    {
      to: "/sales",
      label: tr("Kassa", "Касса"),
      icon: ShoppingCart,
      tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
    },
    {
      to: "/products",
      label: tr("Tovarlar", "Товары"),
      icon: Package,
      tone: "bg-primary/15 text-primary border-primary/25",
    },
    {
      to: "/incoming",
      label: tr("Kirim", "Приход"),
      icon: ArrowDownToLine,
      tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25",
    },
    {
      to: "/debts",
      label: tr("Qarzlar", "Долги"),
      icon: Wallet,
      tone: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25",
    },
  ].filter((a) => hasRoutePermission(user, a.to, activeStoreId));

  return (
    <div className="space-y-6">
      <PageHeader
        showBack={false}
        title={tr("Dashboard", "Панель управления")}
        subtitle={
          businessType === "construction"
            ? tr(
                "Qurilish mollari do'koni — ombor, savdo va moliya ko'rsatkichlari",
                "Магазин стройматериалов — показатели склада, продаж и финансов",
              )
            : businessType === "general"
              ? tr(
                  "Do'kon — ombor, savdo va moliya ko'rsatkichlari",
                  "Магазин — показатели склада, продаж и финансов",
                )
              : businessType !== "auto" || vehicleFilter === "all"
                ? t("dashboard.subtitleAll")
                : t("dashboard.subtitleFilter", { brand: vehicleFilter })
        }
        actions={
          businessType === "auto" && vehicleBrands.length > 0 ? (
            <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("nav.all")}</SelectItem>
                {vehicleBrands.map((brand) => (
                  <SelectItem key={brand} value={brand}>
                    {brand}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : undefined
        }
      />

      <DashboardHeroBanner
        todaySales={todaySales}
        todaySalesCount={todaySalesList.length}
        todayProfit={todayProfit}
        monthSales={monthSales}
        netProfit={netProfit}
        warehouseValue={warehouseValue}
        totalProductsCount={totalProductsCount}
        totalItemsQty={totalItemsQty}
        customerDebt={customerDebt}
        debtCustomersCount={debtCustomersCount}
        usdRate={usdRate}
        usdRateMode={usdRateMode}
        canSeeProfitAndCost={canSeeCostAndProfit}
        lang={lang}
      />

      {mobileQuickActions.length > 0 && (
        <div className="grid grid-cols-4 gap-2 md:hidden">
          {mobileQuickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-border/70 bg-card p-2.5 shadow-xs active:scale-95 transition"
              >
                <span className={`grid h-10 w-10 place-items-center rounded-xl border ${act.tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold text-foreground truncate max-w-full">
                  {act.label}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Asosiy ko'rsatkichlar kartochkalari */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 ${canSeeCostAndProfit ? "lg:grid-cols-6" : "lg:grid-cols-4"} gap-2.5 sm:gap-3`}
      >
        {canSeeCostAndProfit && (
          <StatCard
            label={t("dashboard.warehouseValue")}
            value={formatSom(warehouseValue)}
            hint={`${totalProductsCount} ${tr("xil", "поз.")} · ${totalItemsQty} ${tr("dona", "шт.")}`}
            icon={Package}
            accent="primary"
            onClick={() => setDetail("warehouse")}
          />
        )}
        <StatCard
          label={t("dashboard.todaySales")}
          value={formatSom(todaySales)}
          hint={`${todaySalesList.length} ${tr("ta savdo", "продаж")}`}
          icon={TrendingUp}
          accent="success"
          onClick={() => setDetail("today")}
        />
        <StatCard
          label={t("dashboard.weekSales")}
          value={formatSom(weekSales)}
          hint={`${weekSalesList.length} ${tr("ta savdo", "продаж")}`}
          icon={Calendar}
          accent="info"
          onClick={() => setDetail("week")}
        />
        <StatCard
          label={t("dashboard.monthSales")}
          value={formatSom(monthSales)}
          hint={`${monthSalesList.length} ${tr("ta savdo", "продаж")}`}
          icon={CalendarDays}
          accent="info"
          onClick={() => setDetail("month")}
        />
        {canSeeCostAndProfit && (
          <StatCard
            label={t("dashboard.grossProfit")}
            value={formatSom(totalProfit)}
            hint={`${tr("Sof foyda:", "Чистая прибыль:")} ${formatSom(netProfit)}`}
            icon={PiggyBank}
            accent="success"
            onClick={() => setDetail("profit")}
          />
        )}
        <StatCard
          label={t("dashboard.debt")}
          value={formatSom(customerDebt)}
          hint={`${debtCustomersCount} ${tr("ta mijoz qarzdor", "должников")}`}
          icon={customerDebt > 0 ? AlertTriangle : Wallet}
          accent={customerDebt > 0 ? "destructive" : "primary"}
          onClick={() => setDetail("debt")}
        />
      </div>

      {/* Kam qolgan yoki tugagan tovarlar ogohlantirishi */}
      {(lowStock.length > 0 || outStock.length > 0) && (
        <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-warning-foreground mt-0.5" />
          <div className="text-sm">
            <div className="font-medium">{t("dashboard.stockAlert")}</div>
            <div className="text-muted-foreground mt-0.5">
              {t("dashboard.stockAlertDesc", { low: lowStock.length, out: outStock.length })}
            </div>
          </div>
        </div>
      )}

      {/* Batafsil ma'lumot modali */}
      <DashboardDetailDialog
        kind={detail}
        onClose={() => setDetail(null)}
        ctx={{
          products: filtered.products,
          sales: filtered.sales,
          expenses,
          employees,
          customers,
          suppliers,
          usedBatteries,
        }}
      />
    </div>
  );
}
