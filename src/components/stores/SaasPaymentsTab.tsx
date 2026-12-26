import { AlertTriangle, FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { formatDate, formatSom, getSaasPlanLabel } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { SaasPayment, SaasPaymentStatus, SaasPlanConfig, StoreTenant } from "@/lib/types";
import { formatMonthShortUz, getPaymentStatusBadgeMeta } from "./payment-schedule";
import { SaasPaymentScheduleCard } from "./SaasPaymentScheduleCard";
import { SaasExpiryReminderCard } from "./SaasExpiryReminderCard";

interface SaasPaymentsTabProps {
  stores: StoreTenant[];
  allPayments: SaasPayment[];
  filteredPayments: SaasPayment[];
  plansMap: Record<string, SaasPlanConfig>;
  paymentsSummary: {
    totalAmount: number;
    thisMonthAmount: number;
    pendingAmount?: number;
    count: number;
    paidCount?: number;
    pendingCount?: number;
  };
  paymentsTableMissing: boolean;
  paymentStoreFilter: string;
  onPaymentStoreFilterChange: (value: string) => void;
  onExportExcel: () => void;
  onOpenPaymentModal: (
    store?: StoreTenant,
    preset?: { billingMonth?: string; amount?: number; status?: SaasPaymentStatus },
  ) => void;
  onOpenGrace: (store: StoreTenant) => void;
  onUpdatePaymentStatus: (p: SaasPayment, status: SaasPaymentStatus) => void;
  onDeletePayment: (p: SaasPayment) => void;
}

export function SaasPaymentsTab({
  stores,
  allPayments,
  filteredPayments,
  plansMap,
  paymentsSummary,
  paymentsTableMissing,
  paymentStoreFilter,
  onPaymentStoreFilterChange,
  onExportExcel,
  onOpenPaymentModal,
  onOpenGrace,
  onUpdatePaymentStatus,
  onDeletePayment,
}: SaasPaymentsTabProps) {
  const { isRu, tr } = useLocale();
  const methodLabel = (m?: string) => {
    if (!isRu) return m || "—";
    if (m === "Naqd") return "Наличные";
    if (m === "Karta") return "Карта";
    if (m === "O'tkazma" || m === "Bank o'tkazma") return "Перевод";
    return m || "—";
  };
  return (
    <div className="space-y-4">
      <SaasPaymentScheduleCard
        stores={stores}
        allPayments={allPayments}
        plansMap={plansMap}
        storeFilter={paymentStoreFilter}
        onOpenPaymentModal={onOpenPaymentModal}
        onOpenGrace={onOpenGrace}
      />

      <Card className="rounded-2xl border-border/60">
        {paymentsTableMissing && (
          <div className="m-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
            <span>
              {tr("Supabase bazasida", "В базе Supabase таблица")} <code>saas_payments</code>{" "}
              {tr("jadvali topilmadi.", "не найдена.")}{" "}
              <code>backend/migrations/05_saas_billing.sql</code>{" "}
              {tr(
                "faylini Supabase SQL Editor da ishga tushiring.",
                "выполните в Supabase SQL Editor.",
              )}
            </span>
          </div>
        )}

        <div className="p-4 border-b flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-muted-foreground">
                {tr("Shu oylik tushum:", "Поступления за месяц:")}{" "}
              </span>
              <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                {formatSom(paymentsSummary.thisMonthAmount)}
              </strong>
            </div>
            <div>
              <span className="text-muted-foreground">{tr("Jami tushum:", "Всего:")} </span>
              <strong className="text-sm">{formatSom(paymentsSummary.totalAmount)}</strong>
            </div>
            {Number(paymentsSummary.pendingAmount || 0) > 0 && (
              <div>
                <span className="text-muted-foreground">{tr("Kutilayotgan:", "Ожидается:")} </span>
                <strong className="text-sky-600 dark:text-sky-400 text-sm">
                  {formatSom(paymentsSummary.pendingAmount || 0)}
                </strong>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={paymentStoreFilter} onValueChange={onPaymentStoreFilterChange}>
              <SelectTrigger className="w-full sm:w-52 h-9 text-xs">
                <SelectValue placeholder={tr("Do'kon bo'yicha", "По магазину")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Barcha do'konlar", "Все магазины")}</SelectItem>
                {stores.map((st) => (
                  <SelectItem key={st.id} value={st.id}>
                    {st.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              onClick={onExportExcel}
              disabled={filteredPayments.length === 0}
              className="gap-1.5 shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Excel
            </Button>
            <Button
              size="sm"
              onClick={() => onOpenPaymentModal()}
              disabled={stores.length === 0}
              className="gap-1.5 shrink-0"
            >
              <Plus className="h-4 w-4" />
              {tr("To'lov qo'shish", "Добавить оплату")}
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Sana", "Дата")}</TableHead>
                <TableHead>{tr("Hisob oyi", "Расчётный месяц")}</TableHead>
                <TableHead>{tr("Do'kon", "Магазин")}</TableHead>
                <TableHead>{tr("Tarif & Muddat", "Тариф и срок")}</TableHead>
                <TableHead>{tr("Status", "Статус")}</TableHead>
                <TableHead>{tr("Usul", "Способ")}</TableHead>
                <TableHead>{tr("Summa", "Сумма")}</TableHead>
                <TableHead>{tr("Izoh", "Примечание")}</TableHead>
                <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayments.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    {tr(
                      "Hozircha obuna to'lovlari qayd etilmagan",
                      "Оплаты подписок пока не зарегистрированы",
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filteredPayments.map((p) => {
                  const statusMeta = getPaymentStatusBadgeMeta(p.status, isRu);
                  const monthTag = p.billingMonth || String(p.paidAt || "").slice(0, 7);
                  return (
                    <TableRow key={p.id} className="hover:bg-muted/30">
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDate(p.paidAt)}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        <Badge variant="outline" className="text-[10px]">
                          {formatMonthShortUz(monthTag, isRu)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-medium">{p.storeName || "—"}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="secondary" className="mr-1.5">
                          {getSaasPlanLabel(p.plan, p.plan, isRu)}
                        </Badge>
                        <span className="text-muted-foreground">
                          {p.months > 0
                            ? `+${p.months} ${tr("oy", "мес.")}`
                            : tr("Bir martalik", "Разовый")}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        <Select
                          value={p.status || "To'langan"}
                          onValueChange={(v) => onUpdatePaymentStatus(p, v as SaasPaymentStatus)}
                        >
                          <SelectTrigger
                            className={`h-7 w-[132px] text-[11px] font-medium border ${statusMeta.className}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="To'langan">{tr("To'langan", "Оплачено")}</SelectItem>
                            <SelectItem value="Qisman">{tr("Qisman", "Частично")}</SelectItem>
                            <SelectItem value="Kutilmoqda">
                              {tr("Kutilmoqda", "Ожидается")}
                            </SelectItem>
                            <SelectItem value="Bekor qilingan">
                              {tr("Bekor qilingan", "Отменено")}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-[10px]">
                          {methodLabel(p.paymentMethod)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatSom(p.amount)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[180px] truncate">
                        {p.note || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => onDeletePayment(p)}
                          title={tr("To'lovni o'chirish", "Удалить оплату")}
                        >
                          <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <SaasExpiryReminderCard />
    </div>
  );
}
