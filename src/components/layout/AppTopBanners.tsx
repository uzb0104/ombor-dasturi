import { AlertTriangle, ArrowLeft, Eye, Megaphone, Phone, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import {
  formatTelegramDisplay,
  normalizeTelegramHref,
  normalizeTelHref,
} from "@/lib/platform-contact";
import type { PlatformContactSettings, SaasAnnouncement } from "@/lib/types";

interface AppTopBannersProps {
  isInspectingStore: boolean;
  activeStoreName: string;
  onExitInspect: () => void;
  showStoreExpiryWarning: boolean;
  storeExpiresAt?: string | null;
  storeDaysLeft: number | null;
  isStoreAdmin: boolean;
  platformContact: PlatformContactSettings | null;
  onOpenSubscriptionContact: () => void;
  onDismissExpiryWarning: () => void;
  announcements: SaasAnnouncement[];
  onDismissAnnouncement: (id: string) => void;
}

export function AppTopBanners({
  isInspectingStore,
  activeStoreName,
  onExitInspect,
  showStoreExpiryWarning,
  storeExpiresAt,
  storeDaysLeft,
  isStoreAdmin,
  platformContact,
  onOpenSubscriptionContact,
  onDismissExpiryWarning,
  announcements,
  onDismissAnnouncement,
}: AppTopBannersProps) {
  const { isRu, tr } = useLocale();
  const telHref = normalizeTelHref(platformContact?.supportPhone);
  const tgHref = normalizeTelegramHref(platformContact?.supportTelegram);

  return (
    <>
      {isInspectingStore && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="truncate">
              {isRu ? (
                <>
                  Режим проверки: Вы сейчас просматриваете магазин{" "}
                  <strong className="font-semibold">{activeStoreName}</strong>
                </>
              ) : (
                <>
                  Tekshirish rejimi: Siz hozir{" "}
                  <strong className="font-semibold">{activeStoreName}</strong> do&apos;konini
                  ko&apos;ryapsiz
                </>
              )}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs border-amber-500/40 bg-background/80 hover:bg-background shrink-0"
            onClick={onExitInspect}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {tr("Orqaga qaytish", "Назад")}
          </Button>
        </div>
      )}

      {showStoreExpiryWarning && storeExpiresAt && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {storeDaysLeft === 0 ? (
                isRu ? (
                  <>
                    Внимание! Срок подписки магазина истекает <strong>сегодня</strong> (
                    {formatDate(storeExpiresAt)}). Обратитесь к администратору, чтобы избежать
                    отключения.
                  </>
                ) : (
                  <>
                    Diqqat! Do&apos;kon obuna muddati <strong>bugun</strong> (
                    {formatDate(storeExpiresAt)}) tugaydi. Tizim uzilib qolmasligi uchun
                    administratorga murojaat qiling.
                  </>
                )
              ) : isRu ? (
                <>
                  Внимание! Срок подписки магазина истекает через{" "}
                  <strong>{storeDaysLeft} дн.</strong> ({formatDate(storeExpiresAt)}). Обратитесь к
                  администратору для продления.
                </>
              ) : (
                <>
                  Diqqat! Do&apos;kon obuna muddati <strong>{storeDaysLeft} kunda</strong> (
                  {formatDate(storeExpiresAt)}) tugaydi. Uzaytirish uchun administratorga murojaat
                  qiling.
                </>
              )}
            </span>
            {telHref && (
              <a
                href={telHref}
                className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
              >
                <Phone className="h-3 w-3" />
                {platformContact?.supportPhone}
              </a>
            )}
            {tgHref && (
              <a
                href={tgHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
              >
                <Send className="h-3 w-3" />
                {formatTelegramDisplay(platformContact?.supportTelegram)}
              </a>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isStoreAdmin && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-amber-500/40 bg-background/80 hover:bg-background"
                onClick={onOpenSubscriptionContact}
              >
                {tr("Obuna / Rekvizitlar", "Подписка / Реквизиты")}
              </Button>
            )}
            <button
              type="button"
              onClick={onDismissExpiryWarning}
              className="p-1 rounded hover:bg-amber-500/20 shrink-0"
              aria-label={tr("Ogohlantirishni yopish", "Закрыть предупреждение")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {announcements.map((ann) => {
        const styleClass =
          ann.severity === "urgent"
            ? "border-destructive/30 bg-destructive/10 text-destructive"
            : ann.severity === "warning"
              ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
              : "border-blue-500/30 bg-blue-500/10 text-blue-900 dark:text-blue-200";
        const IconComp = ann.severity === "warning" ? AlertTriangle : Megaphone;
        return (
          <div
            key={ann.id}
            className={`flex items-center justify-between gap-2 border-b px-4 py-2 text-xs ${styleClass}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <IconComp className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <strong className="font-semibold mr-1.5">{ann.title}:</strong>
                <span>{ann.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismissAnnouncement(ann.id)}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
              aria-label={tr("Xabarni yopish", "Закрыть сообщение")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </>
  );
}
