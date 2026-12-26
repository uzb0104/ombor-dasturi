import { useEffect, useMemo, useState } from "react";
import { Building2, Download, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/ui-kit";
import { usePagination } from "@/lib/ui-hooks";
import { exportToExcel } from "@/lib/export";
import { formatSom, formatDate, formatDateTime, canAccessCostAndExport } from "@/lib/constants";
import {
  buildBranchBreakdown,
  buildDailyTrendPoints,
  buildPaymentBreakdown,
  buildProductBreakdown,
  buildSellerBreakdown,
  buildStaleProductsReport,
  computeFinancialSummary,
  filterRecordsByPeriodAndBranch,
  toLocalDateKey,
  type ReportPeriod,
} from "@/lib/report-analytics";
import { useLocale, useT } from "@/lib/i18n";
import { paymentLabel } from "@/lib/i18n/helpers";
import { useStore } from "@/lib/store";
import type { Sale } from "@/lib/types";
import { toast } from "sonner";
import { ReceiptModal } from "@/components/sales/ReceiptModal";
import { ReportsPrintDialog } from "./ReportsPrintDialog";
import { ReportsOverviewSection } from "./ReportsOverviewSection";
import { ReportsProductsSection } from "./ReportsProductsSection";
import { ReportsSalesSection } from "./ReportsSalesSection";

export type ReportsSection = "overview" | "products" | "sales";

export function ReportsPage({
  hideHeader,
  section = "overview",
}: {
  hideHeader?: boolean;
  section?: ReportsSection;
} = {}) {
  const t = useT();
  const { tr } = useLocale();
  const {
    sales,
    expenses,
    returns,
    products,
    customers,
    employees,
    sellerCommissions,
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
  const [staleDays, setStaleDays] = useState<number>(30);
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
    () => buildSellerBreakdown(filteredSales, employees, sellerCommissions),
    [filteredSales, employees, sellerCommissions],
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

  const staleProducts = useMemo(
    () =>
      buildStaleProductsReport(products, sales, {
        staleDays,
        branch: branchFilter,
        branches,
        usdRate: activeRate,
      }),
    [products, sales, staleDays, branchFilter, branches, activeRate],
  );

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
          seller: (sale.sellerId && empMap.get(sale.sellerId)) || tr("Kassir", "Кассир"),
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
        { label: tr("Filial", "Филиал"), key: "branch" },
        { label: tr("Sotuvchi", "Продавец"), key: "seller" },
        { label: t("sales.customer"), key: "customer" },
        { label: t("common.phone"), key: "phone" },
        { label: t("common.product"), key: "product" },
        { label: tr("Kategoriya", "Категория"), key: "category" },
        { label: t("products.qty"), key: "qty" },
        { label: `${t("sales.unitPrice")} (${tr("so'm", "сум")})`, key: "priceSom" },
        { label: `${t("sales.unitPrice")} ($)`, key: "priceUsd" },
        { label: `${t("sales.discount")} (${tr("so'm", "сум")})`, key: "discountSom" },
        { label: `${t("common.total")} (${tr("so'm", "сум")})`, key: "totalSom" },
        { label: `${t("common.total")} ($)`, key: "totalUsd" },
        { label: t("sales.payment"), key: "payment" },
      ],
      `${tr("Hisobot", "Отчёт")} - ${period.toUpperCase()}`,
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
        {tr("Chop etish / PDF", "Печать / PDF")}
      </Button>
    </div>
  );

  const periodOptions: Array<{ value: ReportPeriod; label: string }> = [
    { value: "today", label: t("common.today") },
    { value: "week", label: tr("7 kun", "7 дней") },
    { value: "month", label: tr("30 kun", "30 дней") },
    { value: "year", label: tr("Shu yil", "Этот год") },
    { value: "custom", label: tr("Sana oralig'i", "Произвольный период") },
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
                  <SelectValue placeholder={tr("Filial", "Филиал")} />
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
          </div>
          {hideHeader && actionButtons}
        </div>

        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/30 p-3">
            <span className="text-xs font-medium text-muted-foreground">
              {tr("Davr:", "Период:")}
            </span>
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

      {section === "overview" && (
        <ReportsOverviewSection
          summary={summary}
          chartPoints={chartPoints}
          paymentBreakdown={paymentBreakdown}
          branchBreakdown={branchBreakdown}
          sellerBreakdown={sellerBreakdown}
          canShowProfit={canShowProfit}
          activeRate={activeRate}
          t={t}
        />
      )}

      {section === "products" && (
        <ReportsProductsSection
          productBreakdown={productBreakdown}
          filteredProducts={filteredProducts}
          staleProducts={staleProducts}
          staleDays={staleDays}
          setStaleDays={setStaleDays}
          summary={summary}
          productSearch={productSearch}
          setProductSearch={setProductSearch}
          canShowProfit={canShowProfit}
          activeRate={activeRate}
        />
      )}

      {section === "sales" && (
        <ReportsSalesSection
          filteredSalesForTable={filteredSalesForTable}
          paginatedSales={paginatedSales}
          summaryTxCount={summary.txCount}
          salesSearch={salesSearch}
          setSalesSearch={setSalesSearch}
          salesPaymentFilter={salesPaymentFilter}
          setSalesPaymentFilter={setSalesPaymentFilter}
          page={page}
          setPage={setPage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          customers={customers}
          empMap={empMap}
          defaultBranch={defaultBranch}
          activeRate={activeRate}
          onSelectReceiptSale={setReceiptSale}
          t={t}
        />
      )}

      <ReportsPrintDialog
        open={printDialogOpen}
        onOpenChange={setPrintDialogOpen}
        period={period}
        customRangeLabel={period === "custom" ? `${customFrom} — ${customTo}` : undefined}
        branchLabel={branchFilter === "all" ? tr("Barcha filiallar", "Все филиалы") : branchFilter}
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
