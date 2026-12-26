import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSom, formatUsd, formatDate, formatDateTime } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { paymentLabel } from "@/lib/i18n/helpers";
import type { ReportPeriod } from "@/lib/report-analytics";
import type { Expense, Sale, Customer } from "@/lib/types";
import { FileText, Printer } from "lucide-react";

type Translate = (key: string, params?: Record<string, string | number>) => string;

export type ProductBreakdownItem = {
  productId: string;
  name: string;
  vehicle: string;
  totalQty: number;
  totalRevenue: number;
  totalProfit: number;
  totalBuyValue?: number;
  marginPct?: number;
};

type ReportsPrintDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  period: ReportPeriod;
  customRangeLabel?: string;
  branchLabel?: string;
  totalSales: number;
  totalDiscount: number;
  totalProfit: number;
  totalExpense?: number;
  totalReturnsRefund?: number;
  canShowProfit?: boolean;
  productBreakdown: ProductBreakdownItem[];
  filteredSales: Sale[];
  filteredExpenses: Expense[];
  customers: Customer[];
  usdRate?: number;
  t: Translate;
};

export function ReportsPrintDialog({
  open,
  onOpenChange,
  period,
  customRangeLabel,
  branchLabel,
  totalSales,
  totalDiscount,
  totalProfit,
  totalExpense = 0,
  totalReturnsRefund = 0,
  canShowProfit = true,
  productBreakdown,
  filteredSales,
  customers,
  usdRate = 12835,
  t,
}: ReportsPrintDialogProps) {
  const { tr } = useLocale();
  const activeRate = usdRate > 0 ? usdRate : 12835;
  const periodLabel =
    period === "today"
      ? tr("KUNLIK", "ДНЕВНОЙ")
      : period === "week"
        ? tr("HAFTALIK", "НЕДЕЛЬНЫЙ")
        : period === "month"
          ? tr("OYLIK", "МЕСЯЧНЫЙ")
          : period === "year"
            ? tr("YILLIK", "ГОДОВОЙ")
            : period === "custom"
              ? customRangeLabel || tr("ORALIQ", "ПЕРИОД")
              : tr("UMUMIY", "ОБЩИЙ");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-6 bg-card border rounded-2xl shadow-elevated overflow-y-auto max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> {t("reports.printDialog")}
          </DialogTitle>
        </DialogHeader>
        <div
          id="print-area"
          className="p-6 bg-white text-black font-sans text-sm space-y-6 rounded-xl border shadow-sm"
        >
          <div className="flex justify-between items-start border-b pb-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">AvtoStock</h1>
              <p className="text-xs text-gray-500 mt-1">{t("reports.systemDesc")}</p>
            </div>
            <div className="text-right">
              <h2 className="text-sm font-bold text-gray-700">
                {periodLabel} {tr("HISOBOT", "ОТЧЁТ")}
              </h2>
              {branchLabel && (
                <p className="text-xs text-gray-600">
                  {tr("Filial:", "Филиал:")} {branchLabel}
                </p>
              )}
              <p className="text-xs text-gray-500 mt-1">
                {tr("Sana:", "Дата:")} {formatDate(new Date())} | {tr("Kurs:", "Курс:")} 1$ ={" "}
                {formatSom(activeRate)}
              </p>
            </div>
          </div>
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              {tr("Moliyaviy Ko'rsatkichlar", "Финансовые показатели")}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Metric
                label={tr("Jami sotuv", "Общие продажи")}
                value={formatSom(totalSales)}
                subValue={formatUsd(totalSales / activeRate)}
              />
              <Metric
                label={tr("Jami chegirma", "Скидки")}
                value={`−${formatSom(totalDiscount)}`}
                subValue={
                  totalDiscount > 0 ? `−${formatUsd(totalDiscount / activeRate)}` : undefined
                }
                valueClass="text-red-600"
              />
              <Metric
                label={tr("Xarajat / Qaytarish", "Расход / Возвраты")}
                value={formatSom(totalExpense + totalReturnsRefund)}
                subValue={formatUsd((totalExpense + totalReturnsRefund) / activeRate)}
              />
              {canShowProfit && (
                <Metric
                  label={tr("Sof foyda", "Чистая прибыль")}
                  value={`+${formatSom(totalProfit)}`}
                  subValue={`+${formatUsd(totalProfit / activeRate)}`}
                  valueClass="text-green-700"
                />
              )}
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              {tr("Sotilgan tovarlar tafsiloti", "Детализация проданных товаров")}
            </h3>
            <table className="w-full text-left text-xs border">
              <thead>
                <tr className="bg-gray-100 border-b font-bold">
                  <th className="p-2 w-10 text-center">№</th>
                  <th className="p-2">{tr("Tovar", "Товар")}</th>
                  <th className="p-2">{tr("Brend", "Бренд")}</th>
                  <th className="p-2 text-center">{tr("Soni", "Кол-во")}</th>
                  <th className="p-2 text-right">{tr("Sotuv summasi", "Сумма")}</th>
                  {canShowProfit && <th className="p-2 text-right">{tr("Foyda", "Прибыль")}</th>}
                </tr>
              </thead>
              <tbody>
                {productBreakdown.map((product, idx) => (
                  <tr key={product.productId} className="border-b last:border-0">
                    <td className="p-2 text-center text-gray-500 font-mono">{idx + 1}</td>
                    <td className="p-2 font-medium">{product.name}</td>
                    <td className="p-2 text-gray-600">{product.vehicle || "—"}</td>
                    <td className="p-2 text-center tabular-nums">{product.totalQty}</td>
                    <td className="p-2 text-right tabular-nums">
                      <div>{formatSom(product.totalRevenue)}</div>
                      <div className="text-[10px] text-gray-500">
                        {formatUsd(product.totalRevenue / activeRate)}
                      </div>
                    </td>
                    {canShowProfit && (
                      <td className="p-2 text-right text-green-700 font-semibold tabular-nums">
                        <div>+{formatSom(product.totalProfit)}</div>
                        <div className="text-[10px] text-gray-500">
                          +{formatUsd(product.totalProfit / activeRate)}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              {tr("Sotuvlar tafsiloti", "Детализация продаж")}
            </h3>
            <table className="w-full text-left text-xs border">
              <thead>
                <tr className="bg-gray-100 border-b font-bold">
                  <th className="p-2 w-10 text-center">№</th>
                  <th className="p-2">{tr("Sana", "Дата")}</th>
                  <th className="p-2">{tr("Mijoz", "Клиент")}</th>
                  <th className="p-2 text-right">{tr("Chegirma", "Скидка")}</th>
                  <th className="p-2 text-right">{tr("Jami", "Итого")}</th>
                  {canShowProfit && <th className="p-2 text-right">{tr("Foyda", "Прибыль")}</th>}
                  <th className="p-2 text-center">{tr("To'lov", "Оплата")}</th>
                </tr>
              </thead>
              <tbody>
                {[...filteredSales]
                  .sort((a, b) => +new Date(b.date) - +new Date(a.date))
                  .slice(0, 50)
                  .map((sale, idx) => {
                    const customer = customers.find((item) => item.id === sale.customerId);
                    return (
                      <tr key={sale.id} className="border-b last:border-0">
                        <td className="p-2 text-center text-gray-500 font-mono">{idx + 1}</td>
                        <td className="p-2 tabular-nums">{formatDateTime(sale.date)}</td>
                        <td className="p-2 font-medium">
                          {customer?.name || t("common.generalCustomer")}
                        </td>
                        <td className="p-2 text-right text-red-600 tabular-nums">
                          {sale.discount > 0 ? `−${formatSom(sale.discount)}` : "—"}
                        </td>
                        <td className="p-2 text-right font-semibold tabular-nums">
                          <div>{formatSom(sale.total)}</div>
                          <div className="text-[10px] text-gray-500">
                            {formatUsd(sale.total / activeRate)}
                          </div>
                        </td>
                        {canShowProfit && (
                          <td className="p-2 text-right text-green-700 font-semibold tabular-nums">
                            <div>+{formatSom(sale.profit)}</div>
                            <div className="text-[10px] text-gray-500">
                              +{formatUsd(sale.profit / activeRate)}
                            </div>
                          </td>
                        )}
                        <td className="p-2 text-center">{paymentLabel(t, sale.paymentType)}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <div className="border-t pt-4 text-center text-[10px] text-gray-400">
            {t("common.autoGenerated")}
          </div>
        </div>
        <DialogFooter className="flex gap-2 justify-end mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> {t("reports.printTitle")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Metric({
  label,
  value,
  subValue,
  valueClass = "text-gray-900",
}: {
  label: string;
  value: string;
  subValue?: string;
  valueClass?: string;
}) {
  return (
    <div className="border p-3 rounded-lg bg-gray-50">
      <span className="text-[10px] text-gray-500 block uppercase font-medium">{label}</span>
      <span className={`text-base font-bold tabular-nums ${valueClass}`}>{value}</span>
      {subValue && (
        <span className="text-xs text-gray-500 block font-medium mt-0.5">{subValue}</span>
      )}
    </div>
  );
}
