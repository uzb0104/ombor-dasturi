import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

import { useLocale } from "@/lib/i18n";

interface EmployeePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeName: string;
  paymentType: "Avans" | "Oylik";
  setPaymentType: (type: "Avans" | "Oylik") => void;
  paymentAmount: number;
  setPaymentAmount: (amount: number) => void;
  paymentNote: string;
  setPaymentNote: (note: string) => void;
  onSubmit: () => void;
}

export function EmployeePaymentDialog({
  open,
  onOpenChange,
  employeeName,
  paymentType,
  setPaymentType,
  paymentAmount,
  setPaymentAmount,
  paymentNote,
  setPaymentNote,
  onSubmit,
}: EmployeePaymentDialogProps) {
  const { tr } = useLocale();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {tr("To'lov kiritish:", "Внести выплату:")} {employeeName}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>{tr("To'lov turi", "Тип выплаты")}</Label>
            <Select
              value={paymentType}
              onValueChange={(val) => setPaymentType(val as "Avans" | "Oylik")}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Avans">{tr("Avans", "Аванс")}</SelectItem>
                <SelectItem value="Oylik">{tr("Oylik", "Зарплата")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>{tr("Summa (so'm)", "Сумма (сум)")}</Label>
            <Input
              type="number"
              value={paymentAmount || ""}
              onChange={(e) => setPaymentAmount(+e.target.value)}
              placeholder={tr("Masalan: 1000000", "Например: 1000000")}
              className="mt-1"
            />
          </div>

          <div>
            <Label>{tr("Izoh / Izoh matni (ixtiyoriy)", "Примечание (необязательно)")}</Label>
            <Input
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              placeholder={tr("Masalan: Sentabr oyi avansi", "Например: Аванс за сентябрь")}
              className="mt-1"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button onClick={onSubmit}>{tr("Saqlash", "Сохранить")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
