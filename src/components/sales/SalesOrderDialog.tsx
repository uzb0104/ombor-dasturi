import { useEffect, useState } from "react";
import { BookmarkPlus } from "lucide-react";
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
import { formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { Customer } from "@/lib/types";

interface SalesOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  itemsCount: number;
  customers: Customer[];
  initialCustomerId: string;
  onConfirm: (payload: {
    customerId: string | null;
    customerName: string;
    customerPhone: string;
    dueDate: string;
    prepaid: number;
    note: string;
  }) => void;
}

export function SalesOrderDialog({
  open,
  onOpenChange,
  total,
  itemsCount,
  customers,
  initialCustomerId,
  onConfirm,
}: SalesOrderDialogProps) {
  const { tr } = useLocale();
  const [customerId, setCustomerId] = useState<string>("none");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [prepaid, setPrepaid] = useState(0);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    const found =
      initialCustomerId !== "none" ? customers.find((c) => c.id === initialCustomerId) : null;
    setCustomerId(found ? found.id : "none");
    setCustomerName(found?.name || "");
    setCustomerPhone(found?.phone || "");
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    setDueDate(tomorrow);
    setPrepaid(0);
    setNote("");
  }, [open, initialCustomerId, customers]);

  const handleCustomerPick = (id: string) => {
    setCustomerId(id);
    if (id === "none") {
      setCustomerName("");
      setCustomerPhone("");
      return;
    }
    const found = customers.find((c) => c.id === id);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone || "");
    }
  };

  const submit = () => {
    const cleanName = customerName.trim();
    if (!cleanName) return;
    onConfirm({
      customerId: customerId !== "none" ? customerId : null,
      customerName: cleanName,
      customerPhone: customerPhone.trim(),
      dueDate,
      prepaid: Math.min(total, Math.max(0, Math.round(Number(prepaid) || 0))),
      note: note.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-card border rounded-2xl shadow-elevated">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <BookmarkPlus className="h-5 w-5 text-primary" />
            {tr("Buyurtma / Tovar band qilish (Zakaz)", "Заказ / Бронирование товара")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              {tr("Savatda:", "В корзине:")} {itemsCount} {tr("xil tovar", "поз.")}
            </span>
            <span className="font-bold text-sm text-primary tabular-nums">{formatSom(total)}</span>
          </div>

          {customers.length > 0 && (
            <div>
              <Label className="text-xs font-semibold">
                {tr("Ro'yxatdagi mijoz (ixtiyoriy)", "Клиент из базы (необяз.)")}
              </Label>
              <Select value={customerId} onValueChange={handleCustomerPick}>
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue placeholder={tr("Yangi / umumiy mijoz", "Новый / обычный клиент")} />
                </SelectTrigger>
                <SelectContent className="max-h-56">
                  <SelectItem value="none">{tr("Qo'lda kiritish", "Ввести вручную")}</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold">{tr("Mijoz ismi *", "Имя клиента *")}</Label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={tr("Masalan: Jasur (Usta)", "Например: Жасур (Мастер)")}
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">{tr("Telefon", "Телефон")}</Label>
              <Input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+998 90 ..."
                className="mt-1 h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold">
                {tr("Olib ketish sanasi", "Дата самовывоза")}
              </Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">
                {tr("Oldindan to'lov / Zaklad (so'm)", "Предоплата / Задаток (сум)")}
              </Label>
              <Input
                type="number"
                min={0}
                max={total}
                value={prepaid || ""}
                onChange={(e) => setPrepaid(Math.max(0, Number(e.target.value) || 0))}
                placeholder="0"
                className="mt-1 h-9 text-xs tabular-nums"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs font-semibold">
              {tr("Izoh (ixtiyoriy)", "Примечание (необяз.)")}
            </Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tr(
                "Masalan: Ertaga soat 14:00 da olib ketadi",
                "Например: Заберёт завтра в 14:00",
              )}
              className="mt-1 h-9 text-xs"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button onClick={submit} disabled={!customerName.trim()}>
            {tr("Band qilish", "Забронировать")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
