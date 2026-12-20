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
import { formatDate, formatSom } from "@/lib/constants";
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
              Supabase bazasida <code>saas_payments</code> jadvali topilmadi.{" "}
              <code>backend/migrations/05_saas_billing.sql</code> faylini Supabase SQL Editor da
              ishga tushiring.
            </span>
          </div>
        )}

        <div className="p-4 border-b flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-muted-foreground">Shu oylik tushum: </span>
              <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                {formatSom(paymentsSummary.thisMonthAmount)}
              </strong>
            </div>
            <div>
              <span className="text-muted-foreground">Jami tushum: </span>
              <strong className="text-sm">{formatSom(paymentsSummary.totalAmount)}</strong>
            </div>
            {Number(paymentsSummary.pendingAmount || 0) > 0 && (
              <div>
                <span className="text-muted-foreground">Kutilayotgan: </span>
                <strong className="text-sky-600 dark:text-sky-400 text-sm">
                  {formatSom(paymentsSummary.pendingAmount || 0)}
                </strong>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={paymentStoreFilter} onValueChange={onPaymentStoreFilterChange}>
              <SelectTrigger className="w-full sm:w-52 h-9 text-xs">
                <SelectValue placeholder="Do'kon bo'yicha" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha do&apos;konlar</SelectItem>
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
              To&apos;lov qo&apos;shish
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sana</TableHead>
                <TableHead>Hisob oyi</TableHead>
                <TableHead>Do&apos;kon</TableHead>
                <TableHead>Tarif & Muddat</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Usul</TableHead>
                <TableHead>Summa</TableHead>
                <TableHead>Izoh</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayments.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    Hozircha obuna to&apos;lovlari qayd etilmagan
                  </TableCell>
                </TableRow>
              ) : (
                filteredPayments.map((p) => {
                  const statusMeta = getPaymentStatusBadgeMeta(p.status);
                  const monthTag = p.billingMonth || String(p.paidAt || "").slice(0, 7);
                  return (
                    <TableRow key={p.id} className="hover:bg-muted/30">
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDate(p.paidAt)}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        <Badge variant="outline" className="text-[10px]">
                          {formatMonthShortUz(monthTag)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-medium">{p.storeName || "—"}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="secondary" className="mr-1.5">
                          {p.plan}
                        </Badge>
                        <span className="text-muted-foreground">
                          {p.months > 0 ? `+${p.months} oy` : "Bir martalik"}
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
                            <SelectItem value="To'langan">To&apos;langan</SelectItem>
                            <SelectItem value="Qisman">Qisman</SelectItem>
                            <SelectItem value="Kutilmoqda">Kutilmoqda</SelectItem>
                            <SelectItem value="Bekor qilingan">Bekor qilingan</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-[10px]">
                          {p.paymentMethod}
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
                          title="To'lovni o'chirish"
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
