import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Download,
  FileText,
  LineChart as LineChartIcon,
  Package,
  Percent,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  ShoppingCart,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, StatCard, PaginationBar } from "@/components/ui-kit";
import { usePagination } from "@/lib/ui-hooks";
import { exportToExcel } from "@/lib/export";
import {
  formatSom,
  formatUsd,
  formatDate,
  formatDateTime,
  canAccessCostAndExport,
} from "@/lib/constants";
import {
  buildBranchBreakdown,
  buildDailyTrendPoints,
  buildPaymentBreakdown,
  buildProductBreakdown,
  buildSellerBreakdown,
  computeFinancialSummary,
  filterRecordsByPeriodAndBranch,
  toLocalDateKey,
  type ReportPeriod,
} from "@/lib/report-analytics";
import { useT } from "@/lib/i18n";
import { paymentLabel } from "@/lib/i18n/helpers";
import { useStore } from "@/lib/store";
import type { Sale } from "@/lib/types";
import { toast } from "sonner";
import { ReportsChart } from "@/components/ReportsChart";
import { ReceiptModal } from "@/components/sales/ReceiptModal";
import { ReportsPrintDialog } from "./ReportsPrintDialog";

export type ReportsSection = "overview" | "products" | "sales";

export function ReportsPage({
  hideHeader,
  section = "overview",
}: {
  hideHeader?: boolean;
  section?: ReportsSection;
} = {}) {
  const t = useT();
  const {
    sales,
    expenses,
    returns,
    products,
    customers,
    employees,
    branches,
    activeBranch,
    usdRate,
    user,
  } = useStore();
  const canShowProfit = canAccessCostAndExport(user);
  const activeRate = usdRate > 0 ? usdRate : 12835;
  const defaultBranch = branches[0] || "Asosiy ombor";

  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [branchFilter, setBranchFilter] = useState<string>(() => activeBranch || "all");
  useEffect(() => {
    setBranchFilter(activeBranch || "all");
  }, [activeBranch]);
  const [customFrom, setCustomFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return toLocalDateKey(d);
  });
  const [customTo, setCustomTo] = useState<string>(() => toLocalDateKey(new Date()));
  const [productSearch, setProductSearch] = useState("");
  const [salesSearch, setSalesSearch] = useState("");
  const [salesPaymentFilter, setSalesPaymentFilter] = useState<string>("all");
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);

  const branchOptions = useMemo(() => {
    const set = new Set<string>(branches);
    sales.forEach((s) => {
      if (s.branch) set.add(s.branch);
    });
    return Array.from(set);
  }, [branches, sales]);

  const filteredSales = useMemo(
    () =>
      filterRecordsByPeriodAndBranch(sales, {
        period,
        customFrom,
        customTo,
        branch: branchFilter,
        defaultBranch,
      }).sort((a, b) => +new Date(b.date) - +new Date(a.date)),
    [sales, period, customFrom, customTo, branchFilter, defaultBranch],
  );

  const filteredExpenses = useMemo(
    () =>
      filterRecordsByPeriodAndBranch(expenses, {
        period,
        customFrom,
        customTo,
        branch: branchFilter,
        defaultBranch,
      }),
    [expenses, period, customFrom, customTo, branchFilter, defaultBranch],
  );

  const filteredReturns = useMemo(
    () =>
      filterRecordsByPeriodAndBranch(returns, {
        period,
        customFrom,
        customTo,
        branch: branchFilter,
        defaultBranch,
      }),
    [returns, period, customFrom, customTo, branchFilter, defaultBranch],
  );

  const summary = useMemo(
    () => computeFinancialSummary(filteredSales, filteredExpenses, filteredReturns),
    [filteredSales, filteredExpenses, filteredReturns],
  );

  const chartPoints = useMemo(() => buildDailyTrendPoints(filteredSales), [filteredSales]);
  const paymentBreakdown = useMemo(() => buildPaymentBreakdown(filteredSales), [filteredSales]);
  const branchBreakdown = useMemo(
    () => buildBranchBreakdown(filteredSales, defaultBranch),
    [filteredSales, defaultBranch],
  );
  const sellerBreakdown = useMemo(
    () => buildSellerBreakdown(filteredSales, employees),
    [filteredSales, employees],
  );
  const productBreakdown = useMemo(
    () => buildProductBreakdown(filteredSales, products),
    [filteredSales, products],
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return productBreakdown;
    return productBreakdown.filter(
      (p) => p.name.toLowerCase().includes(q) || p.vehicle.toLowerCase().includes(q),
    );
  }, [productBreakdown, productSearch]);

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e.name])), [employees]);

  const filteredSalesForTable = useMemo(() => {
    const q = salesSearch.trim().toLowerCase();
    return filteredSales.filter((sale) => {
      if (salesPaymentFilter !== "all" && sale.paymentType !== salesPaymentFilter) return false;
      if (!q) return true;
      const customer = customers.find((c) => c.id === sale.customerId);
      const sellerName = (sale.sellerId && empMap.get(sale.sellerId)) || "";
      const branchName = sale.branch || defaultBranch;
      const itemMatch = sale.items.some((it) => {
        const p = products.find((prod) => prod.id === it.productId);
        return (p?.name || it.productName || "").toLowerCase().includes(q);
      });
      return (
        (customer?.name || "").toLowerCase().includes(q) ||
        (customer?.phone || "").toLowerCase().includes(q) ||
        sellerName.toLowerCase().includes(q) ||
        branchName.toLowerCase().includes(q) ||
        itemMatch
      );
    });
  }, [filteredSales, salesSearch, salesPaymentFilter, customers, products, empMap, defaultBranch]);

  const {
    paged: paginatedSales,
    page,
    setPage,
    totalPages,
    totalItems,
    pageSize,
  } = usePagination(filteredSalesForTable, 50);

  const exportExcel = () => {
    let rowNum = 1;
    const rows = filteredSales.flatMap((sale) => {
      const customer = customers.find((c) => c.id === sale.customerId);
      return sale.items.map((item, idx) => {
        const product = products.find((p) => p.id === item.productId);
        const somTotal = idx === 0 ? sale.total : 0;
        return {
          number: rowNum++,
          date: formatDateTime(sale.date),
          branch: sale.branch || defaultBranch,
          seller: (sale.sellerId && empMap.get(sale.sellerId)) || "Kassir",
          customer: customer?.name || t("sales.generalCustomer"),
          phone: customer?.phone || "",
          product: product?.name || item.productName || t("sales.unknownProduct"),
          category: product?.category || "",
          qty: item.qty,
          priceSom: item.price,
          priceUsd: product?.sellPriceUsd || Number((item.price / activeRate).toFixed(2)),
          discountSom: idx === 0 ? sale.discount : 0,
          totalSom: somTotal,
          totalUsd: somTotal > 0 ? Number((somTotal / activeRate).toFixed(2)) : 0,
          payment: paymentLabel(t, sale.paymentType),
        };
      });
    });

    exportToExcel(
      rows,
      [
        { label: "№", key: "number" },
        { label: t("reports.date"), key: "date" },
        { label: "Filial", key: "branch" },
        { label: "Sotuvchi", key: "seller" },
        { label: t("sales.customer"), key: "customer" },
        { label: t("common.phone"), key: "phone" },
        { label: t("common.product"), key: "product" },
        { label: "Kategoriya", key: "category" },
        { label: t("products.qty"), key: "qty" },
        { label: `${t("sales.unitPrice")} (so'm)`, key: "priceSom" },
        { label: `${t("sales.unitPrice")} ($)`, key: "priceUsd" },
        { label: `${t("sales.discount")} (so'm)`, key: "discountSom" },
        { label: `${t("common.total")} (so'm)`, key: "totalSom" },
        { label: `${t("common.total")} ($)`, key: "totalUsd" },
        { label: t("sales.payment"), key: "payment" },
      ],
      `Hisobot - ${period.toUpperCase()}`,
      `hisobot_${period}_${formatDate(new Date()).replace(/\//g, "-")}.xls`,
    );
    toast.success(t("reports.excelDownloaded"));
  };

  const actionButtons = (
    <div className="flex flex-wrap items-center gap-2">
      <Badge
        variant="outline"
        className="px-3 py-1 font-mono text-xs border-primary/30 bg-primary/5 text-primary"
      >
        1 $ = {formatSom(activeRate)}
      </Badge>
      {canShowProfit && (
        <Button variant="outline" size="sm" onClick={exportExcel} disabled={!filteredSales.length}>
          <Download className="h-4 w-4 mr-1.5" />
          Excel
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={() => setPrintDialogOpen(true)}>
        <FileText className="h-4 w-4 mr-1.5" />
        Chop etish / PDF
      </Button>
    </div>
  );

  const periodOptions: Array<{ value: ReportPeriod; label: string }> = [
    { value: "today", label: t("common.today") },
    { value: "week", label: "7 kun" },
    { value: "month", label: "30 kun" },
    { value: "year", label: "Shu yil" },
    { value: "custom", label: "Sana oralig'i" },
    { value: "all", label: t("common.all") },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {!hideHeader && (
        <PageHeader
          title={t("reports.title")}
          subtitle={t("reports.subtitle")}
          actions={actionButtons}
        />
      )}

      {/* Period Selector, Branch Filter & Action Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 p-1 bg-muted/60 rounded-xl border border-border/60">
              {periodOptions.map((opt) => (
                <Button
                  key={opt.value}
                  variant={opt.value === period ? "default" : "ghost"}
                  size="sm"
                  className="text-xs font-semibold h-8"
                  onClick={() => {
                    setPeriod(opt.value);
                    setPage(1);
                  }}
                >
                  {opt.label}
                </Button>
              ))}
            </div>

            {branchOptions.length > 0 && (
              <Select
                value={branchFilter}
                onValueChange={(v) => {
                  setBranchFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-9 w-[170px] text-xs font-medium">
                  <Building2 className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                  <SelectValue placeholder="Filial" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha filiallar</SelectItem>
                  {branchOptions.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {hideHeader && actionButtons}
        </div>

        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/30 p-3">
            <span className="text-xs font-medium text-muted-foreground">Davr:</span>
            <Input
              type="date"
              value={customFrom}
              onChange={(e) => {
                setCustomFrom(e.target.value);
                setPage(1);
              }}
              className="h-8 w-40 text-xs"
            />
            <span className="text-xs text-muted-foreground">—</span>
            <Input
              type="date"
              value={customTo}
              onChange={(e) => {
                setCustomTo(e.target.value);
                setPage(1);
              }}
              className="h-8 w-40 text-xs"
            />
          </div>
        )}
      </div>

      {/* OVERVIEW SECTION: KPIs + Chart + Payment + Branch/Seller */}
      {section === "overview" && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard
              label="Jami sotuv"
              value={formatSom(summary.totalSales)}
              subValue={formatUsd(summary.totalSales / activeRate)}
              icon={Wallet}
              accent="primary"
            />
            {canShowProfit && (
              <StatCard
                label="Yalpi foyda"
                value={formatSom(summary.totalProfit)}
                subValue={`Marja: ${summary.marginPct.toFixed(1)}%`}
                icon={TrendingUp}
                accent="success"
              />
            )}
            {canShowProfit && (
              <StatCard
                label="Sof qoldiq (P&L)"
                value={formatSom(summary.netOperatingProfit)}
                subValue={formatUsd(summary.netOperatingProfit / activeRate)}
                icon={Wallet}
                accent={summary.netOperatingProfit >= 0 ? "success" : "destructive"}
              />
            )}
            <StatCard
              label="Xarajatlar"
              value={formatSom(summary.totalExpense)}
              subValue={
                summary.totalReturnsRefund > 0
                  ? `Qaytarish: ${formatSom(summary.totalReturnsRefund)}`
                  : undefined
              }
              icon={summary.totalReturnsRefund > 0 ? RotateCcw : Receipt}
              accent="destructive"
            />
            <StatCard
              label="Chegirmalar"
              value={formatSom(summary.totalDiscount)}
              subValue={
                summary.totalDiscount > 0
                  ? formatUsd(summary.totalDiscount / activeRate)
                  : undefined
              }
              icon={Percent}
              accent="warning"
            />
            <StatCard
              label="Cheklar / Tovarlar"
              value={`${summary.txCount} ta`}
              subValue={`${summary.itemsSold} dona · O'rt: ${formatSom(summary.avgCheck)}`}
              icon={ShoppingCart}
              accent="info"
            />
          </div>

          <Card className="rounded-2xl card-elevated border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <LineChartIcon className="h-4 w-4 text-primary" />
                  Sotuv dinamikasi (kunlar kesimida)
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {chartPoints.length} kun ma&apos;lumoti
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
                        {count} ta · {sharePct.toFixed(0)}%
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
                    Filiallar kesimida savdo
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {branchBreakdown.length === 0 ? (
                    <div className="text-xs text-muted-foreground py-4 text-center">
                      Ma&apos;lumotlar yo&apos;q
                    </div>
                  ) : (
                    branchBreakdown.map((b) => (
                      <div key={b.branch} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{b.branch}</span>
                          <span className="tabular-nums font-medium">
                            {formatSom(b.total)}{" "}
                            <span className="text-muted-foreground">
                              ({b.count} chek · {b.sharePct.toFixed(0)}%)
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
                            Foyda: +{formatSom(b.profit)}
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
                    Sotuvchilar (kassirlar) reytingi
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {sellerBreakdown.length === 0 ? (
                    <div className="text-xs text-muted-foreground py-4 text-center">
                      Ma&apos;lumotlar yo&apos;q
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
                              ({s.count} ta · {s.sharePct.toFixed(0)}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(100, s.sharePct)}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-muted-foreground text-right tabular-nums">
                          O&apos;rtacha chek: {formatSom(s.avgCheck)}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}

      {/* PRODUCTS SECTION */}
      {section === "products" && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard
              label="Sotilgan xil"
              value={`${productBreakdown.length} xil`}
              icon={Package}
              accent="primary"
            />
            <StatCard
              label="Jami sotilgan dona"
              value={`${summary.itemsSold} ta`}
              icon={ShoppingCart}
              accent="info"
            />
            <StatCard
              label="Tovarlar savdosi"
              value={formatSom(summary.totalSales)}
              subValue={formatUsd(summary.totalSales / activeRate)}
              icon={Wallet}
              accent="primary"
            />
            {canShowProfit && (
              <StatCard
                label="Yalpi foyda"
                value={formatSom(summary.totalProfit)}
                subValue={`Marja: ${summary.marginPct.toFixed(1)}%`}
                icon={TrendingUp}
                accent="success"
              />
            )}
          </div>

          <Card className="rounded-2xl card-elevated border-border/60 overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4 text-primary" />
                Sotilgan tovarlar tahlili ({filteredProducts.length} xil)
              </CardTitle>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Tovar nomi bo'yicha qidirish..."
                  className="pl-8 h-8 text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/70 backdrop-blur sticky top-0 z-10 text-xs text-muted-foreground uppercase border-b border-border/60">
                    <tr>
                      <th className="p-3 w-12 text-center">№</th>
                      <th className="p-3">Tovar</th>
                      <th className="p-3 text-center">Soni</th>
                      <th className="p-3 text-right">Sotuv summasi</th>
                      {canShowProfit && <th className="p-3 text-right">Sof foyda / Marja</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td
                          colSpan={canShowProfit ? 5 : 4}
                          className="p-6 text-center text-muted-foreground"
                        >
                          Ma&apos;lumotlar yo&apos;q
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((product, idx) => (
                        <tr key={product.productId} className="hover:bg-muted/30 transition-colors">
                          <td className="p-3 text-center text-xs text-muted-foreground font-mono">
                            {idx + 1}
                          </td>
                          <td className="p-3 font-medium text-xs">
                            <div>{product.name}</div>
                            {product.vehicle && (
                              <div className="text-[10px] text-muted-foreground">
                                {product.vehicle}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-center tabular-nums font-semibold text-xs">
                            {product.totalQty}
                          </td>
                          <td className="p-3 text-right tabular-nums text-xs font-medium">
                            <div>{formatSom(product.totalRevenue)}</div>
                            <div className="text-[10px] text-muted-foreground">
                              {formatUsd(product.totalRevenue / activeRate)}
                            </div>
                          </td>
                          {canShowProfit && (
                            <td className="p-3 text-right text-xs tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                              <div>+{formatSom(product.totalProfit)}</div>
                              <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-normal">
                                Marja: {product.marginPct.toFixed(1)}%
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* SALES LIST SECTION */}
      {section === "sales" && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard
              label="Cheklar soni"
              value={`${filteredSalesForTable.length} ta`}
              subValue={`Jami davrda: ${summary.txCount} ta`}
              icon={ShoppingCart}
              accent="primary"
            />
            <StatCard
              label="Jami sotuv"
              value={formatSom(filteredSalesForTable.reduce((s, x) => s + x.total, 0))}
              icon={Wallet}
              accent="success"
            />
            <StatCard
              label="Chegirmalar"
              value={formatSom(filteredSalesForTable.reduce((s, x) => s + (x.discount || 0), 0))}
              icon={Percent}
              accent="warning"
            />
            <StatCard
              label="O'rtacha chek"
              value={formatSom(
                filteredSalesForTable.length > 0
                  ? filteredSalesForTable.reduce((s, x) => s + x.total, 0) /
                      filteredSalesForTable.length
                  : 0,
              )}
              icon={Receipt}
              accent="info"
            />
          </div>

          <Card className="rounded-2xl card-elevated border-border/60 overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-primary" />
                Sotuvlar ro&apos;yxati ({filteredSalesForTable.length} ta)
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={salesSearch}
                    onChange={(e) => {
                      setSalesSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Mijoz, tovar, kassir..."
                    className="pl-8 h-8 text-xs"
                  />
                </div>
                <Select
                  value={salesPaymentFilter}
                  onValueChange={(v) => {
                    setSalesPaymentFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-8 w-[140px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha to&apos;lovlar</SelectItem>
                    <SelectItem value="Naqd">Naqd</SelectItem>
                    <SelectItem value="Karta">Karta</SelectItem>
                    <SelectItem value="O'tkazma">O&apos;tkazma</SelectItem>
                    <SelectItem value="Qarz">Qarz</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/70 backdrop-blur sticky top-0 z-10 text-xs text-muted-foreground uppercase border-b border-border/60">
                    <tr>
                      <th className="p-3 w-12 text-center">№</th>
                      <th className="p-3">Sana va vaqt</th>
                      <th className="p-3">Mijoz / Filial</th>
                      <th className="p-3 text-center">To&apos;lov</th>
                      <th className="p-3 text-right">Chegirma</th>
                      <th className="p-3 text-right">Umumiy summa</th>
                      <th className="p-3 text-right w-20">Chek</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {paginatedSales.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-muted-foreground">
                          Bu davr uchun sotuvlar yo&apos;q
                        </td>
                      </tr>
                    ) : (
                      paginatedSales.map((sale, idx) => {
                        const rowNumber = (page - 1) * pageSize + idx + 1;
                        const customer = customers.find((c) => c.id === sale.customerId);
                        const sellerName = (sale.sellerId && empMap.get(sale.sellerId)) || "Kassir";
                        return (
                          <tr key={sale.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-3 text-center text-xs text-muted-foreground font-mono">
                              {rowNumber}
                            </td>
                            <td className="p-3 text-xs whitespace-nowrap text-muted-foreground font-mono">
                              {formatDateTime(sale.date)}
                            </td>
                            <td className="p-3">
                              <div className="text-xs font-medium">
                                {customer?.name || t("sales.generalCustomer")}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {sale.branch || defaultBranch} · {sellerName}
                              </div>
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant={sale.paymentType === "Qarz" ? "destructive" : "secondary"}
                                className="text-[11px] font-medium"
                              >
                                {paymentLabel(t, sale.paymentType)}
                              </Badge>
                            </td>
                            <td className="p-3 text-right text-xs tabular-nums">
                              {sale.discount > 0 ? (
                                <span className="text-amber-600 dark:text-amber-400 font-medium">
                                  -{formatSom(sale.discount)}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="p-3 text-right font-semibold text-xs tabular-nums">
                              <div>{formatSom(sale.total)}</div>
                              <div className="text-[10px] text-muted-foreground font-normal">
                                {formatUsd(sale.total / activeRate)}
                              </div>
                            </td>
                            <td className="p-3 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                title="Chekni ko'rish va chop etish"
                                onClick={() => setReceiptSale(sale)}
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                page={page}
                setPage={setPage}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
              />
            </CardContent>
          </Card>
        </>
      )}

      {/* Print dialog */}
      <ReportsPrintDialog
        open={printDialogOpen}
        onOpenChange={setPrintDialogOpen}
        period={period}
        customRangeLabel={period === "custom" ? `${customFrom} — ${customTo}` : undefined}
        branchLabel={branchFilter === "all" ? "Barcha filiallar" : branchFilter}
        totalSales={summary.totalSales}
        totalDiscount={summary.totalDiscount}
        totalProfit={summary.totalProfit}
        totalExpense={summary.totalExpense}
        totalReturnsRefund={summary.totalReturnsRefund}
        canShowProfit={canShowProfit}
        productBreakdown={productBreakdown}
        filteredSales={filteredSales}
        filteredExpenses={filteredExpenses}
        customers={customers}
        usdRate={activeRate}
        t={t}
      />

      <ReceiptModal
        open={Boolean(receiptSale)}
        onOpenChange={(open) => {
          if (!open) setReceiptSale(null);
        }}
        sale={receiptSale}
      />
    </div>
  );
}
