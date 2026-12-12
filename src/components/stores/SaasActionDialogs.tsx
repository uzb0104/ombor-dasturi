import { Banknote, LifeBuoy, Megaphone, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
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
import { ALL_PERMISSIONS } from "@/lib/constants";
import type {
  SaasAnnouncement,
  SaasPlanConfig,
  SaasTicket,
  SaasTicketStatus,
  StoreTenant,
} from "@/lib/types";
import {
  type AnnouncementFormState,
  type PaymentFormState,
  type PlanFormState,
} from "./stores-constants";
import { StoreModulesSelector } from "./StoreModulesSelector";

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

          <div>
            <Label className="text-xs">To&apos;lov sanasi</Label>
            <Input
              type="date"
              value={form.paidAt}
              onChange={(e) => onChange({ ...form, paidAt: e.target.value })}
              className="mt-1 h-9"
            />
          </div>

          {form.months > 0 && (
            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <div className="text-xs font-medium">Obunani avtomatik uzaytirish</div>
                <div className="text-[11px] text-muted-foreground">
                  Tugash sanasiga +{form.months} oy qo&apos;shiladi va do&apos;kon faollashadi
                </div>
              </div>
              <Switch
                checked={form.extendSubscription}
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

interface SaasAnnouncementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAnn: SaasAnnouncement | null;
  stores: StoreTenant[];
  form: AnnouncementFormState;
  onChange: (form: AnnouncementFormState) => void;
  saving: boolean;
  onSubmit: () => void;
}

export function SaasAnnouncementDialog({
  open,
  onOpenChange,
  editingAnn,
  stores,
  form,
  onChange,
  saving,
  onSubmit,
}: SaasAnnouncementDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            {editingAnn ? "E'lonni tahrirlash" : "Do'konlarga e'lon yuborish"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3.5">
          <div>
            <Label className="text-xs">Sarlavha *</Label>
            <Input
              value={form.title}
              onChange={(e) => onChange({ ...form, title: e.target.value })}
              placeholder="Masalan: Tizim yangilanishi"
              className="mt-1 h-9"
            />
          </div>

          <div>
            <Label className="text-xs">Xabar matni *</Label>
            <textarea
              value={form.message}
              onChange={(e) => onChange({ ...form, message: e.target.value })}
              placeholder="Masalan: Ertaga soat 02:00 da profilaktika ishlari olib boriladi..."
              rows={3}
              className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Qabul qiluvchi</Label>
              <Select
                value={form.targetStoreId}
                onValueChange={(v) => onChange({ ...form, targetStoreId: v })}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha do&apos;konlar</SelectItem>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Muhimlik darajasi</Label>
              <Select
                value={form.severity}
                onValueChange={(v) =>
                  onChange({ ...form, severity: v as "info" | "warning" | "urgent" })
                }
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Oddiy ma&apos;lumot</SelectItem>
                  <SelectItem value="warning">Ogohlantirish</SelectItem>
                  <SelectItem value="urgent">Shoshilinch</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-xs">Amal qilish muddati (ixtiyoriy)</Label>
            <Input
              type="date"
              value={form.expiresAt}
              onChange={(e) => onChange({ ...form, expiresAt: e.target.value })}
              className="mt-1 h-9"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? "Saqlanmoqda..." : editingAnn ? "Saqlash" : "Yuborish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface SaasTicketReplyDialogProps {
  ticket: SaasTicket | null;
  onClose: () => void;
  statusInput: SaasTicketStatus;
  onStatusChange: (status: SaasTicketStatus) => void;
  replyInput: string;
  onReplyChange: (reply: string) => void;
  saving: boolean;
  onSubmit: () => void;
}

export function SaasTicketReplyDialog({
  ticket,
  onClose,
  statusInput,
  onStatusChange,
  replyInput,
  onReplyChange,
  saving,
  onSubmit,
}: SaasTicketReplyDialogProps) {
  return (
    <Dialog
      open={Boolean(ticket)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoy className="h-5 w-5 text-sky-500" />
            Murojaatga javob berish
          </DialogTitle>
        </DialogHeader>

        {ticket && (
          <div className="space-y-3.5">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {ticket.storeName} · {ticket.userName}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {ticket.category}
                </Badge>
              </div>
              <p className="font-medium text-foreground pt-1">{ticket.subject}</p>
              <p className="text-muted-foreground whitespace-pre-wrap">{ticket.message}</p>
            </div>

            <div>
              <Label className="text-xs">Holat</Label>
              <Select
                value={statusInput}
                onValueChange={(v) => onStatusChange(v as SaasTicketStatus)}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Kutilmoqda">Kutilmoqda</SelectItem>
                  <SelectItem value="Jarayonda">Jarayonda</SelectItem>
                  <SelectItem value="Hal qilindi">Hal qilindi</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Super Admin javobi</Label>
              <textarea
                rows={4}
                value={replyInput}
                onChange={(e) => onReplyChange(e.target.value)}
                placeholder="Do'kon admini ko'radigan javob matnini yozing..."
                className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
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

interface SaasPlanEditDialogProps {
  plan: SaasPlanConfig | null;
  onClose: () => void;
  form: PlanFormState;
  onChange: (form: PlanFormState) => void;
  saving: boolean;
  onSubmit: () => void;
  t: (k: string) => string;
}

export function SaasPlanEditDialog({
  plan,
  onClose,
  form,
  onChange,
  saving,
  onSubmit,
  t,
}: SaasPlanEditDialogProps) {
  return (
    <Dialog
      open={Boolean(plan)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-violet-500" />
            Tarifni tahrirlash: {plan?.id}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Nomi *</Label>
              <Input
                value={form.label}
                onChange={(e) => onChange({ ...form, label: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Oylik narx (so&apos;m)</Label>
              <Input
                type="number"
                min={0}
                value={form.monthlyPrice}
                onChange={(e) => onChange({ ...form, monthlyPrice: Number(e.target.value) || 0 })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Xodim limiti (0 = cheksiz)</Label>
              <Input
                type="number"
                min={0}
                value={form.maxUsers}
                onChange={(e) => onChange({ ...form, maxUsers: Number(e.target.value) || 0 })}
                className="mt-1 h-9"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Tarif tavsifi</Label>
            <Input
              value={form.description}
              onChange={(e) => onChange({ ...form, description: e.target.value })}
              placeholder="Qisqacha tarif haqida..."
              className="mt-1 h-9"
            />
          </div>

          <StoreModulesSelector
            value={form.modules}
            onChange={(next) =>
              onChange({
                ...form,
                modules: next ?? [...ALL_PERMISSIONS],
              })
            }
            t={t}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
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
