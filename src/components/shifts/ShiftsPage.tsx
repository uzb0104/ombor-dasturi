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
import { useStore } from "@/lib/store";
import { useConfirm } from "@/lib/ui-hooks";
import type { CashShift, ShiftLivePreview } from "@/lib/types";
import { CloseShiftDialog, OpenShiftDialog, ShiftZReportDialog } from "./ShiftDialogs";
import { printZReport } from "./shift-print";

export function ShiftsPage() {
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
      toast.success("Kassa smenasi ochildi");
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
      toast.success("Kassa smenasi yopildi va Z-otchet shakllantirildi");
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
      title: "Smena yozuvini o'chirish",
      description: `${formatDateTime(shift.openedAt)} dagi smena yozuvi o'chirilsinmi?`,
      confirmText: "O'chirish",
    });
    if (!reason) return;
    try {
      await shiftsApi.delete(shift.id, reason);
      toast.success("Smena yozuvi o'chirildi");
      await fetchShifts();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {confirmNode}
      <PageHeader
        title="Kassa smenasi (Z-otchet)"
        subtitle="Har bir kassa smenasini ochish, naqd/karta/qarz tushumlarini nazorat qilish va Z-otchet bilan yopish"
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
              Yangilash
            </Button>
            {activeShift ? (
              <Button size="sm" className="rounded-xl gap-1.5" onClick={() => setCloseModal(true)}>
                <Lock className="h-4 w-4" />
                Smenani yopish (Z-otchet)
              </Button>
            ) : (
              <Button
                size="sm"
                className="rounded-xl gap-1.5"
                onClick={() => setOpenModal(true)}
                disabled={tableMissing}
              >
                <Play className="h-4 w-4" />
                Smenani ochish
              </Button>
            )}
          </>
        }
      />

      {tableMissing && (
        <Card className="p-4 rounded-2xl border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Supabase jadvali topilmadi:</strong> Kassa smenalari ishlashi uchun Supabase SQL
            Editor&apos;da <code>backend/migrations/12_shifts_and_stock_checks.sql</code> faylini
            ishga tushiring.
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
                  <h2 className="font-semibold text-base">Joriy ochiq smena</h2>
                  <Badge className="bg-emerald-600 text-white rounded-lg text-[11px]">Ochiq</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {activeShift.branch} · Ochgan: {activeShift.openedByName || "Admin"} ·{" "}
                  {formatDateTime(activeShift.openedAt)}
                </p>
              </div>
            </div>
            <Button className="rounded-xl gap-1.5" onClick={() => setCloseModal(true)}>
              <Lock className="h-4 w-4" />
              Smenani yopish va topshirish
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard
              label="Kutilgan naqd (kassada)"
              value={formatSom(livePreview?.expectedCash ?? activeShift.openingCash)}
              subValue={`Boshlang'ich: ${formatSom(activeShift.openingCash)}`}
              icon={Banknote}
              accent="primary"
            />
            <StatCard
              label="Naqd savdo + qarz"
              value={formatSom((livePreview?.cashSales || 0) + (livePreview?.debtCash || 0))}
              subValue={`${livePreview?.salesCount || 0} ta chek`}
              icon={Calculator}
              accent="success"
            />
            <StatCard
              label="Karta + O'tkazma"
              value={formatSom(
                (livePreview?.cardSales || 0) +
                  (livePreview?.transferSales || 0) +
                  (livePreview?.debtCard || 0) +
                  (livePreview?.debtTransfer || 0),
              )}
              subValue={`Karta: ${formatSom(livePreview?.cardSales || 0)}`}
              icon={CreditCard}
              accent="info"
            />
            <StatCard
              label="Chiqim (Vozvrat + Xarajat)"
              value={formatSom((livePreview?.cashReturns || 0) + (livePreview?.cashExpenses || 0))}
              subValue={`Vozvrat: ${formatSom(livePreview?.cashReturns || 0)}`}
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
              <h2 className="font-semibold text-base">Hozir ochiq kassa smenasi yo&apos;q</h2>
              <p className="text-xs text-muted-foreground">
                Savdo kunini boshlash uchun kassadagi boshlang&apos;ich naqd pulni kiritib smena
                oching.
              </p>
            </div>
          </div>
          <Button
            className="rounded-xl gap-1.5"
            onClick={() => setOpenModal(true)}
            disabled={tableMissing}
          >
            <Play className="h-4 w-4" />
            Smena ochish
          </Button>
        </Card>
      )}

      <Card className="card-elevated rounded-2xl border-border/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">Yopilgan smenalar va Z-otchetlar tarixi</h3>
          <span className="text-xs text-muted-foreground">{closedShifts.length} ta smena</span>
        </div>

        <div className="rounded-xl border border-border/60 overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>Vaqt oralig&apos;i</TableHead>
                <TableHead>Filial / Kassir</TableHead>
                <TableHead className="text-right">Cheklar</TableHead>
                <TableHead className="text-right">Naqd savdo</TableHead>
                <TableHead className="text-right">Karta / O&apos;tkazma</TableHead>
                <TableHead className="text-right">Kutilgan / Haqiqiy</TableHead>
                <TableHead className="text-right">Tafovut</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                    Yuklanmoqda...
                  </TableCell>
                </TableRow>
              ) : closedShifts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-center py-10 text-xs text-muted-foreground"
                  >
                    Hozircha yopilgan kassa smenalari mavjud emas.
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
                        {s.salesCount} ta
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
                            title="Z-otchet ko'rish"
                            onClick={() => setViewingShift(s)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title="Chop etish"
                            onClick={() => printZReport(s, storeName)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            title="O'chirish"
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
