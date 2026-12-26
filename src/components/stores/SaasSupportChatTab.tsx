import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCheck,
  Lock,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Store,
  Trash2,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { storesApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { getDateLocale, tr as translate, useLocale } from "@/lib/i18n";
import type { TelegramSupportMessage, TelegramSupportThread } from "@/lib/types";
import { SupportChatStickerPicker } from "./SupportChatStickerPicker";

function isStandaloneSticker(raw: string): boolean {
  const trimmed = String(raw || "").trim();
  if (!trimmed || trimmed.length > 12) return false;
  return /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)$/u.test(
    trimmed,
  );
}

function formatShortTime(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const locale = getDateLocale();
  if (sameDay) {
    return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" });
}

function ChatPhotoAttachment({ fileId }: { fileId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    storesApi
      .fetchSupportPhotoUrl(fileId)
      .then((nextUrl) => {
        if (!active) {
          if (nextUrl) URL.revokeObjectURL(nextUrl);
          return;
        }
        if (nextUrl) {
          objectUrl = nextUrl;
          setUrl(nextUrl);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId]);

  if (failed) {
    return (
      <div className="mb-1.5 rounded-lg border border-border/50 bg-background/40 px-2.5 py-1.5 text-[11px] opacity-80">
        {translate("Rasmni yuklab bo'lmadi", "Не удалось загрузить фото")}
      </div>
    );
  }
  if (!url) {
    return <div className="mb-1.5 h-32 w-48 animate-pulse rounded-lg bg-background/40" />;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block mb-1.5">
      <img
        src={url}
        alt={translate("Telegram skrinshot", "Скриншот из Telegram")}
        className="max-h-64 w-auto rounded-xl border border-black/10 object-contain"
      />
    </a>
  );
}

interface SaasSupportChatTabProps {
  confirm: (opts: {
    title: string;
    description: string;
    destructive?: boolean;
    confirmText?: string;
  }) => Promise<boolean>;
}

export function SaasSupportChatTab({ confirm }: SaasSupportChatTabProps) {
  const { tr } = useLocale();
  const [threads, setThreads] = useState<TelegramSupportThread[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TelegramSupportMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "unread" | "open">("all");
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async (silent = false) => {
    if (!silent) setLoadingThreads(true);
    try {
      const res = await storesApi.getSupportThreads();
      setThreads(Array.isArray(res.threads) ? res.threads : []);
      setTableMissing(Boolean(res.tableMissing));
    } catch (err) {
      if (!silent) toast.error(formatApiError(err));
    } finally {
      if (!silent) setLoadingThreads(false);
    }
  }, []);

  const loadMessages = useCallback(async (chatId: string, silent = false) => {
    if (!silent) setLoadingMessages(true);
    try {
      const res = await storesApi.getSupportMessages(chatId);
      setMessages(Array.isArray(res.messages) ? res.messages : []);
      setThreads((prev) =>
        prev.map((t) =>
          t.chatId === chatId ? { ...t, ...(res.thread || {}), unreadCount: 0 } : t,
        ),
      );
    } catch (err) {
      if (!silent) toast.error(formatApiError(err));
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (!selectedChatId) {
      setMessages([]);
      return;
    }
    void loadMessages(selectedChatId);
  }, [selectedChatId, loadMessages]);

  useEffect(() => {
    const timer = setInterval(() => {
      void loadThreads(true);
      if (selectedChatId) void loadMessages(selectedChatId, true);
    }, 8000);
    return () => clearInterval(timer);
  }, [loadThreads, loadMessages, selectedChatId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedChatId]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterMode === "unread" && t.unreadCount <= 0) return false;
      if (filterMode === "open" && t.status !== "open") return false;
      if (!q) return true;
      return (
        t.chatLabel.toLowerCase().includes(q) ||
        t.storeName.toLowerCase().includes(q) ||
        (t.username || "").toLowerCase().includes(q) ||
        t.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [threads, search, filterMode]);

  const activeThread = useMemo(
    () => threads.find((t) => t.chatId === selectedChatId) || null,
    [threads, selectedChatId],
  );

  const totalUnread = useMemo(
    () => threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0),
    [threads],
  );

  const sendTextOrSticker = async (rawText: string, clearComposer = true) => {
    if (!selectedChatId || sending) return;
    const text = rawText.trim();
    if (!text) return;
    setSending(true);
    try {
      const res = await storesApi.replySupportThread(selectedChatId, text);
      if (clearComposer) setReplyText("");
      setMessages((prev) => [...prev, res.message]);
      setThreads((prev) =>
        prev
          .map((t) => (t.chatId === selectedChatId ? res.thread : t))
          .sort((a, b) => String(b.lastMessageAt).localeCompare(String(a.lastMessageAt))),
      );
      if (!res.delivered) {
        toast.warning(
          res.deliveryError ||
            tr("Saqlandi, lekin Telegramga yuborilmadi", "Сохранено, но не доставлено в Telegram"),
        );
      }
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSending(false);
    }
  };

  const handleSendReply = () => sendTextOrSticker(replyText, true);

  const handleToggleStatus = async () => {
    if (!activeThread) return;
    const next = activeThread.status === "open" ? "closed" : "open";
    try {
      const res = await storesApi.updateSupportThreadStatus(activeThread.chatId, next);
      setThreads((prev) => prev.map((t) => (t.chatId === activeThread.chatId ? res.thread : t)));
      toast.success(
        next === "closed"
          ? tr("Suhbat yopildi", "Диалог закрыт")
          : tr("Suhbat qayta ochildi", "Диалог открыт снова"),
      );
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleDeleteThread = async () => {
    if (!activeThread) return;
    const ok = await confirm({
      title: tr("Suhbatni o'chirish", "Удалить диалог"),
      description: tr(
        `${activeThread.chatLabel || activeThread.chatId} bilan barcha chat xabarlari o'chiriladi.`,
        `Все сообщения переписки с ${activeThread.chatLabel || activeThread.chatId} будут удалены.`,
      ),
      destructive: true,
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!ok) return;
    try {
      await storesApi.deleteSupportThread(activeThread.chatId);
      setThreads((prev) => prev.filter((t) => t.chatId !== activeThread.chatId));
      setSelectedChatId(null);
      toast.success(tr("Suhbat o'chirildi", "Диалог удалён"));
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div className="space-y-3">
      {tableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              {tr("Supabase bazasida", "В базе Supabase таблица")}{" "}
              <code className="font-mono">telegram_support_threads</code>{" "}
              {tr("jadvali topilmadi.", "не найдена.")}{" "}
              <code className="font-mono">backend/migrations/25_telegram_support_chat.sql</code>{" "}
              {tr(
                "faylini Supabase SQL Editor'da ishga tushiring.",
                "выполните в Supabase SQL Editor.",
              )}
            </div>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden border-border/70">
        <div className="grid lg:grid-cols-[340px_1fr] h-[calc(100dvh-235px)] min-h-[520px]">
          {/* Left pane: Telegram-style chat list */}
          <div
            className={`border-r border-border flex flex-col min-h-0 bg-muted/15 ${
              selectedChatId ? "hidden lg:flex" : "flex"
            }`}
          >
            <div className="p-3 border-b border-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <MessageCircle className="h-4 w-4 text-primary" />
                  <span>{tr("Bot murojaatlari", "Обращения в боте")}</span>
                  {totalUnread > 0 && (
                    <Badge className="h-5 px-1.5 text-[10px]">{totalUnread}</Badge>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => void loadThreads()}
                  title={tr("Yangilash", "Обновить")}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingThreads ? "animate-spin" : ""}`} />
                </Button>
              </div>

              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tr(
                    "Do'kon, ism yoki xabar qidirish...",
                    "Поиск магазина, имени или сообщения...",
                  )}
                  className="h-8 pl-8 text-xs bg-background"
                />
              </div>

              <div className="flex items-center gap-1">
                {(
                  [
                    { key: "all", label: tr("Barchasi", "Все") },
                    { key: "unread", label: tr("O'qilmagan", "Непрочитанные") },
                    { key: "open", label: tr("Ochiq", "Открытые") },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilterMode(item.key)}
                    className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition cursor-pointer ${
                      filterMode === item.key
                        ? "bg-primary text-primary-foreground"
                        : "bg-background/70 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border/50">
              {filteredThreads.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground space-y-1.5">
                  <MessageCircle className="h-8 w-8 mx-auto opacity-30" />
                  <p>
                    {tr(
                      "Hozircha Telegram botdan murojaat kelmagan.",
                      "Обращений из Telegram-бота пока не поступало.",
                    )}
                  </p>
                </div>
              ) : (
                filteredThreads.map((t) => {
                  const active = t.chatId === selectedChatId;
                  const displayName = t.chatLabel || t.storeName || t.chatId;
                  const initial = displayName.trim().charAt(0).toUpperCase() || "T";
                  return (
                    <button
                      key={t.chatId}
                      type="button"
                      onClick={() => setSelectedChatId(t.chatId)}
                      className={`w-full text-left p-3 flex items-start gap-2.5 transition cursor-pointer ${
                        active ? "bg-primary/12 border-l-2 border-l-primary" : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="relative shrink-0 grid h-10 w-10 place-items-center rounded-full bg-primary/15 text-primary font-bold text-sm">
                        {initial}
                        {t.status === "open" && (
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-foreground truncate">
                            {displayName}
                          </span>
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            {formatShortTime(t.lastMessageAt)}
                          </span>
                        </div>
                        {t.storeName && (
                          <div className="flex items-center gap-1 text-[10px] font-medium text-primary truncate">
                            <Store className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{t.storeName}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] text-muted-foreground truncate">
                            {t.lastSender === "admin" ? tr("Siz: ", "Вы: ") : ""}
                            {t.lastMessage || "..."}
                          </p>
                          {t.unreadCount > 0 && (
                            <span className="shrink-0 grid h-4 min-w-4 px-1 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                              {t.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right pane: Active Telegram conversation */}
          <div
            className={`flex flex-col min-h-0 bg-background ${
              selectedChatId ? "flex" : "hidden lg:flex"
            }`}
          >
            {!activeThread ? (
              <div className="flex-1 grid place-items-center p-6 text-center text-muted-foreground">
                <div className="max-w-xs space-y-2">
                  <MessageCircle className="h-12 w-12 mx-auto opacity-25" />
                  <div className="text-sm font-semibold text-foreground">
                    {tr("Suhbatni tanlang", "Выберите диалог")}
                  </div>
                  <p className="text-xs">
                    {tr(
                      "Botdagi «Adminga murojaat» tugmasi orqali kelgan savollarga shu yerdan javob yozsangiz, xabar to'g'ridan-to'g'ri mijozning Telegram'iga boradi.",
                      "Если ответить здесь на вопросы из кнопки «Связаться с админом» в боте, сообщение придёт клиенту прямо в Telegram.",
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2 bg-card/70">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 lg:hidden shrink-0"
                      onClick={() => setSelectedChatId(null)}
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold truncate">
                          {activeThread.chatLabel || activeThread.chatId}
                        </span>
                        <Badge
                          variant={activeThread.status === "open" ? "secondary" : "outline"}
                          className="text-[10px]"
                        >
                          {activeThread.status === "open"
                            ? tr("Ochiq", "Открыт")
                            : tr("Yopilgan", "Закрыт")}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {[
                          activeThread.storeName,
                          activeThread.username,
                          `ID: ${activeThread.chatId}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs gap-1"
                      onClick={() => void handleToggleStatus()}
                    >
                      {activeThread.status === "open" ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">{tr("Yopish", "Закрыть")}</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">
                            {tr("Qayta ochish", "Открыть снова")}
                          </span>
                        </>
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => void handleDeleteThread()}
                      title={tr("Suhbatni o'chirish", "Удалить диалог")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-muted/10">
                  {loadingMessages ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      {tr("Xabarlar yuklanmoqda...", "Загрузка сообщений...")}
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      {tr("Xabarlar topilmadi.", "Сообщения не найдены.")}
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isAdmin = m.senderType === "admin";
                      const isStickerOnly = !m.photoFileId && isStandaloneSticker(m.text);
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isAdmin ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 text-xs ${
                              isStickerOnly
                                ? "bg-transparent shadow-none px-1.5 py-1 text-foreground"
                                : isAdmin
                                  ? "bg-primary text-primary-foreground rounded-br-sm shadow-xs"
                                  : "bg-card border border-border/80 text-foreground rounded-bl-sm shadow-xs"
                            }`}
                          >
                            {!isStickerOnly && (
                              <div
                                className={`text-[10px] font-semibold mb-0.5 ${
                                  isAdmin ? "text-primary-foreground/80" : "text-primary"
                                }`}
                              >
                                {isAdmin
                                  ? `${m.senderName || "SuperAdmin"} (${tr("Siz", "Вы")})`
                                  : m.senderName || activeThread.chatLabel}
                              </div>
                            )}
                            {m.photoFileId && <ChatPhotoAttachment fileId={m.photoFileId} />}
                            {m.text &&
                              (isStickerOnly ? (
                                <div className="text-5xl leading-tight select-none py-0.5">
                                  {m.text}
                                </div>
                              ) : (
                                <p className="whitespace-pre-wrap break-words leading-relaxed">
                                  {m.text}
                                </p>
                              ))}
                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                isStickerOnly
                                  ? "text-muted-foreground"
                                  : isAdmin
                                    ? "text-primary-foreground/75"
                                    : "text-muted-foreground"
                              }`}
                            >
                              <span>{formatShortTime(m.createdAt)}</span>
                              {isAdmin && <CheckCheck className="h-3 w-3" />}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                <div className="p-3 border-t border-border bg-card/80 flex items-end gap-2">
                  <SupportChatStickerPicker
                    disabled={sending}
                    onSendSticker={(emoji) => void sendTextOrSticker(emoji, false)}
                    onInsertText={(snippet) =>
                      setReplyText((prev) =>
                        prev && !prev.endsWith(" ") && snippet.length > 2
                          ? `${prev} ${snippet}`
                          : `${prev}${snippet}`,
                      )
                    }
                  />
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendReply();
                      }
                    }}
                    placeholder={tr(
                      "Javob yozing... (Enter — Telegramga yuborish, Shift+Enter — yangi qator)",
                      "Напишите ответ... (Enter — отправить в Telegram, Shift+Enter — новая строка)",
                    )}
                    className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  />
                  <Button
                    type="button"
                    onClick={() => void handleSendReply()}
                    disabled={sending || !replyText.trim()}
                    className="h-10 px-4 rounded-xl gap-1.5 shrink-0"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">{tr("Yuborish", "Отправить")}</span>
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
