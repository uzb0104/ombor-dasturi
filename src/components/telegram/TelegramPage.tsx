import { useEffect, useRef, useState } from "react";
import { AlertTriangle, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui-kit";
import { telegramApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { useLocale } from "@/lib/i18n";
import type { TelegramConfig, TelegramLog, TelegramPlatformInfo } from "@/lib/types";
import { TelegramAlertsCard } from "./TelegramAlertsCard";
import { TelegramConnectCard } from "./TelegramConnectCard";
import { TelegramLogsCard } from "./TelegramLogsCard";

const EMPTY_CONFIG: TelegramConfig = {
  botToken: "",
  hasBotToken: false,
  chatId: "",
  chatLabel: "",
  connectCode: "",
  enabled: false,
  dailyReportEnabled: true,
  dailyReportHour: 21,
  alertOnSaleDelete: true,
  alertOnReturn: true,
  alertOnBigDiscount: true,
  bigDiscountPercent: 15,
  alertOnProductDelete: true,
  alertOnAnyDelete: true,
  alertOnBranchActions: true,
  alertOnOperations: false,
  alertOnEverySale: false,
  lastDailyReportDate: "",
};

export function TelegramPage() {
  const { tr } = useLocale();
  const [config, setConfig] = useState<TelegramConfig>(EMPTY_CONFIG);
  const [platformBot, setPlatformBot] = useState<TelegramPlatformInfo>({
    hasPlatformBot: false,
    botUsername: "",
    botName: "",
  });
  const [logs, setLogs] = useState<TelegramLog[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingDaily, setSendingDaily] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [checkingConnect, setCheckingConnect] = useState(false);
  const [waitingConnect, setWaitingConnect] = useState(false);
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [connectCode, setConnectCode] = useState<string>("");
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await telegramApi.getConfig();
      setConfig(res.config || EMPTY_CONFIG);
      setLogs(res.logs || []);
      setTableMissing(Boolean(res.tableMissing));
      if (res.platformBot) setPlatformBot(res.platformBot);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!waitingConnect || config.chatId) {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }
    pollTimerRef.current = setInterval(() => {
      void telegramApi
        .checkConnect()
        .then((res) => {
          if (res.connected) {
            setConfig(res.config);
            setWaitingConnect(false);
            setDeepLink(null);
            toast.success(
              tr("Telegram bot muvaffaqiyatli ulandi!", "Telegram бот успешно подключён!"),
            );
            void loadData();
          }
        })
        .catch(() => undefined);
    }, 3000);
    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [waitingConnect, config.chatId, tr]);

  const handleStartOneClickConnect = async () => {
    setConnecting(true);
    try {
      const res = await telegramApi.generateConnectLink();
      setConnectCode(res.connectCode);
      setDeepLink(res.deepLink);
      setWaitingConnect(true);
      if (res.deepLink) {
        window.open(res.deepLink, "_blank", "noopener,noreferrer");
        toast.info(
          tr(
            "Telegram ochildi — botda 'Start' tugmasini bosing!",
            "Telegram открыт — нажмите «Start» в боте!",
          ),
        );
      } else {
        toast.warning(
          tr(
            "Umumiy bot token hali Super Admin panelida kiritilmagan",
            "Токен общего бота ещё не задан в панели Super Admin",
          ),
        );
      }
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setConnecting(false);
    }
  };

  const handleCheckConnectNow = async () => {
    setCheckingConnect(true);
    try {
      const res = await telegramApi.checkConnect();
      if (res.connected) {
        setConfig(res.config);
        setWaitingConnect(false);
        setDeepLink(null);
        toast.success(tr("Telegram muvaffaqiyatli ulandi!", "Telegram успешно подключён!"));
        void loadData();
      } else {
        toast.info(
          tr(
            "Hali Telegram'da Start bosilmadi. Botni ochib Start tugmasini bosing.",
            "В Telegram ещё не нажали Start. Откройте бот и нажмите Start.",
          ),
        );
      }
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setCheckingConnect(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      const res = await telegramApi.disconnect();
      setConfig(res.config);
      setWaitingConnect(false);
      setDeepLink(null);
      toast.success(tr("Telegram chat uzildi", "Telegram-чат отключён"));
      void loadData();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await telegramApi.updateConfig({
        botToken: config.botToken,
        chatId: config.chatId,
        enabled: config.enabled,
        dailyReportEnabled: config.dailyReportEnabled,
        dailyReportHour: Number(config.dailyReportHour) || 21,
        alertOnSaleDelete: config.alertOnSaleDelete,
        alertOnReturn: config.alertOnReturn,
        alertOnBigDiscount: config.alertOnBigDiscount,
        bigDiscountPercent: Math.max(1, Math.min(100, Number(config.bigDiscountPercent) || 15)),
        alertOnProductDelete: config.alertOnProductDelete,
        alertOnAnyDelete: config.alertOnAnyDelete ?? true,
        alertOnBranchActions: config.alertOnBranchActions ?? true,
        alertOnOperations: config.alertOnOperations ?? false,
        alertOnEverySale: config.alertOnEverySale ?? false,
      });
      setConfig(res.config);
      toast.success(tr("Telegram sozlamalari saqlandi", "Настройки Telegram сохранены"));
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      await telegramApi.test({ botToken: config.botToken, chatId: config.chatId });
      toast.success(tr("Test xabar Telegram'ga yuborildi!", "Тестовое сообщение отправлено!"));
      void loadData();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setTesting(false);
    }
  };

  const handleSendDaily = async () => {
    setSendingDaily(true);
    try {
      const res = await telegramApi.sendDaily();
      setPreviewHtml(res.preview || "");
      toast.success(
        tr("Bugungi hisobot Telegram'ga yuborildi!", "Сегодняшний отчёт отправлен в Telegram!"),
      );
      void loadData();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSendingDaily(false);
    }
  };

  const isConnected = Boolean(config.chatId && config.chatId.trim());

  return (
    <div className="space-y-5">
      <PageHeader
        title={tr("Telegram Bot hisoboti (Business)", "Отчёты Telegram-бота (Бизнес)")}
        subtitle={tr(
          "Do'koningizga tegishli kunlik kassa, foyda hisobotlari va shubhali amallar haqida tezkor xabarlar",
          "Ежедневные отчёты по кассе и прибыли вашего магазина и мгновенные уведомления",
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => void loadData()}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {tr("Yangilash", "Обновить")}
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => void handleSendDaily()}
              disabled={sendingDaily || tableMissing || !isConnected}
            >
              <Send className="h-4 w-4" />
              {sendingDaily
                ? tr("Yuborilmoqda...", "Отправка...")
                : tr("Bugungi hisobotni yuborish", "Отправить отчёт за сегодня")}
            </Button>
          </div>
        }
      />

      {tableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              {tr("Supabase bazasida", "В базе Supabase не найдена таблица")}{" "}
              <code className="font-mono">telegram_configs</code> {tr("jadvali topilmadi.", ".")}{" "}
              <code className="font-mono">10_returns_and_telegram.sql</code> {tr("va", "и")}{" "}
              <code className="font-mono">11_telegram_shared_bot.sql</code>{" "}
              {tr("skriptlarini ishga tushiring.", "скрипты выполните.")}
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TelegramConnectCard
          config={config}
          setConfig={setConfig}
          platformBot={platformBot}
          isConnected={isConnected}
          tableMissing={tableMissing}
          connecting={connecting}
          checkingConnect={checkingConnect}
          waitingConnect={waitingConnect}
          deepLink={deepLink}
          connectCode={connectCode}
          saving={saving}
          testing={testing}
          onStartOneClickConnect={() => void handleStartOneClickConnect()}
          onCheckConnectNow={() => void handleCheckConnectNow()}
          onDisconnect={() => void handleDisconnect()}
          onSave={() => void handleSave()}
          onTest={() => void handleTest()}
        />
        <TelegramAlertsCard config={config} setConfig={setConfig} />
      </div>

      <TelegramLogsCard logs={logs} previewHtml={previewHtml} />
    </div>
  );
}
