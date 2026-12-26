import { AlertTriangle, Edit, Send } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  formatSom,
  getSaasPlanDescription,
  getSaasPlanLabel,
  PERMISSION_MODULES,
} from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { SaasPlanConfig, StoreTenant } from "@/lib/types";

interface SaasPlansTabProps {
  plans: SaasPlanConfig[];
  stores: StoreTenant[];
  plansTableMissing: boolean;
  onOpenEditPlan: (p: SaasPlanConfig) => void;
  tgHasBot: boolean;
  tgBotUsername: string;
  tgBotToken: string;
  onTgBotTokenChange: (value: string) => void;
  tgWebhookUrl: string;
  onTgWebhookUrlChange: (value: string) => void;
  tgActiveWebhook: string;
  tgWebhookLastError: string;
  tgSuggestedWebhookUrl: string;
  savingTgPlatform: boolean;
  onSavePlatformTelegram: () => void;
  onDisablePlatformWebhook: () => void;
  t: (k: string) => string;
}

export function SaasPlansTab({
  plans,
  stores,
  plansTableMissing,
  onOpenEditPlan,
  tgHasBot,
  tgBotUsername,
  tgBotToken,
  onTgBotTokenChange,
  tgWebhookUrl,
  onTgWebhookUrlChange,
  tgActiveWebhook,
  tgWebhookLastError,
  tgSuggestedWebhookUrl,
  savingTgPlatform,
  onSavePlatformTelegram,
  onDisablePlatformWebhook,
  t,
}: SaasPlansTabProps) {
  const { isRu, tr } = useLocale();
  return (
    <div className="space-y-4">
      {plansTableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              {tr("Supabase bazasida", "В базе Supabase таблица")}{" "}
              <code className="font-mono">saas_plans</code>{" "}
              {tr(
                "jadvali topilmadi. Hozir standart qiymatlar ko'rsatilmoqda — paneldan saqlash uchun",
                "не найдена. Сейчас показаны стандартные значения — для сохранения из панели выполните",
              )}{" "}
              <code className="font-mono">backend/migrations/08_saas_support_and_plans.sql</code>{" "}
              {tr("skriptini Supabase SQL Editor'da ishga tushiring.", "в Supabase SQL Editor.")}
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((p) => {
          const storeCount = stores.filter((s) => (s.plan || "Start") === p.id).length;
          const desc = getSaasPlanDescription(p.id, p.description, isRu);
          return (
            <Card key={p.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      {getSaasPlanLabel(p.id, p.label, isRu)}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {storeCount} {tr("ta do'kon", "магазин(ов)")}
                    </p>
                  </div>
                  <Badge className="bg-primary/15 text-primary border-none text-xs px-2.5 py-0.5">
                    {p.maxUsers === 0
                      ? tr("Cheksiz xodim", "Безлимит сотр.")
                      : tr(`${p.maxUsers} ta xodim`, `${p.maxUsers} сотр.`)}{" "}
                    · {p.maxBranches ?? 1} {tr("ta filial", "филиал(ов)")}
                  </Badge>
                </div>

                <p className="text-2xl font-extrabold text-foreground tabular-nums">
                  {p.monthlyPrice === 0 ? (
                    <>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {tr("Bepul", "Бесплатно")}
                      </span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}
                        / {tr("7 kun", "7 дн.")}
                      </span>
                    </>
                  ) : (
                    <>
                      {formatSom(p.monthlyPrice)}
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}
                        / {tr("oy", "мес")}
                      </span>
                    </>
                  )}
                </p>

                {desc && <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>}

                <div className="pt-2 border-t border-border/70">
                  <p className="text-[11px] font-medium text-muted-foreground mb-2">
                    {tr(
                      `Standart modullar (${p.modules.length} ta bo'lim):`,
                      `Стандартные модули (${p.modules.length} разд.):`,
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {PERMISSION_MODULES.filter((m) => p.modules.includes(m.path)).map((m) => (
                      <Badge key={m.path} variant="secondary" className="text-[10px] font-normal">
                        {t(m.labelKey)}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full gap-1.5"
                onClick={() => onOpenEditPlan(p)}
              >
                <Edit className="h-3.5 w-3.5" />
                {tr("Tarifni tahrirlash", "Редактировать тариф")}
              </Button>
            </Card>
          );
        })}
      </div>

      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Send className="h-4 w-4 text-sky-500" />
              {tr(
                "Umumiy Platforma Telegram Boti (Business tarifi uchun)",
                "Общий Telegram-бот платформы (для тарифа Business)",
              )}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {tr(
                "@BotFather dan olingan bitta bot tokenni kiriting — barcha do'konlar 1 klik bilan shu botga ulanadi va har biri faqat o'z hisobotlarini oladi.",
                "Введите токен бота от @BotFather — все магазины подключатся в 1 клик, и каждый будет получать только свои отчёты.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tgHasBot && (
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-none text-xs w-fit">
                {tgBotUsername
                  ? `@${tgBotUsername} ${tr("faol", "активен")}`
                  : tr("Bot ulangan", "Бот подключён")}
              </Badge>
            )}
            {tgHasBot &&
              (tgActiveWebhook ? (
                <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border-none text-xs w-fit">
                  {tr("24/7 Webhook faol", "24/7 Webhook активен")}
                </Badge>
              ) : (
                <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-none text-xs w-fit">
                  {tr(
                    "Faqat lokal (dastur yoniq bo'lsa)",
                    "Только локально (пока программа запущена)",
                  )}
                </Badge>
              ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">
              {tr("Umumiy Bot Token (@BotFather)", "Общий Bot Token (@BotFather)")}
            </Label>
            <Input
              value={tgBotToken}
              onChange={(e) => onTgBotTokenChange(e.target.value)}
              placeholder="123456789:ABCdefGHIjklMNO..."
              className="mt-1 h-9 text-xs font-mono"
            />
          </div>
          <div>
            <Label className="text-xs">24/7 Backend HTTPS URL (Vercel/Render/VPS)</Label>
            <Input
              value={tgWebhookUrl}
              onChange={(e) => onTgWebhookUrlChange(e.target.value)}
              placeholder={
                tgSuggestedWebhookUrl ||
                tr("https://sizning-saytingiz.vercel.app", "https://vash-sayt.vercel.app")
              }
              className="mt-1 h-9 text-xs font-mono"
            />
            {tgActiveWebhook ? (
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 truncate">
                {tr("24/7 Faol webhook:", "24/7 Активный webhook:")} {tgActiveWebhook}
              </p>
            ) : (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                {tr(
                  "Webhook yoqilmagan — kompyuter o'chsa bot ham to'xtaydi. 24/7 ishlashi uchun saytning public",
                  "Webhook не включён — если выключить ПК, бот остановится. Для работы 24/7 сохраните публичный",
                )}{" "}
                <code className="font-mono">https://...</code>{" "}
                {tr("manzilini saqlang.", "адрес сайта.")}
              </p>
            )}
            {tgWebhookLastError && (
              <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                {tr("Telegram webhook xatosi:", "Ошибка Telegram webhook:")} {tgWebhookLastError}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {tgActiveWebhook ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDisablePlatformWebhook}
              disabled={savingTgPlatform}
              className="text-xs"
            >
              {tr("Webhook ni uzish (lokal polling)", "Отключить Webhook (локальный polling)")}
            </Button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              {tr("Avto-hisobot cron manzili:", "Адрес cron авто-отчёта:")}{" "}
              <code className="font-mono">/api/telegram/cron</code>
            </span>
          )}
          <Button
            size="sm"
            onClick={onSavePlatformTelegram}
            disabled={savingTgPlatform}
            className="gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            {savingTgPlatform
              ? tr("Tekshirilmoqda...", "Проверка...")
              : tr("Platforma botini saqlash", "Сохранить бота платформы")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
