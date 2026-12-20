import { useEffect, useState } from "react";
import { BellRing, CheckCircle2, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { storesApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { formatDate } from "@/lib/constants";
import type { SaasExpiryReminderStore } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

function daysBadge(daysLeft: number) {
  if (daysLeft < 0) {
    return (
      <Badge variant="destructive" className="text-[11px]">
        {Math.abs(daysLeft)} kun o&apos;tgan
      </Badge>
    );
  }
  if (daysLeft === 0) {
    return (
      <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border-none text-[11px]">
        Bugun tugaydi
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-none text-[11px]">
      {daysLeft} kun qoldi
    </Badge>
  );
}

export function SaasExpiryReminderCard() {
  const [enabled, setEnabled] = useState(true);
  const [days, setDays] = useState(3);
  const [stores, setStores] = useState<SaasExpiryReminderStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const load = async (daysParam?: number) => {
    setLoading(true);
    try {
      const res = await storesApi.getExpiryReminders(daysParam);
      setEnabled(res.enabled);
      setDays(res.days);
      setStores(res.stores || []);
    } catch {
      // silent if offline/unmounted
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const safeDays = Math.max(1, Math.min(30, Number(days) || 3));
      const res = await storesApi.updateExpiryReminders({ enabled, days: safeDays });
      setEnabled(res.enabled);
      setDays(res.days);
      setStores(res.stores || []);
      toast.success("Obuna Telegram eslatma sozlamasi saqlandi");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSend = async (storeId?: string) => {
    setSendingId(storeId || "ALL");
    try {
      const res = await storesApi.sendExpiryReminders(storeId);
      if (res.sentCount > 0) {
        toast.success(`${res.sentCount} ta do'kon egasiga Telegram eslatma yuborildi!`);
      } else {
        const firstSkip = res.skipped?.[0]?.reason;
        toast.info(
          firstSkip
            ? `Yuborilmadi: ${firstSkip}`
            : "Yuborish uchun Telegram ulangan yaqin muddatli do'kon topilmadi",
        );
      }
      await load(days);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSendingId(null);
    }
  };

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <BellRing className="h-4 w-4 text-amber-500" />
            Obuna tugashi bo&apos;yicha Telegram eslatmasi (Glavni admin)
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Obuna tugashiga belgilangan kun qolganda do&apos;kon egasining Telegram&apos;iga
            avtomatik ogohlantirish va karta rekvizitlari boradi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5">
            <Label htmlFor="expiry-rem-switch" className="text-xs">
              Avto-eslatma
            </Label>
            <Switch id="expiry-rem-switch" checked={enabled} onCheckedChange={setEnabled} />
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              min={1}
              max={30}
              value={days}
              onChange={(e) => setDays(Number(e.target.value) || 3)}
              className="w-16 h-8 text-xs text-center"
            />
            <span className="text-xs text-muted-foreground">kun oldin</span>
          </div>
          <Button size="sm" variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </Button>
          <Button
            size="sm"
            onClick={() => void handleSend()}
            disabled={sendingId !== null || stores.every((s) => !s.hasTelegram || s.remindedToday)}
            className="gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            {sendingId === "ALL" ? "Yuborilmoqda..." : "Barchasiga yuborish"}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-4 text-xs text-muted-foreground flex items-center gap-2">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Yuklanmoqda...
        </div>
      ) : stores.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-4 py-4 text-xs text-muted-foreground flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          Yaqin {days} kun ichida muddati tugaydigan faol do&apos;kon hozircha yo&apos;q.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {stores.map((s) => (
            <div
              key={s.storeId}
              className="flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-2.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold truncate">{s.storeName}</span>
                  {daysBadge(s.daysLeft)}
                  <Badge variant="outline" className="text-[10px]">
                    {s.plan}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  Tugash: {formatDate(s.expiresAt)}
                  {s.ownerName ? ` · ${s.ownerName}` : ""}
                  {s.hasTelegram ? ` · TG: ${s.chatLabel || "ulangan"}` : " · Telegram ulanmagan"}
                </p>
              </div>
              <Button
                size="sm"
                variant={s.remindedToday ? "ghost" : "outline"}
                disabled={!s.hasTelegram || sendingId !== null}
                onClick={() => void handleSend(s.storeId)}
                className="shrink-0 h-8 text-xs gap-1"
              >
                <Send className="h-3 w-3" />
                {sendingId === s.storeId ? "..." : s.remindedToday ? "Qayta yuborish" : "Yuborish"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
