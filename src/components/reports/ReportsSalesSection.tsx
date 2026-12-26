import { Percent, Printer, Receipt, Search, ShoppingCart, Wallet } from "lucide-react";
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
import { PaginationBar, StatCard } from "@/components/ui-kit";
import { formatDateTime, formatSom, formatUsd } from "@/lib/constants";
import { paymentLabel } from "@/lib/i18n/helpers";
import { useLocale, type useT } from "@/lib/i18n";
import type { Customer, Sale } from "@/lib/types";

interface ReportsSalesSectionProps {
  filteredSalesForTable: Sale[];
  paginatedSales: Sale[];
  summaryTxCount: number;
  salesSearch: string;
  setSalesSearch: (v: string) => void;
  salesPaymentFilter: string;
  setSalesPaymentFilter: (v: string) => void;
  page: number;
  setPage: (p: number) => void;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  customers: Customer[];
  empMap: Map<string, string>;
  defaultBranch: string;
  activeRate: number;
  onSelectReceiptSale: (sale: Sale) => void;
  t: ReturnType<typeof useT>;
}

export function ReportsSalesSection({
  filteredSalesForTable,
  paginatedSales,
  summaryTxCount,
  salesSearch,
  setSalesSearch,
  salesPaymentFilter,
  setSalesPaymentFilter,
  page,
  setPage,
  totalPages,
  totalItems,
  pageSize,
  customers,
  empMap,
  defaultBranch,
  activeRate,
  onSelectReceiptSale,
  t,
}: ReportsSalesSectionProps) {
  const { tr } = useLocale();
  const totalSalesSum = filteredSalesForTable.reduce((s, x) => s + x.total, 0);
  const totalDiscountSum = filteredSalesForTable.reduce((s, x) => s + (x.discount || 0), 0);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          label={tr("Cheklar soni", "Кол-во чеков")}
          value={`${filteredSalesForTable.length} ${tr("ta", "шт.")}`}
          subValue={`${tr("Jami davrda:", "Всего за период:")} ${summaryTxCount} ${tr("ta", "шт.")}`}
          icon={ShoppingCart}
          accent="primary"
        />
        <StatCard
          label={tr("Jami sotuv", "Общие продажи")}
          value={formatSom(totalSalesSum)}
          icon={Wallet}
          accent="success"
        />
        <StatCard
          label={tr("Chegirmalar", "Скидки")}
          value={formatSom(totalDiscountSum)}
          icon={Percent}
          accent="warning"
        />
        <StatCard
          label={tr("O'rtacha chek", "Средний чек")}
          value={formatSom(
            filteredSalesForTable.length > 0 ? totalSalesSum / filteredSalesForTable.length : 0,
          )}
          icon={Receipt}
          accent="info"
        />
      </div>

      <Card className="rounded-2xl card-elevated border-border/60 overflow-hidden">
        <CardHeader className="pb-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-primary" />
            {tr("Sotuvlar ro'yxati", "Список продаж")} ({filteredSalesForTable.length}{" "}
            {tr("ta", "шт.")})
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
                placeholder={tr("Mijoz, tovar, kassir...", "Клиент, товар, кассир...")}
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
                <SelectItem value="all">{tr("Barcha to'lovlar", "Все оплаты")}</SelectItem>
                <SelectItem value="Naqd">{tr("Naqd", "Наличные")}</SelectItem>
                <SelectItem value="Karta">{tr("Karta", "Карта")}</SelectItem>
                <SelectItem value="O'tkazma">{tr("O'tkazma", "Перевод")}</SelectItem>
                <SelectItem value="Aralash">{tr("Aralash", "Смешанная")}</SelectItem>
                <SelectItem value="Qarz">{tr("Qarz", "Долг")}</SelectItem>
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
                  <th className="p-3">{tr("Sana va vaqt", "Дата и время")}</th>
                  <th className="p-3">{tr("Mijoz / Filial", "Клиент / Филиал")}</th>
                  <th className="p-3 text-center">{tr("To'lov", "Оплата")}</th>
                  <th className="p-3 text-right">{tr("Chegirma", "Скидка")}</th>
                  <th className="p-3 text-right">{tr("Umumiy summa", "Итого")}</th>
                  <th className="p-3 text-right w-20">{tr("Chek", "Чек")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {paginatedSales.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-muted-foreground">
                      {tr("Bu davr uchun sotuvlar yo'q", "За этот период продаж нет")}
                    </td>
                  </tr>
                ) : (
                  paginatedSales.map((sale, idx) => {
                    const rowNumber = (page - 1) * pageSize + idx + 1;
                    const customer = customers.find((c) => c.id === sale.customerId);
                    const sellerName =
                      (sale.sellerId && empMap.get(sale.sellerId)) || tr("Kassir", "Кассир");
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
                          {sale.paymentType === "Aralash" && (
                            <div className="text-[10px] text-muted-foreground mt-0.5 tabular-nums">
                              {tr("Naqd:", "Нал:")} {formatSom(sale.cashPaid ?? 0)} ·{" "}
                              {tr("Karta:", "Карта:")}{" "}
                              {formatSom(
                                sale.cardPaid ?? Math.max(0, sale.total - (sale.cashPaid ?? 0)),
                              )}
                            </div>
                          )}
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
                            title={tr("Chekni ko'rish va chop etish", "Просмотр и печать чека")}
                            onClick={() => onSelectReceiptSale(sale)}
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
  );
}
