import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Printer } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildCustomerAktSverka,
  buildSupplierAktSverka,
  printA4AktSverka,
} from "@/lib/a4-documents";
import { formatDate, formatSom } from "@/lib/constants";
import { exportToExcel } from "@/lib/export";
import { tr, useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

interface AktSverkaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "customer" | "supplier";
  initialTargetId?: string | null;
}

export function AktSverkaDialog({
  open,
  onOpenChange,
  mode,
  initialTargetId,
}: AktSverkaDialogProps) {
  const { lang } = useLang();
  const isRu = lang === "ru";
  const { customers, suppliers, sales, debtPayments, returns, incoming, products, user } =
    useStore();

  const targets = useMemo(
    () => (mode === "customer" ? customers : suppliers),
    [mode, customers, suppliers],
  );
  const [targetId, setTargetId] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    if (initialTargetId && targets.some((t) => t.id === initialTargetId)) {
      setTargetId(initialTargetId);
    } else if (targets.length > 0) {
      setTargetId(targets[0].id);
    } else {
      setTargetId("");
    }
  }, [open, initialTargetId, targets]);

  const activeTarget = useMemo(
    () => targets.find((t) => t.id === targetId) || null,
    [targets, targetId],
  );

  const result = useMemo(() => {
    if (!activeTarget) {
      return { openingBalance: 0, closingBalance: 0, totalDebit: 0, totalCredit: 0, rows: [] };
    }
    if (mode === "customer") {
      return buildCustomerAktSverka({
        customer: activeTarget as (typeof customers)[number],
        sales,
        debtPayments,
        returns,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
    }
    return buildSupplierAktSverka({
      supplier: activeTarget as (typeof suppliers)[number],
      incoming,
      products,
      debtPayments,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    });
  }, [activeTarget, mode, sales, debtPayments, returns, incoming, products, dateFrom, dateTo]);

  const handlePrint = () => {
    if (!activeTarget) return;
    const ok = printA4AktSverka({
      mode,
      storeName: user?.storeName || "AvtoStock",
      counterpartyName: activeTarget.name,
      counterpartyPhone: activeTarget.phone,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      result,
      lang,
    });
    if (!ok) {
      toast.error(
        isRu ? "Браузер заблокировал окно печати" : "Brauzer chop etish oynasini blokladi",
      );
    }
  };

  const handleExportExcel = () => {
    if (!activeTarget) return;
    exportToExcel(
      result.rows.map((r, i) => ({
        no: i + 1,
        date: formatDate(r.date),
        doc: `${r.docTitle} — ${r.details}`,
        debit: r.debit,
        credit: r.credit,
        balance: r.balanceAfter,
      })),
      [
        { label: "№", key: "no" },
        { label: isRu ? "Дата" : "Sana", key: "date" },
        { label: isRu ? "Операция" : "Hujjat / Operatsiya", key: "doc" },
        {
          label:
            mode === "customer"
              ? tr("Tovar oldi (Debet)", "Отгружено (Дебет)")
              : tr("To'landi (Debet)", "Оплачено (Дебет)"),
          key: "debit",
        },
        {
          label:
            mode === "customer"
              ? tr("To'ladi (Kredit)", "Оплачено (Кредит)")
              : tr("Tovar olindi (Kredit)", "Получено (Кредит)"),
          key: "credit",
        },
        { label: tr("Saldo (Qoldiq)", "Сальдо (Остаток)"), key: "balance" },
      ],
      `${tr("Akt Sverka", "Акт сверки")} — ${activeTarget.name}`,
      `akt_sverka_${activeTarget.name.replace(/[^a-zA-Z0-9_-]/g, "_")}.xls`,
    );
    toast.success(tr("Akt Sverka Excel yuklandi", "Акт сверки выгружен в Excel"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col bg-card border rounded-2xl shadow-elevated">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <FileText className="h-5 w-5 text-primary" />
            <span>
              {mode === "customer"
                ? isRu
                  ? "Акт сверки по клиенту"
                  : "Mijoz bo'yicha Akt Sverka"
                : isRu
                  ? "Акт сверки по поставщику"
                  : "Ta'minotchi bo'yicha Akt Sverka"}
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <div className="sm:col-span-2">
            <Label className="text-xs font-semibold">
              {mode === "customer" ? tr("Mijoz", "Клиент") : tr("Ta'minotchi", "Поставщик")}
            </Label>
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger className="mt-1 h-9 text-xs">
                <SelectValue placeholder={tr("Tanlang...", "Выберите...")} />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {targets.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name} {item.phone ? `(${item.phone})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-semibold">{tr("Dan", "С")}</Label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 h-9 text-xs"
            />
          </div>
          <div>
            <Label className="text-xs font-semibold">{tr("Gacha", "По")}</Label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 h-9 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-xl border border-border/70 bg-muted/30 p-2.5">
            <div className="text-muted-foreground">
              {tr("Boshlang'ich qoldiq", "Начальное сальдо")}
            </div>
            <div className="font-bold text-sm tabular-nums mt-0.5">
              {formatSom(result.openingBalance)}
            </div>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/30 p-2.5">
            <div className="text-muted-foreground">
              {tr("Davr aylanmasi (Debet / Kredit)", "Оборот за период (Дебет / Кредит)")}
            </div>
            <div className="font-semibold text-xs tabular-nums mt-1">
              +{formatSom(result.totalDebit)} / {formatSom(result.totalCredit)}
            </div>
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-2.5">
            <div className="text-muted-foreground">
              {tr("Oxirgi qoldiq (Saldo)", "Конечное сальдо")}
            </div>
            <div
              className={`font-bold text-sm tabular-nums mt-0.5 ${
                result.closingBalance > 0 ? "text-destructive" : "text-emerald-600"
              }`}
            >
              {formatSom(result.closingBalance)}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto rounded-xl border border-border/70">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted/60 sticky top-0 border-b border-border/60">
              <tr>
                <th className="p-2.5">{tr("Sana", "Дата")}</th>
                <th className="p-2.5">{tr("Hujjat / Tafsilot", "Документ / Детали")}</th>
                <th className="p-2.5 text-right">
                  {mode === "customer" ? tr("Tovar oldi", "Отгружено") : tr("To'landi", "Оплачено")}
                </th>
                <th className="p-2.5 text-right">
                  {mode === "customer" ? tr("To'ladi", "Оплачено") : tr("Tovar olindi", "Получено")}
                </th>
                <th className="p-2.5 text-right">{tr("Qoldiq (Saldo)", "Сальдо (Остаток)")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {result.rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-muted-foreground">
                    {activeTarget
                      ? tr(
                          "Tanlangan davrda harakatlar topilmadi",
                          "Нет операций за выбранный период",
                        )
                      : tr("Ma'lumot yo'q", "Нет данных")}
                  </td>
                </tr>
              ) : (
                result.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="p-2.5 tabular-nums whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="p-2.5">
                      <div className="font-semibold text-foreground">{r.docTitle}</div>
                      <div className="text-[11px] text-muted-foreground">{r.details}</div>
                    </td>
                    <td className="p-2.5 text-right tabular-nums">
                      {r.debit > 0 ? formatSom(r.debit) : "—"}
                    </td>
                    <td className="p-2.5 text-right tabular-nums">
                      {r.credit > 0 ? formatSom(r.credit) : "—"}
                    </td>
                    <td className="p-2.5 text-right tabular-nums font-bold">
                      {formatSom(r.balanceAfter)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setDateFrom("");
              setDateTo("");
            }}
            disabled={!dateFrom && !dateTo}
          >
            {tr("Sana filtrini tozalash", "Сбросить фильтр дат")}
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              disabled={!activeTarget}
            >
              <Download className="h-4 w-4 mr-1.5" />
              Excel
            </Button>
            <Button type="button" size="sm" onClick={handlePrint} disabled={!activeTarget}>
              <Printer className="h-4 w-4 mr-1.5" />
              {tr("A4 Chop etish / PDF", "Печать A4 / PDF")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
