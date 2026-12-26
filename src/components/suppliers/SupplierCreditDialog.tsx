import { useState, useEffect } from "react";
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
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatSom } from "@/lib/constants";
import { useStore } from "@/lib/store";
import type { Supplier } from "@/lib/types";
import { toast } from "sonner";
import { Truck, UserPlus, Check } from "lucide-react";

interface SupplierCreditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suppliers: Supplier[];
  preselectedSupplierId?: string | null;
  onCreateSupplierWithDebt: (supplier: Supplier) => void;
  onAddCreditToSupplier: (
    supplierId: string,
    payload: { amount: number; product?: string; quantity?: number; note?: string },
  ) => void;
  isRu: boolean;
}

export function SupplierCreditDialog({
  open,
  onOpenChange,
  suppliers,
  preselectedSupplierId,
  onCreateSupplierWithDebt,
  onAddCreditToSupplier,
  isRu,
}: SupplierCreditDialogProps) {
  const businessType = useStore((s) => s.businessType);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [product, setProduct] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [totalAmount, setTotalAmount] = useState(0);
  const [paidNow, setPaidNow] = useState(0);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    if (preselectedSupplierId) {
      setMode("existing");
      setSelectedId(preselectedSupplierId);
    } else {
      setMode(suppliers.length > 0 ? "existing" : "new");
      setSelectedId(suppliers[0]?.id || "");
    }
    setName("");
    setPhone("");
    setAddress("");
    setProduct("");
    setQuantity("");
    setTotalAmount(0);
    setPaidNow(0);
    setNote("");
  }, [open, preselectedSupplierId, suppliers]);

  const effectivePaid = Math.min(totalAmount, Math.max(0, Math.round(paidNow)));
  const creditAmount = Math.max(0, Math.round(totalAmount) - effectivePaid);
  const selectedSupplier = suppliers.find((s) => s.id === selectedId);

  const handleSubmit = () => {
    if (totalAmount <= 0) {
      toast.error(isRu ? "Введите общую сумму" : "Umumiy summani kiriting");
      return;
    }
    if (creditAmount <= 0) {
      toast.error(
        isRu
          ? "Долг равен 0. Уменьшите оплаченную сумму."
          : "Qarzga yoziladigan summa 0 dan katta bo'lishi kerak",
      );
      return;
    }

    const combinedProduct = [product.trim(), note.trim()].filter(Boolean).join(" — ");

    if (mode === "new") {
      if (!name.trim()) {
        toast.error(isRu ? "Введите имя поставщика" : "Ta'minotchi nomini kiriting");
        return;
      }
      onCreateSupplierWithDebt({
        id: `sup_${Math.random().toString(36).slice(2, 9)}`,
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        debt: creditAmount,
        deliveredProduct: combinedProduct,
        deliveredQuantity: quantity === "" ? 0 : Math.max(0, Number(quantity) || 0),
      });
      toast.success(
        isRu ? "Поставщик и долг сохранены" : "Ta'minotchi va qarz muvaffaqiyatli qo'shildi",
      );
    } else {
      if (!selectedId) {
        toast.error(isRu ? "Выберите поставщика" : "Ta'minotchini tanlang");
        return;
      }
      onAddCreditToSupplier(selectedId, {
        amount: creditAmount,
        product: product.trim() || undefined,
        quantity: quantity === "" ? undefined : Math.max(0, Number(quantity) || 0),
        note: note.trim() || undefined,
      });
      toast.success(
        isRu ? "Долг добавлен к поставщику" : "Ta'minotchi qarziga muvaffaqiyatli qo'shildi",
      );
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-card border rounded-2xl shadow-elevated p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" />
            {isRu ? "Закупка товара в долг" : "Ta'minotchidan qarzga olish"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {!preselectedSupplierId && (
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-muted/40 rounded-xl border border-border/50">
              <button
                type="button"
                disabled={suppliers.length === 0}
                onClick={() => setMode("existing")}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                  mode === "existing"
                    ? "bg-background shadow-xs text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {isRu ? "Существующий поставщик" : "Mavjud ta'minotchi"}
              </button>
              <button
                type="button"
                onClick={() => setMode("new")}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1 cursor-pointer ${
                  mode === "new"
                    ? "bg-background shadow-xs text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                {isRu ? "Новый поставщик" : "Yangi ta'minotchi"}
              </button>
            </div>
          )}

          {mode === "existing" ? (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase text-muted-foreground">
                {isRu ? "Поставщик *" : "Ta'minotchi *"}
              </Label>
              <Select value={selectedId} onValueChange={setSelectedId}>
                <SelectTrigger className="mt-1">
                  <SelectValue
                    placeholder={isRu ? "Выберите поставщика..." : "Ta'minotchini tanlang..."}
                  />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                      {s.phone ? ` (${s.phone})` : ""}
                      {s.debt > 0 ? ` — ${isRu ? "Долг:" : "Qarz:"} ${formatSom(s.debt)}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedSupplier && selectedSupplier.debt > 0 && (
                <div className="flex justify-between text-xs px-1 pt-0.5 text-muted-foreground">
                  <span>{isRu ? "Текущий долг:" : "Oldingi qarzi:"}</span>
                  <span className="font-semibold text-destructive tabular-nums">
                    {formatSom(selectedSupplier.debt)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-3">
              <div>
                <Label className="text-xs font-semibold uppercase text-muted-foreground">
                  {isRu ? "Имя / Фирма *" : "Nomi / Firma *"}
                </Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isRu ? "например: Анвар оптом" : "masalan: Anvar aka (Optom)"}
                  className="mt-1 bg-background"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    {isRu ? "Телефон" : "Telefon"}
                  </Label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 ..."
                    className="mt-1 bg-background"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    {isRu ? "Адрес / Регион" : "Manzil / Viloyat"}
                  </Label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={isRu ? "например: Ташкент" : "masalan: Toshkent"}
                    className="mt-1 bg-background"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <Label className="text-xs font-semibold uppercase text-muted-foreground">
                {isRu ? "Полученный товар" : "Olingan tovar / Partiya"}
              </Label>
              <Input
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                placeholder={
                  businessType === "construction"
                    ? isRu
                      ? "например: Цемент М400, кабель"
                      : "masalan: Sement M400, kabel 3x2.5"
                    : businessType === "general"
                      ? isRu
                        ? "например: Партия товара"
                        : "masalan: Tovar partiyasi"
                      : isRu
                        ? "например: Колодки Cobalt"
                        : "masalan: Cobalt kolodka, moy filtr"
                }
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase text-muted-foreground">
                {isRu ? "Кол-во (необяз.)" : "Soni (ixtiyoriy)"}
              </Label>
              <Input
                type="number"
                min={0}
                value={quantity}
                onChange={(e) =>
                  setQuantity(e.target.value === "" ? "" : Math.max(0, +e.target.value))
                }
                placeholder="0"
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold uppercase text-muted-foreground">
                {isRu ? "Общая сумма (сум) *" : "Umumiy summa (so'm) *"}
              </Label>
              <Input
                type="number"
                min={0}
                value={totalAmount || ""}
                onChange={(e) => {
                  const v = Math.max(0, Number(e.target.value) || 0);
                  setTotalAmount(v);
                  if (paidNow > v) setPaidNow(v);
                }}
                placeholder="0"
                className="mt-1 font-bold tabular-nums"
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold uppercase text-muted-foreground">
                  {isRu ? "Оплачено сейчас" : "Hozir to'landi"}
                </Label>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setPaidNow(0)}
                    className="text-[10px] bg-muted hover:bg-muted/80 px-1.5 py-0.5 rounded border font-medium"
                  >
                    0%
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaidNow(Math.round(totalAmount / 2))}
                    className="text-[10px] bg-muted hover:bg-muted/80 px-1.5 py-0.5 rounded border font-medium"
                  >
                    50%
                  </button>
                </div>
              </div>
              <Input
                type="number"
                min={0}
                max={totalAmount || undefined}
                value={paidNow || ""}
                onChange={(e) => {
                  const v = Math.max(0, Number(e.target.value) || 0);
                  setPaidNow(totalAmount > 0 ? Math.min(totalAmount, v) : v);
                }}
                placeholder="0"
                className="mt-1 tabular-nums"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              {isRu ? "Примечание" : "Izoh (ixtiyoriy)"}
            </Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isRu ? "например: до конца месяца" : "masalan: oy oxirigacha"}
              className="mt-1"
            />
          </div>

          <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">
              {isRu ? "Будет записано в долг:" : "Qarzga yoziladigan summa:"}
            </span>
            <Badge variant="destructive" className="text-sm font-bold tabular-nums px-2.5 py-0.5">
              {formatSom(creditAmount)}
            </Badge>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {isRu ? "Отмена" : "Bekor qilish"}
          </Button>
          <Button onClick={handleSubmit} disabled={creditAmount <= 0}>
            <Check className="h-4 w-4 mr-1" />
            {isRu ? "Сохранить долг" : "Qarzni saqlash"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
