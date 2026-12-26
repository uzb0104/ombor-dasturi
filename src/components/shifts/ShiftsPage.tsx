import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Lock,
  Play,
  Printer,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { shiftsApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { formatDateTime, formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useConfirm } from "@/lib/ui-hooks";
import type { CashShift, ShiftLivePreview } from "@/lib/types";
import { CloseShiftDialog, OpenShiftDialog, ShiftZReportDialog } from "./ShiftDialogs";
import { printZReport } from "./shift-print";

export function ShiftsPage() {
  const { tr } = useLocale();
  const { branches, user } = useStore();
  const { confirmWithReason, confirmNode } = useConfirm();

  const [shifts, setShifts] = useState<CashShift[]>([]);
  const [activeShift, setActiveShift] = useState<CashShift | null>(null);
  const [livePreview, setLivePreview] = useState<ShiftLivePreview | null>(null);
  const [tableMissing, setTableMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [viewingShift, setViewingShift] = useState<CashShift | null>(null);

  const storeName = user?.storeName || "AvtoStock";

  const fetchShifts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await shiftsApi.getAll();
      setShifts(res.shifts || []);
      setActiveShift(res.activeShift || null);
      setLivePreview(res.livePreview || null);
      setTableMissing(!!res.tableMissing);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchShifts();
  }, [fetchShifts]);

  const closedShifts = useMemo(() => shifts.filter((s) => s.status === "Yopiq"), [shifts]);

  const handleOpenShift = async (payload: {
    branch: string;
    openingCash: number;
    note: string;
  }) => {
    setSaving(true);
    try {
      await shiftsApi.open(payload);
      toast.success(tr("Kassa smenasi ochildi", "Кассовая смена открыта"));
      await fetchShifts();
      return true;
    } catch (err) {
      toast.error(formatApiError(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleCloseShift = async (id: string, payload: { actualCash: number; note: string }) => {
    setSaving(true);
    try {
      const closed = await shiftsApi.close(id, payload);
      toast.success(
        tr(
          "Kassa smenasi yopildi va Z-otchet shakllantirildi",
          "Кассовая смена закрыта, Z-отчёт сформирован",
        ),
      );
      setViewingShift(closed);
      await fetchShifts();
      return true;
    } catch (err) {
      toast.error(formatApiError(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteShift = async (shift: CashShift) => {
    const reason = await confirmWithReason({
      title: tr("Smena yozuvini o'chirish", "Удаление записи смены"),
      description: tr(
        `${formatDateTime(shift.openedAt)} dagi smena yozuvi o'chirilsinmi?`,
        `Удалить запись смены от ${formatDateTime(shift.openedAt)}?`,
      ),
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!reason) return;
    try {
      await shiftsApi.delete(shift.id, reason);
      toast.success(tr("Smena yozuvi o'chirildi", "Запись смены удалена"));
      await fetchShifts();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {confirmNode}
      <PageHeader
        title={tr("Kassa smenasi (Z-otchet)", "Кассовая смена (Z-отчёт)")}
        subtitle={tr(
          "Har bir kassa smenasini ochish, naqd/karta/qarz tushumlarini nazorat qilish va Z-otchet bilan yopish",
          "Открытие каждой смены, контроль наличных/карты/долгов и закрытие с Z-отчётом",
        )}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl gap-1.5"
              onClick={() => void fetchShifts()}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {tr("Yangilash", "Обновить")}
            </Button>
            {activeShift ? (
              <Button size="sm" className="rounded-xl gap-1.5" onClick={() => setCloseModal(true)}>
                <Lock className="h-4 w-4" />
                {tr("Smenani yopish (Z-otchet)", "Закрыть смену (Z-отчёт)")}
              </Button>
            ) : (
              <Button
                size="sm"
                className="rounded-xl gap-1.5"
                onClick={() => setOpenModal(true)}
                disabled={tableMissing}
              >
                <Play className="h-4 w-4" />
                {tr("Smenani ochish", "Открыть смену")}
              </Button>
            )}
          </>
        }
      />

      {tableMissing && (
        <Card className="p-4 rounded-2xl border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>{tr("Supabase jadvali topilmadi:", "Таблица Supabase не найдена:")}</strong>{" "}
            {tr(
              "Kassa smenalari ishlashi uchun Supabase SQL Editor'da",
              "Для работы кассовых смен выполните в Supabase SQL Editor файл",
            )}{" "}
            <code>backend/migrations/12_shifts_and_stock_checks.sql</code>{" "}
            {tr("faylini ishga tushiring.", ".")}
          </div>
        </Card>
      )}

      {activeShift ? (
        <Card className="card-elevated rounded-2xl border-emerald-500/30 bg-emerald-500/[0.04] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 grid place-items-center">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-base">
                    {tr("Joriy ochiq smena", "Текущая открытая смена")}
                  </h2>
                  <Badge className="bg-emerald-600 text-white rounded-lg text-[11px]">
                    {tr("Ochiq", "Открыта")}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {activeShift.branch} · {tr("Ochgan:", "Открыл:")}{" "}
                  {activeShift.openedByName || "Admin"} · {formatDateTime(activeShift.openedAt)}
                </p>
              </div>
            </div>
            <Button className="rounded-xl gap-1.5" onClick={() => setCloseModal(true)}>
              <Lock className="h-4 w-4" />
              {tr("Smenani yopish va topshirish", "Закрыть и сдать смену")}
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard
              label={tr("Kutilgan naqd (kassada)", "Ожидаемые наличные (в кассе)")}
              value={formatSom(livePreview?.expectedCash ?? activeShift.openingCash)}
              subValue={`${tr("Boshlang'ich:", "Начало:")} ${formatSom(activeShift.openingCash)}`}
              icon={Banknote}
              accent="primary"
            />
            <StatCard
              label={tr("Naqd savdo + qarz", "Наличные продажи + долг")}
              value={formatSom((livePreview?.cashSales || 0) + (livePreview?.debtCash || 0))}
              subValue={`${livePreview?.salesCount || 0} ${tr("ta chek", "чек.")}`}
              icon={Calculator}
              accent="success"
            />
            <StatCard
              label={tr("Karta + O'tkazma", "Карта + Перевод")}
              value={formatSom(
                (livePreview?.cardSales || 0) +
                  (livePreview?.transferSales || 0) +
                  (livePreview?.debtCard || 0) +
                  (livePreview?.debtTransfer || 0),
              )}
              subValue={`${tr("Karta:", "Карта:")} ${formatSom(livePreview?.cardSales || 0)}`}
              icon={CreditCard}
              accent="info"
            />
            <StatCard
              label={tr("Chiqim (Vozvrat + Xarajat)", "Расход (Возврат + Расходы)")}
              value={formatSom((livePreview?.cashReturns || 0) + (livePreview?.cashExpenses || 0))}
              subValue={`${tr("Vozvrat:", "Возврат:")} ${formatSom(livePreview?.cashReturns || 0)}`}
              icon={AlertTriangle}
              accent="warning"
            />
          </div>
        </Card>
      ) : (
        <Card className="card-elevated rounded-2xl border-border/60 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-muted grid place-items-center text-muted-foreground">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-base">
                {tr("Hozir ochiq kassa smenasi yo'q", "Сейчас нет открытой кассовой смены")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {tr(
                  "Savdo kunini boshlash uchun kassadagi boshlang'ich naqd pulni kiritib smena oching.",
                  "Чтобы начать торговый день, введите начальную сумму в кассе и откройте смену.",
                )}
              </p>
            </div>
          </div>
          <Button
            className="rounded-xl gap-1.5"
            onClick={() => setOpenModal(true)}
            disabled={tableMissing}
          >
            <Play className="h-4 w-4" />
            {tr("Smena ochish", "Открыть смену")}
          </Button>
        </Card>
      )}

      <Card className="card-elevated rounded-2xl border-border/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">
            {tr("Yopilgan smenalar va Z-otchetlar tarixi", "История закрытых смен и Z-отчётов")}
          </h3>
          <span className="text-xs text-muted-foreground">
            {closedShifts.length} {tr("ta smena", "смен")}
          </span>
        </div>

        <div className="rounded-xl border border-border/60 overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>{tr("Vaqt oralig'i", "Период")}</TableHead>
                <TableHead>{tr("Filial / Kassir", "Филиал / Кассир")}</TableHead>
                <TableHead className="text-right">{tr("Cheklar", "Чеки")}</TableHead>
                <TableHead className="text-right">{tr("Naqd savdo", "Нал. продажи")}</TableHead>
                <TableHead className="text-right">
                  {tr("Karta / O'tkazma", "Карта / Перевод")}
                </TableHead>
                <TableHead className="text-right">
                  {tr("Kutilgan / Haqiqiy", "Ожид. / Факт")}
                </TableHead>
                <TableHead className="text-right">{tr("Tafovut", "Расхождение")}</TableHead>
                <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                    {tr("Yuklanmoqda...", "Загрузка...")}
                  </TableCell>
                </TableRow>
              ) : closedShifts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-center py-10 text-xs text-muted-foreground"
                  >
                    {tr(
                      "Hozircha yopilgan kassa smenalari mavjud emas.",
                      "Пока нет закрытых кассовых смен.",
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                closedShifts.map((s) => {
                  const diff = (s.actualCash ?? s.expectedCash) - s.expectedCash;
                  return (
                    <TableRow key={s.id} className="hover:bg-muted/30">
                      <TableCell className="text-xs">
                        <div>{formatDateTime(s.openedAt)}</div>
                        <div className="text-[11px] text-muted-foreground">
                          → {s.closedAt ? formatDateTime(s.closedAt) : "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">{s.branch}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {s.closedByName || s.openedByName || "Admin"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {s.salesCount} {tr("ta", "шт.")}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {formatSom(s.cashSales)}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {formatSom(s.cardSales + s.transferSales)}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        <div>{formatSom(s.expectedCash)}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatSom(s.actualCash ?? s.expectedCash)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        <span
                          className={
                            diff < 0
                              ? "text-destructive"
                              : diff > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                          }
                        >
                          {diff > 0 ? "+" : ""}
                          {formatSom(diff)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title={tr("Z-otchet ko'rish", "Просмотр Z-отчёта")}
                            onClick={() => setViewingShift(s)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title={tr("Chop etish", "Печать")}
                            onClick={() => printZReport(s, storeName)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            title={tr("O'chirish", "Удалить")}
                            onClick={() => void handleDeleteShift(s)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <OpenShiftDialog
        open={openModal}
        onOpenChange={setOpenModal}
        branches={branches}
        saving={saving}
        onSubmit={handleOpenShift}
      />

      <CloseShiftDialog
        open={closeModal}
        onOpenChange={setCloseModal}
        shift={activeShift}
        preview={livePreview}
        saving={saving}
        onSubmit={handleCloseShift}
      />

      <ShiftZReportDialog
        shift={viewingShift}
        storeName={storeName}
        onOpenChange={(open) => !open && setViewingShift(null)}
      />
    </div>
  );
}
