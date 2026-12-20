import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  CreditCard,
  Headset,
  Loader2,
  Phone,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { storesApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import {
  EMPTY_PLATFORM_CONTACT,
  formatTelegramDisplay,
  hasPlatformSupportContact,
  normalizeTelegramHref,
} from "@/lib/platform-contact";
import type { PlatformContactSettings as PlatformContactType } from "@/lib/types";
import { formatDateTime } from "@/lib/constants";

export function PlatformContactSettings() {
  const [form, setForm] = useState<PlatformContactType>(EMPTY_PLATFORM_CONTACT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await storesApi.getPlatformContact();
        if (!active) return;
        setForm({ ...EMPTY_PLATFORM_CONTACT, ...(res.contact || {}) });
        setTableMissing(Boolean(res.tableMissing));
      } catch (err) {
        if (active) toast.error(formatApiError(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await storesApi.updatePlatformContact({
        supportPhone: form.supportPhone.trim(),
        supportTelegram: form.supportTelegram.trim(),
        workingHours: form.workingHours.trim(),
        paymentCardNumber: form.paymentCardNumber.trim(),
        paymentCardHolder: form.paymentCardHolder.trim(),
        paymentBankName: form.paymentBankName.trim(),
        paymentNote: form.paymentNote.trim(),
      });
      setForm({ ...EMPTY_PLATFORM_CONTACT, ...(res.contact || {}) });
      setTableMissing(Boolean(res.tableMissing));
      toast.success("Platforma aloqa va to'lov rekvizitlari saqlandi");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const previewTgHref = normalizeTelegramHref(form.supportTelegram);

  if (loading) {
    return (
      <Card className="p-8 rounded-xl max-w-4xl flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Yuklanmoqda...
      </Card>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl">
      {tableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/10">
          <div className="flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              Supabase bazasida <code className="font-mono">saas_platform_settings</code> jadvali
              topilmadi. Saqlash ishlashi uchun{" "}
              <code className="font-mono">backend/migrations/14_platform_contact_settings.sql</code>{" "}
              skriptini Supabase SQL Editor&apos;da ishga tushiring.
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <Card className="p-4 sm:p-5 rounded-xl space-y-3.5 border-border/60 shadow-xs">
          <div className="flex items-center gap-2">
            <Headset className="h-4 w-4 text-primary" />
            <h3 className="font-semibold text-sm">Qo&apos;llab-quvvatlash aloqasi</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Ushbu telefon va Telegram havola barcha do&apos;konlarning Yordam, obuna ogohlantirishi
            hamda kirish oynalarida ko&apos;rinadi.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="plat-phone" className="text-xs flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
              Qo&apos;llab-quvvatlash telefoni
            </Label>
            <Input
              id="plat-phone"
              value={form.supportPhone}
              onChange={(e) => setForm((p) => ({ ...p, supportPhone: e.target.value }))}
              placeholder="+998 90 123 45 67"
              className="h-9 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plat-telegram" className="text-xs flex items-center gap-1.5">
              <Send className="h-3.5 w-3.5 text-muted-foreground" />
              Telegram username yoki havola
            </Label>
            <Input
              id="plat-telegram"
              value={form.supportTelegram}
              onChange={(e) => setForm((p) => ({ ...p, supportTelegram: e.target.value }))}
              placeholder="@avtostock_support yoki https://t.me/avtostock_support"
              className="h-9 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plat-hours" className="text-xs flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              Ish vaqti (ixtiyoriy)
            </Label>
            <Input
              id="plat-hours"
              value={form.workingHours}
              onChange={(e) => setForm((p) => ({ ...p, workingHours: e.target.value }))}
              placeholder="Dushanba–Shanba, 09:00 – 20:00"
              className="h-9 text-sm"
            />
          </div>
        </Card>

        <Card className="p-4 sm:p-5 rounded-xl space-y-3.5 border-border/60 shadow-xs">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-semibold text-sm">Obuna to&apos;lovi karta / rekvizitlari</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Do&apos;kon adminlari obunani uzaytirish yoki tarifni oshirishda shu kartaga
            o&apos;tkazma qiladi.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="plat-card" className="text-xs">
              Karta raqami
            </Label>
            <Input
              id="plat-card"
              value={form.paymentCardNumber}
              onChange={(e) => setForm((p) => ({ ...p, paymentCardNumber: e.target.value }))}
              placeholder="8600 0000 0000 0000"
              className="h-9 text-sm font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plat-holder" className="text-xs">
                Karta egasi (F.I.Sh.)
              </Label>
              <Input
                id="plat-holder"
                value={form.paymentCardHolder}
                onChange={(e) => setForm((p) => ({ ...p, paymentCardHolder: e.target.value }))}
                placeholder="ABBOSOV A."
                className="h-9 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plat-bank" className="text-xs">
                Bank / To&apos;lov tizimi
              </Label>
              <Input
                id="plat-bank"
                value={form.paymentBankName}
                onChange={(e) => setForm((p) => ({ ...p, paymentBankName: e.target.value }))}
                placeholder="Uzcard / Humo · Click"
                className="h-9 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plat-note" className="text-xs">
              To&apos;lov bo&apos;yicha eslatma / izoh
            </Label>
            <textarea
              id="plat-note"
              rows={3}
              value={form.paymentNote}
              onChange={(e) => setForm((p) => ({ ...p, paymentNote: e.target.value }))}
              placeholder="To'lov chekini Telegram orqali yuboring — obuna 5 daqiqada uzaytiriladi."
              className="w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5 rounded-xl border-border/60 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Do&apos;konlarda ko&apos;rinishi (Oldindan ko&apos;rish)
            </h4>
            {form.updatedAt && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Oxirgi yangilanish: {formatDateTime(form.updatedAt)}
                {form.updatedBy ? ` · ${form.updatedBy}` : ""}
              </p>
            )}
          </div>
          <Button size="sm" onClick={() => void handleSave()} disabled={saving} className="gap-1.5">
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </Button>
        </div>

        {!hasPlatformSupportContact(form) ? (
          <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
            Hozircha ma&apos;lumot kiritilmagan. Yuqoridagi maydonlarni to&apos;ldirib saqlang.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-border bg-muted/20 dark:bg-background/40 p-3.5 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-foreground">Qo&apos;llab-quvvatlash</div>
              {form.supportPhone && (
                <div className="flex items-center gap-1.5 text-foreground">
                  <Phone className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="font-medium">{form.supportPhone}</span>
                </div>
              )}
              {previewTgHref && (
                <div className="flex items-center gap-1.5 text-primary">
                  <Send className="h-3.5 w-3.5 shrink-0" />
                  <span>{formatTelegramDisplay(form.supportTelegram)}</span>
                </div>
              )}
              {form.workingHours && (
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{form.workingHours}</span>
                </div>
              )}
            </div>

            {form.paymentCardNumber && (
              <div className="space-y-1">
                <div className="font-semibold text-foreground">Obuna to&apos;lovi</div>
                <div className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-400">
                  {form.paymentCardNumber}
                </div>
                {(form.paymentCardHolder || form.paymentBankName) && (
                  <div className="text-muted-foreground">
                    {[form.paymentCardHolder, form.paymentBankName].filter(Boolean).join(" · ")}
                  </div>
                )}
                {form.paymentNote && <p className="text-muted-foreground">{form.paymentNote}</p>}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
