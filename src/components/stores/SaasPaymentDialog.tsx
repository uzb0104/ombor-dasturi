import { Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getSaasPlanLabel } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { SaasPaymentStatus, SaasPlanConfig, StoreTenant } from "@/lib/types";
import type { PaymentFormState } from "./stores-constants";

interface SaasPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stores: StoreTenant[];
  plansList: SaasPlanConfig[];
  plansMap: Record<string, SaasPlanConfig>;
  form: PaymentFormState;
  onChange: (form: PaymentFormState) => void;
  saving: boolean;
  onSubmit: () => void;
}

export function SaasPaymentDialog({
  open,
  onOpenChange,
  stores,
  plansList,
  plansMap,
  form,
  onChange,
  saving,
  onSubmit,
}: SaasPaymentDialogProps) {
  const { isRu, tr } = useLocale();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="h-5 w-5 text-emerald-500" />
            {tr("Obuna to'lovini qabul qilish", "Приём оплаты подписки")}
          </DialogTitle>
          <DialogDescription>
            {tr(
              "Qaysi oy uchun to'lov qilinayotganini va to'lov statusini belgilang.",
              "Укажите расчётный месяц и статус оплаты.",
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5">
          <div>
            <Label className="text-xs">{tr("Do'kon *", "Магазин *")}</Label>
            <Select
              value={form.storeId}
              onValueChange={(v) => {
                const st = stores.find((x) => x.id === v);
                const planKey = st?.plan && plansMap[st.plan] ? st.plan : form.plan;
                const unitPrice = plansMap[planKey]?.monthlyPrice || 200000;
                onChange({
                  ...form,
                  storeId: v,
                  plan: planKey,
                  amount: form.months > 0 ? unitPrice * form.months : form.amount,
                });
              }}
            >
              <SelectTrigger className="mt-1 h-9">
                <SelectValue placeholder={tr("Do'konni tanlang", "Выберите магазин")} />
              </SelectTrigger>
              <SelectContent>
                {stores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{tr("Tarif", "Тариф")}</Label>
              <Select
                value={form.plan}
                onValueChange={(v) => {
                  const preset = plansMap[v];
                  onChange({
                    ...form,
                    plan: v,
                    amount:
                      preset && form.months > 0 ? preset.monthlyPrice * form.months : form.amount,
                  });
                }}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {plansList.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {getSaasPlanLabel(p.id, p.label, isRu)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">{tr("Muddat (oy)", "Срок (мес.)")}</Label>
              <Select
                value={String(form.months)}
                onValueChange={(v) => {
                  const m = Number(v);
                  const preset = plansMap[form.plan];
                  onChange({
                    ...form,
                    months: m,
                    amount: preset && m > 0 ? preset.monthlyPrice * m : form.amount,
                  });
                }}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">{tr("1 oy", "1 мес.")}</SelectItem>
                  <SelectItem value="3">{tr("3 oy", "3 мес.")}</SelectItem>
                  <SelectItem value="6">{tr("6 oy", "6 мес.")}</SelectItem>
                  <SelectItem value="12">{tr("12 oy (1 yil)", "12 мес. (1 год)")}</SelectItem>
                  <SelectItem value="0">
                    {tr("Muddat uzaytirmasdan", "Без продления срока")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">
                {tr("To'lov summasi (so'm) *", "Сумма оплаты (сум) *")}
              </Label>
              <Input
                type="number"
                min={1}
                value={form.amount}
                onChange={(e) => onChange({ ...form, amount: Math.max(0, Number(e.target.value)) })}
                className="mt-1 h-9 font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">{tr("To'lov usuli", "Способ оплаты")}</Label>
              <Select
                value={form.paymentMethod}
                onValueChange={(v) =>
                  onChange({ ...form, paymentMethod: v as "Naqd" | "Karta" | "O'tkazma" })
                }
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Naqd">{tr("Naqd", "Наличные")}</SelectItem>
                  <SelectItem value="Karta">{tr("Karta", "Карта")}</SelectItem>
                  <SelectItem value="O'tkazma">{tr("O'tkazma", "Перевод")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{tr("To'lov sanasi", "Дата оплаты")}</Label>
              <Input
                type="date"
                value={form.paidAt}
                onChange={(e) => onChange({ ...form, paidAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">
                {tr("Qaysi oy uchun (Grafik)", "За какой месяц (График)")}
              </Label>
              <Input
                type="month"
                value={form.billingMonth}
                onChange={(e) => onChange({ ...form, billingMonth: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">{tr("To'lov statusi", "Статус оплаты")}</Label>
            <Select
              value={form.status}
              onValueChange={(v) => onChange({ ...form, status: v as SaasPaymentStatus })}
            >
              <SelectTrigger className="mt-1 h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="To'langan">
                  {tr("To'langan (to'liq to'lov)", "Оплачено (полная оплата)")}
                </SelectItem>
                <SelectItem value="Qisman">
                  {tr("Qisman to'langan", "Частично оплачено")}
                </SelectItem>
                <SelectItem value="Kutilmoqda">
                  {tr("Kutilmoqda (va'da / hisob-faktura)", "Ожидается (обещание / счёт)")}
                </SelectItem>
                <SelectItem value="Bekor qilingan">{tr("Bekor qilingan", "Отменено")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.months > 0 && (
            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <div className="text-xs font-medium">
                  {tr("Obunani avtomatik uzaytirish", "Автоматически продлить подписку")}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {form.status === "To'langan"
                    ? tr(
                        `Tugash sanasiga +${form.months} oy qo'shiladi va imtiyoz tozalanadi`,
                        `К дате окончания добавится +${form.months} мес., льгота будет снята`,
                      )
                    : tr(
                        "Faqat 'To'langan' statusida obuna muddati avtomatik uzaytiriladi",
                        "Срок подписки продлевается автоматически только при статусе «Оплачено»",
                      )}
                </div>
              </div>
              <Switch
                checked={form.extendSubscription && form.status === "To'langan"}
                disabled={form.status !== "To'langan"}
                onCheckedChange={(v) => onChange({ ...form, extendSubscription: v })}
              />
            </div>
          )}

          <div>
            <Label className="text-xs">{tr("Izoh", "Примечание")}</Label>
            <Input
              value={form.note}
              onChange={(e) => onChange({ ...form, note: e.target.value })}
              placeholder={tr(
                "Masalan: Dekabr oyi uchun naqd to'landi",
                "Например: Оплачено наличными за декабрь",
              )}
              className="mt-1 h-9"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? tr("Saqlanmoqda...", "Сохранение...") : tr("Saqlash", "Сохранить")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
