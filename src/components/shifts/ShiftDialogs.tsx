import { useEffect, useState } from "react";
import { Calculator, Lock, Play, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateTime, formatSom } from "@/lib/constants";
import type { CashShift, ShiftLivePreview } from "@/lib/types";
import { printZReport } from "./shift-print";

interface OpenShiftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: string[];
  saving: boolean;
  onSubmit: (payload: { branch: string; openingCash: number; note: string }) => Promise<boolean>;
}

export function OpenShiftDialog({
  open,
  onOpenChange,
  branches,
  saving,
  onSubmit,
}: OpenShiftDialogProps) {
  const [branch, setBranch] = useState(() => branches[0] || "Asosiy ombor");
  const [openingCash, setOpeningCash] = useState<string>("0");
  const [note, setNote] = useState("");

  const handleConfirm = async () => {
    const ok = await onSubmit({
      branch,
      openingCash: Math.max(0, Number(openingCash) || 0),
      note: note.trim(),
    });
    if (ok) {
      setOpeningCash("0");
      setNote("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Play className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Kassa smenasini ochish
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label>Filial / Kassa *</Label>
            <Select value={branch} onValueChange={setBranch}>
              <SelectTrigger className="rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {branches.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Kassadagi boshlang&apos;ich naqd pul (so&apos;m)</Label>
            <Input
              type="number"
              min={0}
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              className="rounded-xl tabular-nums"
              placeholder="0"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Izoh (ixtiyoriy)</Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masalan: Ertalabki smena..."
              className="rounded-xl"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button disabled={saving} className="rounded-xl gap-1.5" onClick={handleConfirm}>
            <Play className="h-4 w-4" />
            {saving ? "Ochilmoqda..." : "Smenani ochish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface CloseShiftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shift: CashShift | null;
  preview: ShiftLivePreview | null;
  saving: boolean;
  onSubmit: (id: string, payload: { actualCash: number; note: string }) => Promise<boolean>;
}

export function CloseShiftDialog({
  open,
  onOpenChange,
  shift,
  preview,
  saving,
  onSubmit,
}: CloseShiftDialogProps) {
  const expected = preview?.expectedCash ?? shift?.expectedCash ?? 0;
  const [actualCash, setActualCash] = useState<string>(String(expected));
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setActualCash(String(expected));
      setNote("");
    }
  }, [open, expected]);

  if (!shift) return null;
  const actualNum = Math.max(0, Number(actualCash) || 0);
  const diff = actualNum - expected;
  const needsReason = diff !== 0;
  const isReasonInvalid = needsReason && note.trim().length < 3;

  const handleClose = async () => {
    if (isReasonInvalid) return;
    const ok = await onSubmit(shift.id, { actualCash: actualNum, note: note.trim() });
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" />
            Smenani yopish va Z-otchet
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1 text-xs">
          <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Boshlang&apos;ich kassa:</span>
              <span className="font-medium tabular-nums">{formatSom(shift.openingCash)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Naqd savdo (+):</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                +{formatSom(preview?.cashSales || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Qarz to&apos;lovi (Naqd +):</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                +{formatSom(preview?.debtCash || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Vozvrat (Naqd -):</span>
              <span className="font-medium text-destructive tabular-nums">
                -{formatSom(preview?.cashReturns || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Xarajatlar (Naqd -):</span>
              <span className="font-medium text-destructive tabular-nums">
                -{formatSom(preview?.cashExpenses || 0)}
              </span>
            </div>
            <div className="border-t border-border/60 pt-2 mt-2 flex justify-between text-sm font-semibold">
              <span>Kassada bo&apos;lishi kerak (Kutilgan):</span>
              <span className="text-primary tabular-nums">{formatSom(expected)}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Kassadagi haqiqiy sanalgan naqd pul (so&apos;m) *</Label>
              <button
                type="button"
                className="text-[11px] text-primary hover:underline"
                onClick={() => setActualCash(String(expected))}
              >
                Kutilganga tenglash
              </button>
            </div>
            <Input
              type="number"
              min={0}
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              className="rounded-xl text-base font-semibold tabular-nums"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5">
            <span className="text-muted-foreground font-medium">Tafovut (Kamomad / Ortiqcha):</span>
            <Badge
              variant={diff === 0 ? "default" : diff > 0 ? "secondary" : "destructive"}
              className="rounded-lg text-xs tabular-nums"
            >
              {diff > 0 ? "+" : ""}
              {formatSom(diff)}
            </Badge>
          </div>

          <div className="space-y-1.5">
            <Label
              className={needsReason ? "text-amber-600 dark:text-amber-400 font-semibold" : ""}
            >
              {needsReason
                ? "Tafovut sababi / izoh (majburiy, kamida 3 ta belgi) *"
                : "Yopish izohi (masalan: inkassatsiya yoki kamomad sababi)"}
            </Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={needsReason ? "Kamomad yoki ortiqcha sababini yozing..." : "Izoh..."}
              className={`rounded-xl ${isReasonInvalid ? "border-amber-500/70 focus-visible:ring-amber-500/30" : ""}`}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button
            disabled={saving || isReasonInvalid}
            className="rounded-xl gap-1.5"
            onClick={handleClose}
          >
            <Calculator className="h-4 w-4" />
            {saving ? "Yopilmoqda..." : "Smenani yopish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ShiftZReportDialogProps {
  shift: CashShift | null;
  storeName: string;
  onOpenChange: (open: boolean) => void;
}

export function ShiftZReportDialog({ shift, storeName, onOpenChange }: ShiftZReportDialogProps) {
  if (!shift) return null;
  const diff = (shift.actualCash ?? shift.expectedCash) - shift.expectedCash;

  return (
    <Dialog open={!!shift} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span>Z-otchet · {shift.branch}</span>
            <Badge variant={shift.status === "Yopiq" ? "default" : "secondary"}>
              {shift.status}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/30 p-3">
            <div>
              <div className="text-muted-foreground">Ochilgan</div>
              <div className="font-medium">{formatDateTime(shift.openedAt)}</div>
              <div className="text-[11px] text-muted-foreground">{shift.openedByName || "—"}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Yopilgan</div>
              <div className="font-medium">
                {shift.closedAt ? formatDateTime(shift.closedAt) : "—"}
              </div>
              <div className="text-[11px] text-muted-foreground">{shift.closedByName || "—"}</div>
            </div>
          </div>

          <div className="rounded-xl border border-border/60 p-3 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Cheklar soni:</span>
              <span className="font-medium">{shift.salesCount} ta</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Boshlang&apos;ich kassa:</span>
              <span className="tabular-nums">{formatSom(shift.openingCash)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Naqd savdo (+):</span>
              <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                +{formatSom(shift.cashSales)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Karta savdo:</span>
              <span className="tabular-nums">{formatSom(shift.cardSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">O&apos;tkazma savdo:</span>
              <span className="tabular-nums">{formatSom(shift.transferSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Qarz to&apos;lovi (Naqd / Karta / O&apos;tkazma):
              </span>
              <span className="tabular-nums">
                {formatSom(shift.debtCash)} / {formatSom(shift.debtCard)} /{" "}
                {formatSom(shift.debtTransfer)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Vozvrat (Naqd -):</span>
              <span className="tabular-nums text-destructive">-{formatSom(shift.cashReturns)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Xarajatlar (Naqd -):</span>
              <span className="tabular-nums text-destructive">
                -{formatSom(shift.cashExpenses)}
              </span>
            </div>
            <div className="border-t border-border/60 pt-2 mt-2 space-y-1 font-semibold">
              <div className="flex justify-between">
                <span>Kutilgan naqd:</span>
                <span className="tabular-nums">{formatSom(shift.expectedCash)}</span>
              </div>
              <div className="flex justify-between">
                <span>Haqiqiy naqd:</span>
                <span className="tabular-nums">
                  {formatSom(shift.actualCash ?? shift.expectedCash)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Tafovut:</span>
                <span
                  className={`tabular-nums ${diff < 0 ? "text-destructive" : diff > 0 ? "text-emerald-600 dark:text-emerald-400" : ""}`}
                >
                  {diff > 0 ? "+" : ""}
                  {formatSom(diff)}
                </span>
              </div>
            </div>
          </div>

          {shift.note && (
            <div className="rounded-xl border border-border/60 px-3 py-2 text-muted-foreground">
              Izoh: {shift.note}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
            Yopish
          </Button>
          <Button className="rounded-xl gap-1.5" onClick={() => printZReport(shift, storeName)}>
            <Printer className="h-4 w-4" />
            Z-otchet chop etish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
