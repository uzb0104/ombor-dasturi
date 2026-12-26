import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Search,
  ShoppingCart,
  CreditCard,
  Receipt,
  FileSpreadsheet,
  Calendar,
  X,
} from "lucide-react";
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
import { StatCard, PaginationBar } from "@/components/ui-kit";
import { useConfirm } from "@/lib/ui-hooks";
import {
  formatSom,
  hasRoutePermission,
  canAccessCostAndExport,
  formatUnit,
  getProductUnit,
} from "@/lib/constants";
import { getDateLocale, useLocale } from "@/lib/i18n";
import { salesApi, type SalesPageResponse } from "@/lib/api/sales";
import { useStore } from "@/lib/store";
import type { Sale } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";
import { SalesHistoryRecords } from "./SalesHistoryRecords";
import { toast } from "sonner";

const PAGE_SIZE = 50;

function getPeriodFromIso(period: string): string | undefined {
  if (period === "all") return undefined;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (period === "week") start.setDate(start.getDate() - 7);
  else if (period === "month") start.setDate(start.getDate() - 30);
  else if (period !== "today") return undefined;
  return start.toISOString();
}

export function SalesHistoryView() {
  const { isRu, tr } = useLocale();
  const navigate = useNavigate();
  const { sales, products, deleteSale, user, activeStoreId, activeBranch, businessType } =
    useStore();
  const isAutoStore = businessType === "auto";
  const canReturn = hasRoutePermission(user, "/returns", activeStoreId);
  const canSeeProfitAndExport = canAccessCostAndExport(user);
  const { confirmWithReason, confirmNode } = useConfirm();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [serverPage, setServerPage] = useState<{
    key: string;
    data: SalesPageResponse;
  } | null>(null);

  const [previewSale, setPreviewSale] = useState<Sale | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, period, paymentFilter, activeBranch, activeStoreId]);

  const queryKey = `${activeStoreId}|${activeBranch}|${page}|${period}|${paymentFilter}|${debouncedSearch}|${sales.length}`;

  useEffect(() => {
    let active = true;
    const fromIso = getPeriodFromIso(period);
    salesApi
      .getPage({
        page,
        limit: PAGE_SIZE,
        period,
        from: fromIso,
        paymentType: paymentFilter,
        search: debouncedSearch || undefined,
      })
      .then((data) => {
        if (active && data && Array.isArray(data.items)) {
          setServerPage({ key: queryKey, data });
        }
      })
      .catch(() => {
        // Offline/local fallback uses filtered store sales below
      });
    return () => {
      active = false;
    };
  }, [page, period, paymentFilter, debouncedSearch, queryKey]);

  const localFiltered = useMemo(() => {
    let result = sales;

    if (paymentFilter !== "all") {
      result = result.filter((s) => s.paymentType === paymentFilter);
    }

    if (period !== "all") {
      const fromIso = getPeriodFromIso(period);
      if (fromIso) {
        const from = new Date(fromIso);
        result = result.filter((sale) => new Date(sale.date) >= from);
      }
    }

    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      result = result.filter((sale) => {
        const matchId = sale.id.toLowerCase().includes(q);
        const matchVehicle = sale.vehicle ? sale.vehicle.toLowerCase().includes(q) : false;

        const matchItems = sale.items.some((item) => {
          const p = products.find((prod) => prod.id === item.productId);
          const name = p?.name || item.productName || "";
          const pVeh = p?.vehicle ? String(p.vehicle).toLowerCase() : "";
          return name.toLowerCase().includes(q) || pVeh.includes(q);
        });

        return matchId || matchVehicle || matchItems;
      });
    }

    return result;
  }, [sales, products, period, paymentFilter, debouncedSearch]);

  const activeServerData = serverPage?.key === queryKey ? serverPage.data : null;
  const totalItems = activeServerData ? activeServerData.total : localFiltered.length;
  const totalPages = activeServerData
    ? Math.max(1, activeServerData.pages || 1)
    : Math.max(1, Math.ceil(localFiltered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    if (activeServerData) return activeServerData.items;
    return localFiltered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  }, [activeServerData, localFiltered, safePage]);

  const total = useMemo(() => {
    if (activeServerData) return activeServerData.summary.totalAmount;
    return localFiltered.reduce((sum, s) => sum + s.total, 0);
  }, [activeServerData, localFiltered]);

  const profit = useMemo(() => {
    if (activeServerData) return activeServerData.summary.totalProfit;
    return localFiltered.reduce((sum, s) => sum + s.profit, 0);
  }, [activeServerData, localFiltered]);

  const handleDelete = async (id: string) => {
    const reason = await confirmWithReason({
      title: tr("Sotuvni bekor qilish", "Отмена продажи"),
      description: tr(
        "Ushbu sotuv bekor qilinsa, tovarlar omborga qaytariladi. Sababini kiriting:",
        "При отмене продажи товары вернутся на склад. Укажите причину:",
      ),
      confirmText: tr("Bekor qilish", "Отменить"),
      cancelText: tr("Ortga", "Назад"),
    });
    if (reason) {
      deleteSale(id, reason);
      toast.success(tr("Sotuv bekor qilindi", "Продажа отменена"));
    }
  };

  const fetchFilteredSalesForExport = async (): Promise<Sale[]> => {
    const fromIso = getPeriodFromIso(period);
    try {
      const first = await salesApi.getPage({
        page: 1,
        limit: 200,
        period,
        from: fromIso,
        paymentType: paymentFilter,
        search: debouncedSearch || undefined,
      });
      const collected = [...first.items];
      const pagesCount = Math.min(first.pages || 1, 50);
      for (let p = 2; p <= pagesCount; p += 1) {
        const next = await salesApi.getPage({
          page: p,
          limit: 200,
          period,
          from: fromIso,
          paymentType: paymentFilter,
          search: debouncedSearch || undefined,
        });
        collected.push(...next.items);
      }
      return collected;
    } catch {
      return localFiltered.length > 0 ? localFiltered : sales;
    }
  };

  const exportExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const listToExport = await fetchFilteredSalesForExport();

      if (listToExport.length === 0) {
        toast.warning(
          tr("Eksport qilish uchun hech qanday sotuv mavjud emas", "Нет продаж для экспорта"),
        );
        return;
      }

      const rows = listToExport.map((sale, index) => {
        const goods = sale.items
          .map((item) => {
            const p = products.find((prod) => prod.id === item.productId);
            const name = p?.name || item.productName || tr("Tovar", "Товар");
            const veh = p?.vehicle ? `[${p.vehicle}] ` : "";
            return `${veh}${name} (${item.qty} ${formatUnit(getProductUnit(p), isRu)})`;
          })
          .join(", ");

        const totalQty = sale.items.reduce((sum, item) => sum + item.qty, 0);
        const isDebt = sale.paymentType === "Qarz";
        const paidAmount = isDebt ? (sale.paid ?? 0) : sale.total;
        const debtRemaining = isDebt ? Math.max(0, sale.total - paidAmount) : 0;

        if (isRu) {
          return {
            "№": index + 1,
            "Дата и время": new Date(sale.date).toLocaleString(getDateLocale()),
            "ID чека": sale.id,
            "Купленные товары": goods,
            "Общее кол-во": totalQty,
            "Итого (сум)": sale.total,
            "Оплачено (сум)": paidAmount,
            "Остаток долга (сум)": debtRemaining,
            "Прибыль (сум)": sale.profit,
            "Способ оплаты": sale.paymentType,
          };
        }

        return {
          "№": index + 1,
          "Sana va vaqt": new Date(sale.date).toLocaleString(getDateLocale()),
          "Chek ID": sale.id,
          "Xarid qilingan tovarlar": goods,
          "Umumiy soni (dona)": totalQty,
          "Jami summa (so'm)": sale.total,
          "To'langan summa (so'm)": paidAmount,
          "Qarz qoldig'i (so'm)": debtRemaining,
          "Foyda (so'm)": sale.profit,
          "To'lov usuli": sale.paymentType,
        };
      });

      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [
        { wch: 6 },
        { wch: 20 },
        { wch: 22 },
        { wch: 45 },
        { wch: 18 },
        { wch: 20 },
        { wch: 20 },
        { wch: 18 },
        { wch: 18 },
        { wch: 15 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, tr("Sotuvlar Tarixi", "История продаж"));
      XLSX.writeFile(
        wb,
        `${isRu ? "prodazhi" : "sotuvlar"}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );

      toast.success(
        isRu
          ? `Успешно выгружено продаж в Excel: ${listToExport.length}`
          : `Jami ${listToExport.length} ta sotuv Excel formatida muvaffaqiyatli yuklandi!`,
      );
    } catch (err) {
      console.error(err);
      toast.error(
        tr("Excel faylni yaratishda xatolik yuz berdi", "Ошибка при создании файла Excel"),
      );
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div
        className={`grid grid-cols-1 ${canSeeProfitAndExport ? "md:grid-cols-3" : "md:grid-cols-2"} gap-4`}
      >
        <StatCard
          label={tr("Jami tushum", "Общая выручка")}
          value={formatSom(total)}
          icon={ShoppingCart}
          accent="primary"
        />
        {canSeeProfitAndExport && (
          <StatCard
            label={tr("Sof foyda", "Чистая прибыль")}
            value={formatSom(profit)}
            icon={CreditCard}
            accent="success"
          />
        )}
        <StatCard
          label={tr("Tranzaksiyalar soni", "Кол-во транзакций")}
          value={`${totalItems} ${tr("ta", "шт.")}`}
          icon={Receipt}
          accent="info"
        />
      </div>

      <Card className="p-5 rounded-2xl border-border/70 shadow-sm bg-card space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={
                isAutoStore
                  ? tr(
                      "Tovar nomi, chek ID yoki mashina modeli bo'yicha qidirish...",
                      "Поиск по названию, ID чека или марке авто...",
                    )
                  : tr(
                      "Tovar nomi yoki chek ID bo'yicha qidirish...",
                      "Поиск по названию товара или ID чека...",
                    )
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-8 h-10 text-xs bg-muted/20 rounded-xl border-border/70 focus-visible:ring-primary"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-36 h-10 text-xs bg-muted/20 rounded-xl border-border/70">
                <Calendar className="h-3.5 w-3.5 mr-1 text-muted-foreground" />
                <SelectValue placeholder={tr("Davr", "Период")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Barcha vaqt", "За всё время")}</SelectItem>
                <SelectItem value="today">{tr("Bugun", "Сегодня")}</SelectItem>
                <SelectItem value="week">{tr("Oxirgi 7 kun", "Последние 7 дней")}</SelectItem>
                <SelectItem value="month">{tr("Shu oy", "Этот месяц")}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="w-36 h-10 text-xs bg-muted/20 rounded-xl border-border/70">
                <CreditCard className="h-3.5 w-3.5 mr-1 text-muted-foreground" />
                <SelectValue placeholder={tr("To'lov turi", "Способ оплаты")} />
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

            {canSeeProfitAndExport && (
              <Button
                variant="outline"
                size="sm"
                onClick={exportExcel}
                className="h-10 rounded-xl text-xs font-semibold border-emerald-600/30 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 transition-colors shadow-xs"
              >
                <FileSpreadsheet className="h-4 w-4 mr-1.5 text-emerald-600 dark:text-emerald-400" />
                Excel (.xlsx)
              </Button>
            )}
          </div>
        </div>

        <SalesHistoryRecords
          sales={paged}
          products={products}
          page={safePage}
          pageSize={PAGE_SIZE}
          isAutoStore={isAutoStore}
          canReturn={canReturn}
          onPreview={(sale) => {
            setPreviewSale(sale);
            setPreviewOpen(true);
          }}
          onReturn={(saleId) => void navigate({ to: "/returns", search: { saleId } })}
          onDelete={handleDelete}
        />

        <div className="pt-2">
          <PaginationBar
            page={safePage}
            setPage={setPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={PAGE_SIZE}
          />
        </div>
      </Card>

      <ReceiptModal open={previewOpen} onOpenChange={setPreviewOpen} sale={previewSale} />

      {confirmNode}
    </div>
  );
}
