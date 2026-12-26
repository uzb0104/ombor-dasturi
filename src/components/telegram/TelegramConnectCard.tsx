import {
  Send,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  ExternalLink,
  Unlink,
  Link2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/lib/i18n";
import type { TelegramConfig, TelegramPlatformInfo } from "@/lib/types";

interface TelegramConnectCardProps {
  config: TelegramConfig;
  setConfig: (next: TelegramConfig) => void;
  platformBot: TelegramPlatformInfo;
  isConnected: boolean;
  tableMissing: boolean;
  connecting: boolean;
  checkingConnect: boolean;
  waitingConnect: boolean;
  deepLink: string | null;
  connectCode: string;
  saving: boolean;
  testing: boolean;
  onStartOneClickConnect: () => void;
  onCheckConnectNow: () => void;
  onDisconnect: () => void;
  onSave: () => void;
  onTest: () => void;
}

export function TelegramConnectCard({
  config,
  setConfig,
  platformBot,
  isConnected,
  tableMissing,
  connecting,
  checkingConnect,
  waitingConnect,
  deepLink,
  connectCode,
  saving,
  testing,
  onStartOneClickConnect,
  onCheckConnectNow,
  onDisconnect,
  onSave,
  onTest,
}: TelegramConnectCardProps) {
  const { isRu, tr } = useLocale();
  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Send className="h-4 w-4 text-sky-500" />
            {tr("Telegram ulanishi", "Подключение Telegram")}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {platformBot.hasPlatformBot && platformBot.botUsername
              ? isRu
                ? `Через общего бота (@${platformBot.botUsername}) будут приходить данные только вашего магазина`
                : `Umumiy bot (@${platformBot.botUsername}) orqali faqat sizning do'kon ma'lumotlaringiz keladi`
              : tr(
                  "Botga ulaning va faqat o'z do'koningiz hisobotlarini oling",
                  "Подключитесь к боту и получайте отчёты только по вашему магазину",
                )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="tg-enabled" className="text-xs">
            {tr("Faol", "Активен")}
          </Label>
          <Switch
            id="tg-enabled"
            checked={config.enabled}
            onCheckedChange={(v) => setConfig({ ...config, enabled: v })}
          />
        </div>
      </div>

      {isConnected ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-none text-xs">
                {tr("Telegram ulangan", "Telegram подключён")}
              </Badge>
              <p className="text-sm font-semibold text-foreground pt-1">
                {config.chatLabel || `Chat ID: ${config.chatId}`}
              </p>
              <p className="text-[11px] font-mono text-muted-foreground">
                Chat ID: {config.chatId}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-destructive border-destructive/30"
              onClick={onDisconnect}
            >
              <Unlink className="h-3.5 w-3.5" />
              {tr("Uzish", "Отключить")}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {tr("Bot ichida", "Внутри бота отправьте")}{" "}
            <code className="font-mono font-semibold">/hisobot</code>,{" "}
            <code className="font-mono font-semibold">/ombor</code> {tr("yoki", "или")}{" "}
            <code className="font-mono font-semibold">/qarzlar</code>{" "}
            {tr(
              "yuborib istalgan paytda ma'lumot olishingiz mumkin.",
              ", чтобы получить сводку в любой момент.",
            )}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          {!platformBot.hasPlatformBot ? (
            <div className="text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {tr(
                  "Umumiy Telegram bot hali Super Admin panelida sozlanmagan. Super Adminga murojaat qiling.",
                  "Общий Telegram-бот ещё не настроен в панели Super Admin. Обратитесь к суперадмину.",
                )}
              </span>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {isRu ? (
                  <>
                    Нажмите кнопку — откроется Telegram. После нажатия <b>Start</b> бот{" "}
                    <b>@{platformBot.botUsername || "bot"}</b> автоматически привяжется только к
                    этому магазину.
                  </>
                ) : (
                  <>
                    Tugmani bosing — Telegram ochiladi va <b>Start</b> tugmasini bossangiz,{" "}
                    <b>@{platformBot.botUsername || "bot"}</b> avtomatik ravishda faqat shu
                    do&apos;konga ulanadi (yoki Telegram&apos;da
                    to&apos;g&apos;ridan-to&apos;g&apos;ri botga kirib /start bosing).
                  </>
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={onStartOneClickConnect}
                  disabled={connecting || tableMissing}
                  className="gap-1.5"
                >
                  <Link2 className="h-4 w-4" />
                  {connecting
                    ? tr("Tayyorlanmoqda...", "Подготовка...")
                    : tr("Telegram'da botni ulash", "Подключить бота в Telegram")}
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                </Button>

                {waitingConnect && (
                  <Button
                    variant="outline"
                    onClick={onCheckConnectNow}
                    disabled={checkingConnect}
                    className="gap-1.5"
                  >
                    <RefreshCw className={`h-4 w-4 ${checkingConnect ? "animate-spin" : ""}`} />
                    {tr("Ulanishni tekshirish", "Проверить подключение")}
                  </Button>
                )}
              </div>

              {waitingConnect && connectCode && (
                <div className="text-[11px] text-sky-700 dark:text-sky-300 bg-sky-500/10 rounded-lg p-2.5 space-y-1">
                  <p>
                    {isRu ? (
                      <>
                        Ожидание нажатия <b>Start</b> в Telegram...
                      </>
                    ) : (
                      <>
                        Telegram&apos;da <b>Start</b> bosilishi kutilmoqda...
                      </>
                    )}
                  </p>
                  {deepLink && (
                    <a
                      href={deepLink}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-mono break-all"
                    >
                      {deepLink}
                    </a>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button onClick={onSave} disabled={saving} className="gap-1.5">
          <CheckCircle2 className="h-4 w-4" />
          {saving
            ? tr("Saqlanmoqda...", "Сохранение...")
            : tr("Sozlamalarni saqlash", "Сохранить настройки")}
        </Button>
        <Button
          variant="outline"
          onClick={onTest}
          disabled={testing || !isConnected}
          className="gap-1.5"
        >
          <Sparkles className="h-4 w-4 text-sky-500" />
          {testing
            ? tr("Yuborilmoqda...", "Отправка...")
            : tr("Test xabar yuborish", "Отправить тест")}
        </Button>
      </div>
    </Card>
  );
}
