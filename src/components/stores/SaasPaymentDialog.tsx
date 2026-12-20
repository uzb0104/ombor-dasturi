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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="h-5 w-5 text-emerald-500" />
            Obuna to&apos;lovini qabul qilish
          </DialogTitle>
          <DialogDescription>
            Qaysi oy uchun to&apos;lov qilinayotganini va to&apos;lov statusini belgilang.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5">
          <div>
            <Label className="text-xs">Do&apos;kon *</Label>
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
                <SelectValue placeholder="Do'konni tanlang" />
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
              <Label className="text-xs">Tarif</Label>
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
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Muddat (oy)</Label>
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
                  <SelectItem value="1">1 oy</SelectItem>
                  <SelectItem value="3">3 oy</SelectItem>
                  <SelectItem value="6">6 oy</SelectItem>
                  <SelectItem value="12">12 oy (1 yil)</SelectItem>
                  <SelectItem value="0">Muddat uzaytirmasdan</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">To&apos;lov summasi (so&apos;m) *</Label>
              <Input
                type="number"
                min={1}
                value={form.amount}
                onChange={(e) => onChange({ ...form, amount: Math.max(0, Number(e.target.value)) })}
                className="mt-1 h-9 font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">To&apos;lov usuli</Label>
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
                  <SelectItem value="Naqd">Naqd</SelectItem>
                  <SelectItem value="Karta">Karta</SelectItem>
                  <SelectItem value="O'tkazma">O&apos;tkazma</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">To&apos;lov sanasi</Label>
              <Input
                type="date"
                value={form.paidAt}
                onChange={(e) => onChange({ ...form, paidAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Qaysi oy uchun (Grafik)</Label>
              <Input
                type="month"
                value={form.billingMonth}
                onChange={(e) => onChange({ ...form, billingMonth: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">To&apos;lov statusi</Label>
            <Select
              value={form.status}
              onValueChange={(v) => onChange({ ...form, status: v as SaasPaymentStatus })}
            >
              <SelectTrigger className="mt-1 h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="To'langan">To&apos;langan (to&apos;liq to&apos;lov)</SelectItem>
                <SelectItem value="Qisman">Qisman to&apos;langan</SelectItem>
                <SelectItem value="Kutilmoqda">Kutilmoqda (va&apos;da / hisob-faktura)</SelectItem>
                <SelectItem value="Bekor qilingan">Bekor qilingan</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.months > 0 && (
            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <div className="text-xs font-medium">Obunani avtomatik uzaytirish</div>
                <div className="text-[11px] text-muted-foreground">
                  {form.status === "To'langan"
                    ? `Tugash sanasiga +${form.months} oy qo'shiladi va imtiyoz tozalanadi`
                    : "Faqat 'To'langan' statusida obuna muddati avtomatik uzaytiriladi"}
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
            <Label className="text-xs">Izoh</Label>
            <Input
              value={form.note}
              onChange={(e) => onChange({ ...form, note: e.target.value })}
              placeholder="Masalan: Dekabr oyi uchun naqd to'landi"
              className="mt-1 h-9"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
