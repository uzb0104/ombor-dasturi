import { useMemo, useState } from "react";
import {
  Calendar,
  CreditCard,
  Download,
  Eye,
  Package,
  Receipt,
  Search,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PaginationBar, StatCard } from "@/components/ui-kit";
import { ReceiptModal } from "@/components/sales/ReceiptModal";
import { formatDate, formatSom, formatUnit } from "@/lib/constants";
import { exportToCSV, exportToExcel } from "@/lib/export";
import { getDateLocale, useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { usePagination } from "@/lib/ui-hooks";
import type { Sale } from "@/lib/types";
import {
  buildCustomerPurchaseItems,
  summarizeCustomerPurchases,
} from "./customer-purchase-history";

interface CustomerPurchaseHistoryTabProps {
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
}

export function CustomerPurchaseHistoryTab({
  selectedCustomerId,
  setSelectedCustomerId,
}: CustomerPurchaseHistoryTabProps) {
  const { isRu, tr } = useLocale();
  const locale = getDateLocale();
  const { sales, customers, products, businessType } = useStore();
  const isAutoStore = businessType === "auto";
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"items" | "summary">("items");
  const [previewSale, setPreviewSale] = useState<Sale | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const allItems = useMemo(
    () => buildCustomerPurchaseItems(sales, customers, products),
    [sales, customers, products],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    let fromDate: Date | null = null;
    if (period !== "all") {
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const daysMap: Record<string, number> = { today: 0, week: 7, month: 30 };
      const days = daysMap[period];
      if (days !== undefined) {
        fromDate = new Date(now);
        if (period !== "today") fromDate.setDate(fromDate.getDate() - days);
      }
    }

    return allItems.filter((row) => {
      if (selectedCustomerId !== "all" && row.customerId !== selectedCustomerId) return false;
      if (paymentFilter !== "all" && row.paymentType !== paymentFilter) return false;
      if (fromDate && new Date(row.date) < fromDate) return false;
      if (!q) return true;
      return (
        row.customerName.toLowerCase().includes(q) ||
        row.customerPhone.toLowerCase().includes(q) ||
        row.productName.toLowerCase().includes(q) ||
        row.vehicle.toLowerCase().includes(q) ||
        row.saleId.toLowerCase().includes(q)
      );
    });
  }, [allItems, selectedCustomerId, paymentFilter, period, search]);

  const customerSummaries = useMemo(
    () => summarizeCustomerPurchases(filteredItems, customers),
    [filteredItems, customers],
  );

  const stats = useMemo(() => {
    const uniqueSales = new Set(filteredItems.map((r) => r.saleId));
    const uniqueCustomers = new Set(filteredItems.map((r) => r.customerId));
    const totalUnits = filteredItems.reduce((s, r) => s + r.qty, 0);
    const totalAmount = filteredItems.reduce((s, r) => s + r.lineTotal, 0);
    return {
      salesCount: uniqueSales.size,
      customersCount: uniqueCustomers.size,
      totalUnits,
      totalAmount,
    };
  }, [filteredItems]);

  const itemsPg = usePagination(filteredItems, 50);
  const summaryPg = usePagination(customerSummaries, 50);

  const openReceipt = (saleId: string) => {
    const found = sales.find((s) => s.id === saleId);
    if (!found) return;
    setPreviewSale(found);
    setPreviewOpen(true);
  };

  const handleExport = (kind: "csv" | "excel") => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (viewMode === "summary") {
      const headers = [
        { label: tr("Mijoz", "Клиент"), key: "customerName" },
        { label: tr("Telefon", "Телефон"), key: "customerPhone" },
        { label: tr("Cheklar soni", "Кол-во чеков"), key: "ordersCount" },
        { label: tr("Jami tovarlar (dona)", "Всего товаров (шт.)"), key: "totalUnits" },
        { label: tr("Olgan tovarlari", "Купленные товары"), key: "topProductsSummary" },
        { label: tr("Jami summa (so'm)", "Общая сумма (сум)"), key: "totalSpent" },
        { label: tr("Qarz qoldig'i (so'm)", "Остаток долга (сум)"), key: "debt" },
      ];
      if (kind === "csv") {
        exportToCSV(
          customerSummaries as unknown as Record<string, unknown>[],
          headers,
          `klientlar_umumiy_xarid_${stamp}.csv`,
        );
      } else {
        exportToExcel(
          customerSummaries as unknown as Record<string, unknown>[],
          headers,
          tr("Klientlar olgan tovarlar (Umumiy hisobot)", "Покупки клиентов (Сводный отчёт)"),
          `klientlar_umumiy_xarid_${stamp}.xls`,
        );
      }
      return;
    }

    const exportRows = filteredItems.map((r) => ({
      ...r,
      dateFormatted: formatDate(r.date),
      shortSaleId: `#${r.saleId.slice(-8).toUpperCase()}`,
    }));
    const headers = [
      { label: tr("Sana", "Дата"), key: "dateFormatted" },
      { label: tr("Chek ID", "ID чека"), key: "shortSaleId" },
      { label: tr("Mijoz", "Клиент"), key: "customerName" },
      { label: tr("Telefon", "Телефон"), key: "customerPhone" },
      { label: tr("Tovar nomi", "Наименование товара"), key: "productName" },
      { label: tr("Avto brendi", "Марка авто"), key: "vehicle" },
      { label: tr("Soni", "Кол-во"), key: "qty" },
      { label: tr("Narxi (so'm)", "Цена (сум)"), key: "price" },
      { label: tr("Summa (so'm)", "Сумма (сум)"), key: "lineTotal" },
      { label: tr("To'lov turi", "Способ оплаты"), key: "paymentType" },
      { label: tr("Filial", "Филиал"), key: "branch" },
    ];
    if (kind === "csv") {
      exportToCSV(
        exportRows as unknown as Record<string, unknown>[],
        headers,
        `klientlar_tovarlar_tarixi_${stamp}.csv`,
      );
    } else {
      exportToExcel(
        exportRows as unknown as Record<string, unknown>[],
        headers,
        tr("Klientlar olgan tovarlar tarixi", "История покупок клиентов"),
        `klientlar_tovarlar_tarixi_${stamp}.xls`,
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label={tr("Jami xarid summasi", "Общая сумма покупок")}
          value={formatSom(stats.totalAmount)}
          hint={`${stats.salesCount} ${tr("ta sotuv cheki", "чеков продажи")}`}
          icon={ShoppingBag}
          accent="primary"
        />
        <StatCard
          label={tr("Olingan tovarlar", "Куплено товаров")}
          value={`${stats.totalUnits} ${formatUnit("dona", isRu)}`}
          hint={`${filteredItems.length} ${tr("ta pozitsiya", "позиций")}`}
          icon={Package}
          accent="success"
        />
        <StatCard
          label={tr("Xaridorlar", "Покупатели")}
          value={`${stats.customersCount} ${tr("ta", "чел.")}`}
          hint={tr("Faol mijozlar", "Активные клиенты")}
          icon={Users}
        />
        <StatCard
          label={tr("Cheklar", "Чеки")}
          value={`${stats.salesCount} ${tr("ta", "шт.")}`}
          hint={
            selectedCustomerId === "all"
              ? tr("Barcha mijozlar", "Все клиенты")
              : tr("Tanlangan mijoz", "Выбранный клиент")
          }
          icon={Receipt}
        />
      </div>

      <Card className="p-4 rounded-2xl card-elevated border-border/60 space-y-4">
        {/* Filters & View Mode Switcher */}
        <div className="flex flex-col lg:flex-row gap-2.5 justify-between items-stretch lg:items-center">
          <div className="flex flex-wrap gap-2 items-center flex-1">
            <div className="relative flex-1 min-w-[210px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={tr(
                  "Mijoz, telefon, tovar yoki chek...",
                  "Клиент, телефон, товар или чек...",
                )}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-8 h-9 text-xs sm:text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
              <SelectTrigger className="w-[180px] h-9 text-xs">
                <Users className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
                <SelectValue placeholder={tr("Mijoz", "Клиент")} />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="all">{tr("Barcha mijozlar", "Все клиенты")}</SelectItem>
                <SelectItem value="general">
                  {tr("Umumiy mijoz (kassa)", "Общий клиент (касса)")}
                </SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-[130px] h-9 text-xs">
                <Calendar className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Hammasi", "Все")}</SelectItem>
                <SelectItem value="today">{tr("Bugun", "Сегодня")}</SelectItem>
                <SelectItem value="week">{tr("Oxirgi 7 kun", "Последние 7 дней")}</SelectItem>
                <SelectItem value="month">{tr("Oxirgi 30 kun", "Последние 30 дней")}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="w-[130px] h-9 text-xs">
                <CreditCard className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Barcha to'lovlar", "Все оплаты")}</SelectItem>
                <SelectItem value="Naqd">{tr("Naqd", "Наличные")}</SelectItem>
                <SelectItem value="Karta">{tr("Karta", "Карта")}</SelectItem>
                <SelectItem value="O'tkazma">{tr("O'tkazma", "Перевод")}</SelectItem>
                <SelectItem value="Qarz">{tr("Qarz", "Долг")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-muted/50 p-0.5 rounded-xl border border-border/70">
              <button
                type="button"
                onClick={() => setViewMode("items")}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === "items"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tr("Tovarlar tarixi", "История товаров")}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("summary")}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === "summary"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tr("Mijozlar kesimida", "По клиентам")}
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleExport("csv")}
              className="h-9 text-xs"
            >
              <Download className="h-3.5 w-3.5 mr-1" />
              CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleExport("excel")}
              className="h-9 text-xs"
            >
              <Download className="h-3.5 w-3.5 mr-1" />
              Excel
            </Button>
          </div>
        </div>

        {/* Table Content */}
        {viewMode === "items" ? (
          <>
            <div className="overflow-x-auto rounded-xl border border-border/60">
              <Table>
                <TableHeader className="bg-muted/30">
                  <TableRow>
                    <TableHead className="w-12 text-center">№</TableHead>
                    <TableHead>{tr("Sana", "Дата")}</TableHead>
                    <TableHead>{tr("Mijoz", "Клиент")}</TableHead>
                    <TableHead>{tr("Tovar nomi", "Товар")}</TableHead>
                    <TableHead className="text-right">{tr("Soni", "Кол-во")}</TableHead>
                    <TableHead className="text-right">{tr("Narxi", "Цена")}</TableHead>
                    <TableHead className="text-right">{tr("Summa", "Сумма")}</TableHead>
                    <TableHead className="text-center">{tr("To'lov", "Оплата")}</TableHead>
                    <TableHead className="text-right pr-4">{tr("Chek", "Чек")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itemsPg.paged.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-10 text-muted-foreground">
                        {tr(
                          "Tanlangan filtrlar bo'yicha xaridlar topilmadi.",
                          "По выбранным фильтрам покупки не найдены.",
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    itemsPg.paged.map((row, idx) => (
                      <TableRow key={row.rowKey} className="hover:bg-muted/30 transition-colors">
                        <TableCell className="text-center text-xs text-muted-foreground tabular-nums">
                          {(itemsPg.page - 1) * itemsPg.pageSize + idx + 1}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          <div className="font-medium text-foreground">{formatDate(row.date)}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {new Date(row.date).toLocaleTimeString(locale, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <button
                            type="button"
                            onClick={() => setSelectedCustomerId(row.customerId)}
                            className="font-semibold text-foreground hover:text-primary text-left cursor-pointer"
                          >
                            {row.customerName}
                          </button>
                          {row.customerPhone && (
                            <div className="text-[10px] text-muted-foreground">
                              {row.customerPhone}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-semibold text-foreground">{row.productName}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {[isAutoStore ? row.vehicle : null, row.branch]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {row.qty} {formatUnit("dona", isRu)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                          {formatSom(row.price)}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold tabular-nums">
                          {formatSom(row.lineTotal)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant={
                              row.paymentType === "Qarz"
                                ? "destructive"
                                : row.paymentType === "Karta"
                                  ? "secondary"
                                  : "outline"
                            }
                            className="text-[10px]"
                          >
                            {row.paymentType}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right pr-4">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => openReceipt(row.saleId)}
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            title={tr("Chekni ko'rish", "Посмотреть чек")}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <PaginationBar {...itemsPg} />
          </>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-border/60">
              <Table>
                <TableHeader className="bg-muted/30">
                  <TableRow>
                    <TableHead className="w-12 text-center">№</TableHead>
                    <TableHead>{tr("Mijoz", "Клиент")}</TableHead>
                    <TableHead className="text-right">{tr("Cheklar", "Чеки")}</TableHead>
                    <TableHead className="text-right">
                      {tr("Jami tovar", "Всего товаров")}
                    </TableHead>
                    <TableHead>{tr("Ko'p olgan tovarlari", "Частые товары")}</TableHead>
                    <TableHead className="text-right">{tr("Jami summa", "Итого")}</TableHead>
                    <TableHead className="text-right">{tr("Qarz", "Долг")}</TableHead>
                    <TableHead className="text-right pr-4">{tr("Batafsil", "Подробнее")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summaryPg.paged.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                        {tr("Ma'lumot topilmadi.", "Данные не найдены.")}
                      </TableCell>
                    </TableRow>
                  ) : (
                    summaryPg.paged.map((s, idx) => (
                      <TableRow key={s.customerId} className="hover:bg-muted/30 transition-colors">
                        <TableCell className="text-center text-xs text-muted-foreground tabular-nums">
                          {(summaryPg.page - 1) * summaryPg.pageSize + idx + 1}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-semibold text-foreground">{s.customerName}</div>
                          {s.customerPhone && (
                            <div className="text-[10px] text-muted-foreground">
                              {s.customerPhone}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {s.ordersCount} {tr("ta", "шт.")}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {s.totalUnits} {formatUnit("dona", isRu)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                          {s.topProductsSummary}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold tabular-nums">
                          {formatSom(s.totalSpent)}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {s.debt > 0 ? (
                            <span className="text-destructive font-bold">{formatSom(s.debt)}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right pr-4">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedCustomerId(s.customerId);
                              setViewMode("items");
                            }}
                            className="h-7 px-2 text-xs"
                          >
                            {tr("Tovarlari", "Товары")}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <PaginationBar {...summaryPg} />
          </>
        )}
      </Card>

      <ReceiptModal open={previewOpen} onOpenChange={setPreviewOpen} sale={previewSale} />
    </div>
  );
}
