import React from "react";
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
import { ArrowDownLeft, Truck } from "lucide-react";
import { formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { Customer } from "@/lib/types";

export interface KirimFormState {
  customerName: string;
  batteryType: string;
  weightKg: number;
  totalAmount: number;
  note: string;
}

export interface ChiqimFormState {
  factoryName: string;
  weightKg: number;
  pricePerKg: number;
  paymentMethod: "Naqd" | "Karta" | "O'tkazma" | "Qarz";
  status: "To'langan" | "Kutilmoqda";
  note: string;
}

interface UsedBatteryDialogsProps {
  kirimOpen: boolean;
  setKirimOpen: (open: boolean) => void;
  kirimForm: KirimFormState;
  setKirimForm: React.Dispatch<React.SetStateAction<KirimFormState>>;
  handleKirimSubmit: () => void;
  customers: Customer[];
  chiqimOpen: boolean;
  setChiqimOpen: (open: boolean) => void;
  chiqimForm: ChiqimFormState;
  setChiqimForm: React.Dispatch<React.SetStateAction<ChiqimFormState>>;
  handleChiqimSubmit: () => void;
}

export function UsedBatteryDialogs({
  kirimOpen,
  setKirimOpen,
  kirimForm,
  setKirimForm,
  handleKirimSubmit,
  customers,
  chiqimOpen,
  setChiqimOpen,
  chiqimForm,
  setChiqimForm,
  handleChiqimSubmit,
}: UsedBatteryDialogsProps) {
  const { tr } = useLocale();
  return (
    <>
      {/* Dialog 1: Mijozdan qabul qilish (Kirim) */}
      <Dialog open={kirimOpen} onOpenChange={setKirimOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowDownLeft className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              {tr(
                "Mijozdan eski akkumulyator qabul qilish (Kirim)",
                "Приём старого аккумулятора от клиента (Приход)",
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label>
                {tr("Mijoz ismi / Telefon (Ixtiyoriy)", "Имя / Телефон клиента (необяз.)")}
              </Label>
              <Input
                placeholder={tr("Masalan: Alijon Valiyev", "Например: Алижон Валиев")}
                value={kirimForm.customerName}
                onChange={(e) => setKirimForm({ ...kirimForm, customerName: e.target.value })}
                className="mt-1"
              />
              {customers.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  <span className="text-[11px] text-muted-foreground mr-1">
                    {tr("Tezkor tanlash:", "Быстрый выбор:")}
                  </span>
                  {customers.slice(0, 4).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="text-[11px] bg-muted px-2 py-0.5 rounded-md hover:bg-accent transition-colors"
                      onClick={() => setKirimForm({ ...kirimForm, customerName: c.name })}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{tr("Akkumulyator hajm/amper", "Ёмкость АКБ")}</Label>
                <Select
                  value={kirimForm.batteryType}
                  onValueChange={(v) => setKirimForm({ ...kirimForm, batteryType: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="60 Ah">60 Ah</SelectItem>
                    <SelectItem value="75 Ah">75 Ah</SelectItem>
                    <SelectItem value="90 Ah">90 Ah</SelectItem>
                    <SelectItem value="100 Ah">100 Ah</SelectItem>
                    <SelectItem value="190 Ah">
                      {tr("190 Ah (Yuk avto)", "190 Ah (Грузовые)")}
                    </SelectItem>
                    <SelectItem value="Lom (Aralash)">
                      {tr("Lom (Aralash)", "Лом (Смешанный)")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{tr("Og'irligi (kg)", "Вес (кг)")}</Label>
                <Input
                  type="number"
                  placeholder="15"
                  value={kirimForm.weightKg || ""}
                  onChange={(e) => setKirimForm({ ...kirimForm, weightKg: +e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label>
                {tr("Tushib berilgan summa / Chegirma (so'm)", "Вычет / Скидка за сдачу (сум)")}
              </Label>
              <Input
                type="number"
                placeholder="180000"
                value={kirimForm.totalAmount || ""}
                onChange={(e) => setKirimForm({ ...kirimForm, totalAmount: +e.target.value })}
                className="mt-1"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                {tr(
                  "Eski akkumulyator evaziga mijozga yangi batareyadan chegirma qilib berilgan summa",
                  "Сумма скидки на новый аккумулятор в обмен на старый",
                )}
              </p>
            </div>

            <div>
              <Label>{tr("Izoh / Qayd (Ixtiyoriy)", "Примечание (необяз.)")}</Label>
              <Input
                placeholder={tr(
                  "Masalan: Yangi 60A batareya olganda topshirdi",
                  "Например: сдал при покупке нового 60А",
                )}
                value={kirimForm.note}
                onChange={(e) => setKirimForm({ ...kirimForm, note: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setKirimOpen(false)}>
              {tr("Bekor qilish", "Отмена")}
            </Button>
            <Button onClick={handleKirimSubmit} className="bg-emerald-600 hover:bg-emerald-700">
              {tr("Qabul qilish", "Принять")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog 2: Zavodga topshirish (Chiqim) */}
      <Dialog open={chiqimOpen} onOpenChange={setChiqimOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              {tr("Zavodga lom topshirish (Chiqim)", "Сдача лома на завод (Расход)")}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label>{tr("Zavod / Lom oluvchi nomi", "Завод / Получатель лома")}</Label>
              <Input
                placeholder={tr(
                  "Masalan: Jizzax Akkumulyator Zavodi",
                  "Например: Джизакский завод АКБ",
                )}
                value={chiqimForm.factoryName}
                onChange={(e) => setChiqimForm({ ...chiqimForm, factoryName: e.target.value })}
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{tr("Umumiy og'irlik (kg)", "Общий вес (кг)")}</Label>
                <Input
                  type="number"
                  placeholder="250"
                  value={chiqimForm.weightKg || ""}
                  onChange={(e) => setChiqimForm({ ...chiqimForm, weightKg: +e.target.value })}
                  className="mt-1"
                />
              </div>

              <div>
                <Label>{tr("1 kg narxi (so'm)", "Цена за 1 кг (сум)")}</Label>
                <Input
                  type="number"
                  placeholder="12500"
                  value={chiqimForm.pricePerKg || ""}
                  onChange={(e) => setChiqimForm({ ...chiqimForm, pricePerKg: +e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="p-3 bg-muted/60 rounded-xl flex items-center justify-between text-sm">
              <span className="text-muted-foreground font-medium">
                {tr("Jami hisoblangan summa:", "Итоговая сумма:")}
              </span>
              <span className="font-bold text-base text-primary">
                {formatSom(chiqimForm.weightKg * chiqimForm.pricePerKg)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{tr("To'lov turi", "Способ оплаты")}</Label>
                <Select
                  value={chiqimForm.paymentMethod}
                  onValueChange={(v) =>
                    setChiqimForm({
                      ...chiqimForm,
                      paymentMethod: v as "Naqd" | "Karta" | "O'tkazma" | "Qarz",
                    })
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Naqd">{tr("Naqd pul", "Наличные")}</SelectItem>
                    <SelectItem value="Karta">{tr("Bank kartasi", "Карта")}</SelectItem>
                    <SelectItem value="O'tkazma">
                      {tr("Bank o'tkazmasi", "Перечисление")}
                    </SelectItem>
                    <SelectItem value="Qarz">
                      {tr("Zavod qarzdorligi (Nasiya)", "В долг (Завод)")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{tr("To'lov holati", "Статус оплаты")}</Label>
                <Select
                  value={chiqimForm.status}
                  onValueChange={(v) =>
                    setChiqimForm({ ...chiqimForm, status: v as "To'langan" | "Kutilmoqda" })
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="To'langan">{tr("To'langan", "Оплачено")}</SelectItem>
                    <SelectItem value="Kutilmoqda">
                      {tr("Kutilmoqda (Nasiya)", "Ожидается")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>{tr("Izoh / Hujjat raqami (Ixtiyoriy)", "Примечание / № документа")}</Label>
              <Input
                placeholder={tr("Masalan: N-124 yuk xati bo'yicha", "Например: по накладной №124")}
                value={chiqimForm.note}
                onChange={(e) => setChiqimForm({ ...chiqimForm, note: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setChiqimOpen(false)}>
              {tr("Bekor qilish", "Отмена")}
            </Button>
            <Button onClick={handleChiqimSubmit}>
              {tr("Saqlash va topshirish", "Сохранить и сдать")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
