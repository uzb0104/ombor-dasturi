import { useState } from "react";
import {
  Send,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  Sparkles,
  RefreshCw,
  ExternalLink,
  Unlink,
  Link2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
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
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showToken, setShowToken] = useState(false);

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Send className="h-4 w-4 text-sky-500" />
            Telegram ulanishi
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {platformBot.hasPlatformBot && platformBot.botUsername
              ? `Umumiy bot (@${platformBot.botUsername}) orqali faqat sizning do'kon ma'lumotlaringiz keladi`
              : "Botga ulaning va faqat o'z do'koningiz hisobotlarini oling"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="tg-enabled" className="text-xs">
            Faol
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
                Telegram ulangan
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
              Uzish
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Bot ichida <code className="font-mono font-semibold">/hisobot</code>,{" "}
            <code className="font-mono font-semibold">/ombor</code> yoki{" "}
            <code className="font-mono font-semibold">/qarzlar</code> yuborib istalgan paytda
            ma&apos;lumot olishingiz mumkin.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          {!platformBot.hasPlatformBot ? (
            <div className="text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Umumiy Telegram bot hali Super Admin panelida sozlanmagan. Hozircha pastdagi
                &quot;Qo&apos;lda sozlash&quot; orqali shaxsiy bot ulashingiz mumkin.
              </span>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Tugmani bosing — Telegram ochiladi va <b>Start</b> tugmasini bossangiz,{" "}
                <b>@{platformBot.botUsername || "bot"}</b> avtomatik ravishda faqat shu
                do&apos;konga ulanadi (yoki Telegram&apos;da to&apos;g&apos;ridan-to&apos;g&apos;ri
                botga kirib /start bosing).
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={onStartOneClickConnect}
                  disabled={connecting || tableMissing}
                  className="gap-1.5"
                >
                  <Link2 className="h-4 w-4" />
                  {connecting ? "Tayyorlanmoqda..." : "Telegram'da botni ulash"}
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
                    Ulanishni tekshirish
                  </Button>
                )}
              </div>

              {waitingConnect && connectCode && (
                <div className="text-[11px] text-sky-700 dark:text-sky-300 bg-sky-500/10 rounded-lg p-2.5 space-y-1">
                  <p>
                    Telegram&apos;da <b>Start</b> bosilishi kutilmoqda...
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

      {/* Qo'lda / Shaxsiy bot token (ixtiyoriy) */}
      <div className="border-t border-border/70 pt-3">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center justify-between w-full text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <span>Qo&apos;lda Chat ID yoki shaxsiy bot ulash (ixtiyoriy)</span>
          {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showAdvanced && (
          <div className="space-y-3 mt-3">
            <div>
              <Label className="text-xs">Chat ID</Label>
              <Input
                value={config.chatId}
                onChange={(e) => setConfig({ ...config, chatId: e.target.value })}
                placeholder="Masalan: 123456789 yoki -1001234567890"
                className="mt-1 h-9 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">
                Shaxsiy Bot Token (bo&apos;sh qolsa umumiy bot ishlaydi)
              </Label>
              <div className="relative mt-1">
                <Input
                  type={showToken ? "text" : "password"}
                  value={config.botToken}
                  onChange={(e) => setConfig({ ...config, botToken: e.target.value })}
                  placeholder={
                    config.hasBotToken
                      ? "Saqlangan shaxsiy token"
                      : "Bo'sh qoldiring (umumiy bot uchun)"
                  }
                  className="pr-10 h-9 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <Button onClick={onSave} disabled={saving} className="gap-1.5">
          <CheckCircle2 className="h-4 w-4" />
          {saving ? "Saqlanmoqda..." : "Sozlamalarni saqlash"}
        </Button>
        <Button
          variant="outline"
          onClick={onTest}
          disabled={testing || !isConnected}
          className="gap-1.5"
        >
          <Sparkles className="h-4 w-4 text-sky-500" />
          {testing ? "Yuborilmoqda..." : "Test xabar yuborish"}
        </Button>
      </div>
    </Card>
  );
}
