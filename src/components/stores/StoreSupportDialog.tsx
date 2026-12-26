import { useEffect, useState } from "react";
import { Clock, ExternalLink, LifeBuoy, Phone, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  apiCreateStoreTicket,
  apiGetAuthPlans,
  apiGetPlatformContact,
  apiGetStoreTickets,
} from "@/lib/api";
import { formatSom, getSaasPlanLabel } from "@/lib/constants";
import { formatApiError } from "@/lib/api-sync";
import { useLocale } from "@/lib/i18n";
import {
  EMPTY_PLATFORM_CONTACT,
  formatTelegramDisplay,
  normalizeTelegramHref,
  normalizeTelHref,
} from "@/lib/platform-contact";
import type {
  PlatformContactSettings,
  SaasPlanConfig,
  SaasTicket,
  SaasTicketCategory,
} from "@/lib/types";
import { PaymentRequisitesBox, StoreSupportContactTab } from "./StoreSupportContactTab";
import { StoreSupportHistoryTab } from "./StoreSupportHistoryTab";

interface StoreSupportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "new" | "contact" | "history";
  storeName?: string;
  storeExpiresAt?: string | null;
  prefetchedContact?: PlatformContactSettings | null;
}

export function StoreSupportDialog({
  open,
  onOpenChange,
  initialTab = "new",
  storeName,
  storeExpiresAt,
  prefetchedContact,
}: StoreSupportDialogProps) {
  const { isRu, tr } = useLocale();
  const [tab, setTab] = useState<"new" | "contact" | "history">(initialTab);
  const [tickets, setTickets] = useState<SaasTicket[]>([]);
  const [plans, setPlans] = useState<SaasPlanConfig[]>([]);
  const [contact, setContact] = useState<PlatformContactSettings>(
    prefetchedContact || EMPTY_PLATFORM_CONTACT,
  );
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [category, setCategory] = useState<SaasTicketCategory>("Savol");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (prefetchedContact) {
      setContact(prefetchedContact);
    }
  }, [prefetchedContact]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [tList, pList, cData] = await Promise.all([
          apiGetStoreTickets(),
          apiGetAuthPlans(),
          apiGetPlatformContact(),
        ]);
        if (!active) return;
        setTickets(Array.isArray(tList) ? tList : []);
        setPlans(Array.isArray(pList) ? pList : []);
        if (cData) setContact({ ...EMPTY_PLATFORM_CONTACT, ...cData });
      } catch {
        // silent fallback
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [open, initialTab]);

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim()) {
      toast.error(tr("Mavzu va murojaat matnini kiriting", "Введите тему и текст обращения"));
      return;
    }
    setSubmitting(true);
    try {
      const created = await apiCreateStoreTicket({
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      setTickets((prev) => [created, ...prev]);
      toast.success(
        tr("Murojaatingiz Super Adminga yuborildi", "Ваше обращение отправлено Супер-админу"),
      );
      setSubject("");
      setMessage("");
      setTab("history");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const selectTariffRequest = (p: SaasPlanConfig) => {
    const planName = getSaasPlanLabel(p.id, p.label, isRu);
    setCategory("Tarifni oshirish");
    setSubject(tr(`Tarifni "${planName}" rejasiga o'tkazish`, `Перевод на тариф «${planName}»`));
    setMessage(
      tr(
        `Assalomu alaykum! Do'konimiz tarifini "${planName}" (${formatSom(p.monthlyPrice)}/oy, ${
          p.maxUsers > 0 ? `${p.maxUsers} xodim` : "cheksiz xodim"
        }) rejasiga o'zgartirishni so'raymiz.`,
        `Здравствуйте! Просим перевести наш магазин на тариф «${planName}» (${formatSom(p.monthlyPrice)}/мес, ${
          p.maxUsers > 0 ? `${p.maxUsers} сотр.` : "безлимит сотр."
        }).`,
      ),
    );
    setTab("new");
  };

  const telHref = normalizeTelHref(contact.supportPhone);
  const tgHref = normalizeTelegramHref(contact.supportTelegram);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoy className="h-5 w-5 text-primary" />
            {tr("Yordam, Obuna va Murojaatlar", "Помощь, подписка и обращения")}
          </DialogTitle>
        </DialogHeader>

        {(telHref || tgHref) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 dark:bg-background/50 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              {telHref && (
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  {contact.supportPhone}
                </a>
              )}
              {tgHref && (
                <a
                  href={tgHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <Send className="h-3.5 w-3.5" />
                  {formatTelegramDisplay(contact.supportTelegram)}
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              )}
            </div>
            {contact.workingHours && (
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {contact.workingHours}
              </span>
            )}
          </div>
        )}

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "new" | "contact" | "history")}
          className="space-y-3"
        >
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="new">{tr("Yangi murojaat", "Новое обращение")}</TabsTrigger>
            <TabsTrigger value="contact">{tr("Aloqa va Obuna", "Контакты и подписка")}</TabsTrigger>
            <TabsTrigger value="history">
              {tr("Murojaatlar", "Обращения")} ({tickets.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="space-y-3.5">
            <div>
              <Label className="text-xs">{tr("Murojaat turi", "Тип обращения")}</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as SaasTicketCategory)}>
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Savol">
                    {tr("Savol / Yordam kerak", "Вопрос / Нужна помощь")}
                  </SelectItem>
                  <SelectItem value="Xatolik">
                    {tr("Texnik xatolik haqida xabar", "Сообщение о технической ошибке")}
                  </SelectItem>
                  <SelectItem value="Tarifni oshirish">
                    {tr(
                      "Tarifni oshirish / Obunani uzaytirish",
                      "Повысить тариф / Продлить подписку",
                    )}
                  </SelectItem>
                  <SelectItem value="Taklif">
                    {tr("Taklif va mulohaza", "Предложение и отзыв")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {category === "Tarifni oshirish" && plans.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  {tr(
                    "Mavjud tariflar (tanlash uchun bosing):",
                    "Доступные тарифы (нажмите для выбора):",
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {plans
                    .filter((p) => p.monthlyPrice > 0)
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectTariffRequest(p)}
                        className="rounded-lg border border-border bg-background/70 p-2.5 text-left hover:border-primary/60 transition cursor-pointer"
                      >
                        <div className="font-semibold text-xs">
                          {getSaasPlanLabel(p.id, p.label, isRu)}
                        </div>
                        <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                          {formatSom(p.monthlyPrice)}/{tr("oy", "мес")}
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {p.maxUsers > 0
                            ? tr(`${p.maxUsers} ta xodim`, `${p.maxUsers} сотр.`)
                            : tr("Cheksiz xodim", "Безлимит сотр.")}
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {category === "Tarifni oshirish" && <PaymentRequisitesBox contact={contact} compact />}

            <div>
              <Label className="text-xs">{tr("Mavzu *", "Тема *")}</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={tr("Qisqacha sarlavha...", "Краткий заголовок...")}
                className="mt-1 h-9 text-xs"
              />
            </div>

            <div>
              <Label className="text-xs">{tr("Batafsil matn *", "Подробное описание *")}</Label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={tr(
                  "Muammo, savol yoki so'rovingizni batafsil yozing...",
                  "Подробно опишите проблему, вопрос или запрос...",
                )}
                rows={4}
                className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {tr("Yopish", "Закрыть")}
              </Button>
              <Button onClick={() => void handleSubmit()} disabled={submitting} className="gap-1.5">
                <Send className="h-3.5 w-3.5" />
                {submitting ? tr("Yuborilmoqda...", "Отправка...") : tr("Yuborish", "Отправить")}
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="contact">
            <StoreSupportContactTab
              contact={contact}
              plans={plans}
              storeName={storeName}
              storeExpiresAt={storeExpiresAt}
              onSelectTariff={selectTariffRequest}
              onClose={() => onOpenChange(false)}
            />
          </TabsContent>

          <TabsContent value="history" className="space-y-2.5">
            <StoreSupportHistoryTab loading={loading} tickets={tickets} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
