import { AlertTriangle, BarChart3, FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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
import type { SaasPayment, StoreTenant } from "@/lib/types";

interface SaasPaymentsTabProps {
  stores: StoreTenant[];
  filteredPayments: SaasPayment[];
  paymentsSummary: { totalAmount: number; thisMonthAmount: number; count: number };
  paymentsChartData: { ym: string; label: string; summa: number }[];
  paymentsTableMissing: boolean;
  paymentStoreFilter: string;
  onPaymentStoreFilterChange: (value: string) => void;
  onExportExcel: () => void;
  onOpenPaymentModal: () => void;
  onDeletePayment: (p: SaasPayment) => void;
}

export function SaasPaymentsTab({
  stores,
  filteredPayments,
  paymentsSummary,
  paymentsChartData,
  paymentsTableMissing,
  paymentStoreFilter,
  onPaymentStoreFilterChange,
  onExportExcel,
  onOpenPaymentModal,
  onDeletePayment,
}: SaasPaymentsTabProps) {
  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 rounded-2xl border-border/60">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              So&apos;nggi 6 oylik SaaS tushumi
            </h3>
            <p className="text-xs text-muted-foreground">
              Do&apos;konlardan obuna uchun qabul qilingan oylik to&apos;lovlar dinamikasi
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-muted-foreground">Jami tushum</div>
            <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatSom(paymentsSummary.totalAmount)}
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={paymentsChartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} />
            <YAxis
              stroke="var(--muted-foreground)"
              fontSize={11}
              tickFormatter={(value) =>
                value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : `${Math.round(value / 1e3)}k`
              }
            />
            <Tooltip
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                color: "var(--foreground)",
              }}
              formatter={(value: number) => [formatSom(value), "Tushum"]}
            />
            <Bar dataKey="summa" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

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
              onClick={onOpenPaymentModal}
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
                <TableHead>Do&apos;kon</TableHead>
                <TableHead>Tarif & Muddat</TableHead>
                <TableHead>To&apos;lov usuli</TableHead>
                <TableHead>Summa</TableHead>
                <TableHead>Izoh</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayments.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    Hozircha obuna to&apos;lovlari qayd etilmagan
                  </TableCell>
                </TableRow>
              ) : (
                filteredPayments.map((p) => (
                  <TableRow key={p.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs whitespace-nowrap">
                      {formatDate(p.paidAt)}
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
                      <Badge variant="outline" className="text-[10px]">
                        {p.paymentMethod}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatSom(p.amount)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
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
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
