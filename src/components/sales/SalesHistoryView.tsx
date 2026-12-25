import { useState, useMemo } from "react";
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
import { usePagination, useConfirm } from "@/lib/ui-hooks";
import { formatSom, hasRoutePermission, canAccessCostAndExport } from "@/lib/constants";
import { useStore } from "@/lib/store";
import type { Sale } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";
import { SalesHistoryRecords } from "./SalesHistoryRecords";
import { toast } from "sonner";

export function SalesHistoryView() {
  const navigate = useNavigate();
  const { sales, products, deleteSale, user, activeStoreId, businessType } = useStore();
  const isAutoStore = businessType === "auto";
  const canReturn = hasRoutePermission(user, "/returns", activeStoreId);
  const canSeeProfitAndExport = canAccessCostAndExport(user);
  const { confirmWithReason, confirmNode } = useConfirm();

  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");

  const [previewSale, setPreviewSale] = useState<Sale | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const filtered = useMemo(() => {
    let result = sales;

    if (paymentFilter !== "all") {
      result = result.filter((s) => s.paymentType === paymentFilter);
    }

    if (period !== "all") {
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const daysMap: Record<string, number> = { today: 0, week: 7, month: 30 };
      const days = daysMap[period];
      if (days !== undefined) {
        const from = new Date(now);
        if (period !== "today") from.setDate(from.getDate() - days);
        result = result.filter((sale) => new Date(sale.date) >= from);
      }
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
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
  }, [sales, products, period, paymentFilter, search]);

  const { paged, page, setPage, totalPages, totalItems, pageSize } = usePagination(filtered, 50);

  const total = useMemo(() => filtered.reduce((sum, s) => sum + s.total, 0), [filtered]);
  const profit = useMemo(() => filtered.reduce((sum, s) => sum + s.profit, 0), [filtered]);

  const handleDelete = async (id: string) => {
    const reason = await confirmWithReason({
      title: "Sotuvni bekor qilish",
      description: "Ushbu sotuv bekor qilinsa, tovarlar omborga qaytariladi. Sababini kiriting:",
      confirmText: "Bekor qilish",
      cancelText: "Ortga",
    });
    if (reason) {
      deleteSale(id, reason);
      toast.success("Sotuv bekor qilindi");
    }
  };

  const exportExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const listToExport = filtered.length > 0 ? filtered : sales;

      if (listToExport.length === 0) {
        toast.warning("Eksport qilish uchun hech qanday sotuv mavjud emas");
        return;
      }

      const rows = listToExport.map((sale, index) => {
        const goods = sale.items
          .map((item) => {
            const p = products.find((prod) => prod.id === item.productId);
            const name = p?.name || item.productName || "Tovar";
            const veh = p?.vehicle ? `[${p.vehicle}] ` : "";
            return `${veh}${name} (${item.qty} dona)`;
          })
          .join(", ");

        const totalQty = sale.items.reduce((sum, item) => sum + item.qty, 0);
        const isDebt = sale.paymentType === "Qarz";
        const paidAmount = isDebt ? (sale.paid ?? 0) : sale.total;
        const debtRemaining = isDebt ? Math.max(0, sale.total - paidAmount) : 0;

        return {
          "№": index + 1,
          "Sana va vaqt": new Date(sale.date).toLocaleString("uz-UZ"),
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
      XLSX.utils.book_append_sheet(wb, ws, "Sotuvlar Tarixi");
      XLSX.writeFile(wb, `sotuvlar_${new Date().toISOString().slice(0, 10)}.xlsx`);

      toast.success(
        `Jami ${listToExport.length} ta sotuv Excel formatida muvaffaqiyatli yuklandi!`,
      );
    } catch (err) {
      console.error(err);
      toast.error("Excel faylni yaratishda xatolik yuz berdi");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div
        className={`grid grid-cols-1 ${canSeeProfitAndExport ? "md:grid-cols-3" : "md:grid-cols-2"} gap-4`}
      >
        <StatCard
          label="Jami tushum"
          value={formatSom(total)}
          icon={ShoppingCart}
          accent="primary"
        />
        {canSeeProfitAndExport && (
          <StatCard
            label="Sof foyda"
            value={formatSom(profit)}
            icon={CreditCard}
            accent="success"
          />
        )}
        <StatCard
          label="Tranzaksiyalar soni"
          value={`${filtered.length} ta`}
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
                  ? "Tovar nomi, chek ID yoki mashina modeli bo'yicha qidirish..."
                  : "Tovar nomi yoki chek ID bo'yicha qidirish..."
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
                <SelectValue placeholder="Davr" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha vaqt</SelectItem>
                <SelectItem value="today">Bugun</SelectItem>
                <SelectItem value="week">Oxirgi 7 kun</SelectItem>
                <SelectItem value="month">Shu oy</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="w-36 h-10 text-xs bg-muted/20 rounded-xl border-border/70">
                <CreditCard className="h-3.5 w-3.5 mr-1 text-muted-foreground" />
                <SelectValue placeholder="To'lov turi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha to'lovlar</SelectItem>
                <SelectItem value="Naqd">Naqd</SelectItem>
                <SelectItem value="Karta">Karta</SelectItem>
                <SelectItem value="O'tkazma">O'tkazma</SelectItem>
                <SelectItem value="Aralash">Aralash</SelectItem>
                <SelectItem value="Qarz">Qarz</SelectItem>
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
          page={page}
          pageSize={pageSize}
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
            page={page}
            setPage={setPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
          />
        </div>
      </Card>

      <ReceiptModal open={previewOpen} onOpenChange={setPreviewOpen} sale={previewSale} />

      {confirmNode}
    </div>
  );
}
