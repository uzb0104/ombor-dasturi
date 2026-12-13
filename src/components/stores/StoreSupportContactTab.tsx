import { useState } from "react";
import { Calendar, Check, Clock, Copy, CreditCard, Phone, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { daysUntilExpiry, formatDate, formatSom } from "@/lib/constants";
import {
  formatTelegramDisplay,
  hasPlatformSupportContact,
  normalizeTelegramHref,
  normalizeTelHref,
} from "@/lib/platform-contact";
import type { PlatformContactSettings, SaasPlanConfig } from "@/lib/types";

export function PaymentRequisitesBox({
  contact,
  compact = false,
}: {
  contact: PlatformContactSettings;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  if (!contact.paymentCardNumber) return null;

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(contact.paymentCardNumber);
      setCopied(true);
      toast.success("Karta raqami nusxalandi");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Nusxalab bo'lmadi");
    }
  };

  return (
    <div
      className={`rounded-xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10 ${
        compact ? "p-3 space-y-1.5" : "p-3.5 space-y-2"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
          <CreditCard className="h-3.5 w-3.5" />
          Obuna to&apos;lovi uchun karta rekvizitlari
        </div>
        {contact.paymentBankName && (
          <Badge variant="outline" className="text-[10px] border-emerald-500/30">
            {contact.paymentBankName}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/80 border border-border/70 px-3 py-2">
        <div>
          <div className="font-mono font-bold text-sm tracking-wide text-foreground">
            {contact.paymentCardNumber}
          </div>
          {contact.paymentCardHolder && (
            <div className="text-[11px] text-muted-foreground">{contact.paymentCardHolder}</div>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void copyCard()}
          className="h-7 px-2.5 text-xs gap-1"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              Nusxalandi
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Nusxalash
            </>
          )}
        </Button>
      </div>

      {contact.paymentNote && (
        <p className="text-[11px] text-muted-foreground leading-relaxed">{contact.paymentNote}</p>
      )}
    </div>
  );
}

interface StoreSupportContactTabProps {
  contact: PlatformContactSettings;
  plans: SaasPlanConfig[];
  storeName?: string;
  storeExpiresAt?: string | null;
  onSelectTariff: (plan: SaasPlanConfig) => void;
  onClose: () => void;
}

export function StoreSupportContactTab({
  contact,
  plans,
  storeName,
  storeExpiresAt,
  onSelectTariff,
  onClose,
}: StoreSupportContactTabProps) {
  const telHref = normalizeTelHref(contact.supportPhone);
  const tgHref = normalizeTelegramHref(contact.supportTelegram);
  const daysLeft = storeExpiresAt ? daysUntilExpiry(storeExpiresAt) : null;

  return (
    <div className="space-y-3.5">
      {(storeName || storeExpiresAt) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/20 dark:bg-background/40 p-3 text-xs">
          <div>
            <div className="font-semibold text-foreground">{storeName || "Do'kon"}</div>
            <div className="text-muted-foreground flex items-center gap-1 mt-0.5">
              <Calendar className="h-3.5 w-3.5" />
              Obuna muddati:{" "}
              <span className="font-medium text-foreground">
                {storeExpiresAt ? formatDate(storeExpiresAt) : "Cheklanmagan"}
              </span>
            </div>
          </div>
          {daysLeft !== null && (
            <Badge
              variant="outline"
              className={
                daysLeft <= 5
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              }
            >
              {daysLeft === 0 ? "Bugun tugaydi" : `${daysLeft} kun qoldi`}
            </Badge>
          )}
        </div>
      )}

      <PaymentRequisitesBox contact={contact} />

      {hasPlatformSupportContact(contact) ? (
        <div className="rounded-xl border border-border p-3.5 space-y-2.5 text-xs">
          <div className="font-semibold text-foreground">
            Platforma qo&apos;llab-quvvatlash markazi
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {telHref && (
              <a
                href={telHref}
                className="flex items-center gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 hover:border-primary/50 transition"
              >
                <Phone className="h-4 w-4 text-primary shrink-0" />
                <div>
                  <div className="text-[10px] text-muted-foreground">Telefon</div>
                  <div className="font-semibold text-foreground">{contact.supportPhone}</div>
                </div>
              </a>
            )}
            {tgHref && (
              <a
                href={tgHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 hover:border-primary/50 transition"
              >
                <Send className="h-4 w-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] text-muted-foreground">Telegram</div>
                  <div className="font-semibold text-primary truncate">
                    {formatTelegramDisplay(contact.supportTelegram)}
                  </div>
                </div>
              </a>
            )}
          </div>
          {contact.workingHours && (
            <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Ish vaqti: {contact.workingHours}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
          Platforma aloqa ma&apos;lumotlari hali kiritilmagan. Murojaat qoldirish uchun &quot;Yangi
          murojaat&quot; bo&apos;limidan foydalaning.
        </div>
      )}

      {plans.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-foreground">
            Obuna tariflari (so&apos;rov yuborish uchun bosing):
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {plans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectTariff(p)}
                className="rounded-xl border border-border bg-muted/20 dark:bg-background/40 p-3 text-left hover:border-primary/60 transition cursor-pointer"
              >
                <div className="font-semibold text-xs">{p.label}</div>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {p.monthlyPrice === 0 ? (
                    <>
                      Bepul{" "}
                      <span className="text-[10px] font-normal text-muted-foreground">/ 7 kun</span>
                    </>
                  ) : (
                    <>
                      {formatSom(p.monthlyPrice)}
                      <span className="text-[10px] font-normal text-muted-foreground">/oy</span>
                    </>
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1">
                  {p.maxUsers > 0 ? `${p.maxUsers} ta xodim` : "Cheksiz xodim"} ·{" "}
                  {p.maxBranches ?? 1} ta filial
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Yopish
        </Button>
      </DialogFooter>
    </div>
  );
}
