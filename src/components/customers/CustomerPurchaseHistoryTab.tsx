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
import { formatDate, formatSom } from "@/lib/constants";
import { exportToCSV, exportToExcel } from "@/lib/export";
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
        { label: "Mijoz", key: "customerName" },
        { label: "Telefon", key: "customerPhone" },
        { label: "Cheklar soni", key: "ordersCount" },
        { label: "Jami tovarlar (dona)", key: "totalUnits" },
        { label: "Olgan tovarlari", key: "topProductsSummary" },
        { label: "Jami summa (so'm)", key: "totalSpent" },
        { label: "Qarz qoldig'i (so'm)", key: "debt" },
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
          "Klientlar olgan tovarlar (Umumiy hisobot)",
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
      { label: "Sana", key: "dateFormatted" },
      { label: "Chek ID", key: "shortSaleId" },
      { label: "Mijoz", key: "customerName" },
      { label: "Telefon", key: "customerPhone" },
      { label: "Tovar nomi", key: "productName" },
      { label: "Avto brendi", key: "vehicle" },
      { label: "Soni", key: "qty" },
      { label: "Narxi (so'm)", key: "price" },
      { label: "Summa (so'm)", key: "lineTotal" },
      { label: "To'lov turi", key: "paymentType" },
      { label: "Filial", key: "branch" },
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
        "Klientlar olgan tovarlar tarixi",
        `klientlar_tovarlar_tarixi_${stamp}.xls`,
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="Jami xarid summasi"
          value={formatSom(stats.totalAmount)}
          hint={`${stats.salesCount} ta sotuv cheki`}
          icon={ShoppingBag}
          accent="primary"
        />
        <StatCard
          label="Olingan tovarlar"
          value={`${stats.totalUnits} dona`}
          hint={`${filteredItems.length} ta pozitsiya`}
          icon={Package}
          accent="success"
        />
        <StatCard
          label="Xaridorlar"
          value={`${stats.customersCount} ta`}
          hint="Faol mijozlar"
          icon={Users}
        />
        <StatCard
          label="Cheklar"
          value={`${stats.salesCount} ta`}
          hint={selectedCustomerId === "all" ? "Barcha mijozlar" : "Tanlangan mijoz"}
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
                placeholder="Mijoz, telefon, tovar yoki chek..."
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
                <SelectValue placeholder="Mijoz" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="all">Barcha mijozlar</SelectItem>
                <SelectItem value="general">Umumiy mijoz (kassa)</SelectItem>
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
                <SelectItem value="all">Hammasi</SelectItem>
                <SelectItem value="today">Bugun</SelectItem>
                <SelectItem value="week">Oxirgi 7 kun</SelectItem>
                <SelectItem value="month">Oxirgi 30 kun</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="w-[130px] h-9 text-xs">
                <CreditCard className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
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
                Tovarlar tarixi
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
                Mijozlar kesimida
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
                    <TableHead>Sana</TableHead>
                    <TableHead>Mijoz</TableHead>
                    <TableHead>Tovar nomi</TableHead>
                    <TableHead className="text-right">Soni</TableHead>
                    <TableHead className="text-right">Narxi</TableHead>
                    <TableHead className="text-right">Summa</TableHead>
                    <TableHead className="text-center">To&apos;lov</TableHead>
                    <TableHead className="text-right pr-4">Chek</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itemsPg.paged.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-10 text-muted-foreground">
                        Tanlangan filtrlar bo&apos;yicha xaridlar topilmadi.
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
                            {new Date(row.date).toLocaleTimeString("uz-UZ", {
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
                          {row.qty} dona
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
                            title="Chekni ko'rish"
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
                    <TableHead>Mijoz</TableHead>
                    <TableHead className="text-right">Cheklar</TableHead>
                    <TableHead className="text-right">Jami tovar</TableHead>
                    <TableHead>Ko&apos;p olgan tovarlari</TableHead>
                    <TableHead className="text-right">Jami summa</TableHead>
                    <TableHead className="text-right">Qarz</TableHead>
                    <TableHead className="text-right pr-4">Batafsil</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summaryPg.paged.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                        Ma&apos;lumot topilmadi.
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
                          {s.ordersCount} ta
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {s.totalUnits} dona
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
                            Tovarlari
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
