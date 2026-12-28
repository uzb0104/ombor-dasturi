import { useMemo, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Instagram,
  Loader2,
  Phone,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatSom, getSaasPlanDescription, getSaasPlanLabel, PLAN_MODULES } from "@/lib/constants";
import { useLocale, useT } from "@/lib/i18n";
import { apiSubmitDemoRequest } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { buildQrDataUrl } from "@/lib/qr-svg";
import {
  formatTelegramDisplay,
  normalizeTelegramHref,
  normalizeTelHref,
} from "@/lib/platform-contact";
import type { PlatformContactSettings, SaasPlanConfig } from "@/lib/types";

interface LandingPricingAndDemoProps {
  plans: SaasPlanConfig[];
  contact: PlatformContactSettings | null;
}

export function LandingPricingAndDemo({ plans, contact }: LandingPricingAndDemoProps) {
  const t = useT();
  const { isRu, tr } = useLocale();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [storeName, setStoreName] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("Pro");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const choosePlan = (planId: string) => {
    setSelectedPlan(planId);
    setSubmitted(false);
    document.getElementById("demo-form")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      toast.error(
        tr("Ismingiz va telefon raqamingizni kiriting", "Введите ваше имя и номер телефона"),
      );
      return;
    }
    setSubmitting(true);
    try {
      await apiSubmitDemoRequest({
        name: name.trim(),
        phone: phone.trim(),
        storeName: storeName.trim(),
        branchesCount: 1,
        plan: selectedPlan,
        note: note.trim(),
      });
      setSubmitted(true);
      toast.success(
        tr(
          "Arizangiz qabul qilindi! Tez orada siz bilan bog'lanamiz.",
          "Заявка принята! Скоро свяжемся с вами.",
        ),
      );
      setName("");
      setPhone("");
      setStoreName("");
      setNote("");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const telHref = normalizeTelHref(contact?.supportPhone);
  const tgHref = normalizeTelegramHref(contact?.supportTelegram);

  const qrCards = useMemo(
    () => [
      {
        id: "site",
        title: tr("Veb-sayt va Demo", "Сайт и Демо"),
        handle: "avtostock.vercel.app",
        subtitle: tr("Kompyuter va telefondan ochish", "Открыть с ПК и телефона"),
        href: "https://avtostock.vercel.app",
        qrSrc: buildQrDataUrl("https://avtostock.vercel.app", 120),
        icon: Globe,
        accentClass: "text-sky-600 dark:text-sky-400 bg-sky-500/10",
      },
      {
        id: "tg-channel",
        title: tr("Telegram kanal", "Telegram канал"),
        handle: "@avtostock_uz",
        subtitle: tr("Yangiliklar va foydali qo‘llanmalar", "Новости и полезные гайды"),
        href: "https://t.me/avtostock_uz",
        qrSrc: buildQrDataUrl("https://t.me/avtostock_uz", 120),
        icon: Send,
        accentClass: "text-primary bg-primary/10",
      },
      {
        id: "tg-bot",
        title: tr("Telegram bot", "Telegram бот"),
        handle: "@avtostock_app_bot",
        subtitle: tr("24/7 tezkor bog‘lanish va hisobot", "Быстрая связь и отчёты 24/7"),
        href: "https://t.me/avtostock_app_bot",
        qrSrc: buildQrDataUrl("https://t.me/avtostock_app_bot", 120),
        icon: Bot,
        accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
      },
    ],
    [tr],
  );

  return (
    <>
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {tr("Shaffof va qulay tariflar", "Прозрачные и удобные тарифы")}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            {tr(
              "Do'koningiz hajmiga mos tarifni tanlang — kerak bo'lganda istalgan vaqtda boshqasiga o'tishingiz mumkin.",
              "Выберите тариф под масштаб вашего магазина — при необходимости его можно сменить в любой момент.",
            )}
          </p>
        </div>

        <div
          className={`grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 ${
            plans.length <= 4 ? "xl:grid-cols-4" : "xl:grid-cols-5"
          }`}
        >
          {plans.map((p) => {
            const isPopular = p.id === "Pro";
            const isFree = p.monthlyPrice === 0;
            const moduleLabels = PLAN_MODULES.filter((m) => p.modules.includes(m.path));
            const cardToneClass = isPopular
              ? "border-primary ring-2 ring-primary/35 shadow-xl bg-gradient-to-b from-primary/[0.08] to-card"
              : isFree
                ? "border-emerald-500/40 bg-emerald-500/[0.04] hover:border-emerald-500/60"
                : "border-border/70 bg-card/90 hover:border-primary/40";
            return (
              <Card
                key={p.id}
                className={`p-5 rounded-2xl flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${cardToneClass}`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold">{getSaasPlanLabel(p.id, p.label, isRu)}</h3>
                    {isPopular && (
                      <Badge className="bg-primary text-primary-foreground text-[10px] gap-1">
                        <Sparkles className="h-3 w-3" />
                        {tr("Ommabop", "Популярный")}
                      </Badge>
                    )}
                    {isFree && (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px]"
                      >
                        {tr("Sinov", "Тест")}
                      </Badge>
                    )}
                  </div>

                  <div>
                    {isFree ? (
                      <>
                        <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                          {tr("Bepul", "Бесплатно")}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {tr(" / 7 kun", " / 7 дней")}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-2xl font-extrabold tabular-nums">
                          {formatSom(p.monthlyPrice)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {tr(" / oy", " / мес")}
                        </span>
                      </>
                    )}
                  </div>

                  {p.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {getSaasPlanDescription(p.id, p.description, isRu)}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <Badge variant="secondary">
                      {p.maxUsers > 0
                        ? tr(`${p.maxUsers} ta xodim`, `${p.maxUsers} сотр.`)
                        : tr("Cheksiz xodim", "Безлимит сотр.")}
                    </Badge>
                  </div>

                  <ul className="space-y-1.5 pt-2.5 border-t border-border/60 text-xs text-muted-foreground">
                    {moduleLabels.map((m) => (
                      <li key={m.path} className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{t(m.labelKey)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  type="button"
                  variant={isPopular ? "default" : "outline"}
                  onClick={() => choosePlan(p.id)}
                  className="w-full"
                >
                  {isFree
                    ? tr("7 kun bepul sinash", "Попробовать 7 дней")
                    : tr("Ushbu tarifni tanlash", "Выбрать тариф")}
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="demo-form" className="border-t border-border/60 bg-muted/20">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 space-y-8 sm:space-y-10">
          <div className="grid gap-6 sm:gap-8 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4 min-w-0">
              <Badge variant="outline" className="border-primary/30 text-primary">
                {tr("O'rnatib berish bepul · 7 kun sinov", "Бесплатная настройка · 7 дней теста")}
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {tr(
                  "Do'koningiz uchun AvtoStock ni ishga tushiramiz",
                  "Запустим AvtoStock для вашего магазина",
                )}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {tr(
                  "Telefon raqamingizni qoldiring — o'zingizning telefon, kompyuter yoki POS uskunangizda 5 daqiqada ochib beramiz va tovarlarni kiritishda yordamlashamiz.",
                  "Оставьте номер телефона — откроем доступ за 5 минут на вашем телефоне, ПК или POS-терминале и поможем загрузить товары.",
                )}
              </p>

              <Card className="p-4 rounded-xl space-y-2.5 border-border/70">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tr(
                    "To'g'ridan-to'g'ri bog'lanish va sahifalarimiz",
                    "Прямые контакты и наши страницы",
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {telHref && (
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-2 font-semibold text-foreground hover:text-primary"
                    >
                      <Phone className="h-4 w-4 text-primary" />
                      {contact?.supportPhone}
                    </a>
                  )}
                  {tgHref && !tgHref.toLowerCase().includes("avtostock_uz") && (
                    <a
                      href={tgHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 font-semibold text-primary hover:underline"
                    >
                      <Send className="h-4 w-4" />
                      {formatTelegramDisplay(contact?.supportTelegram)}
                    </a>
                  )}
                  <a
                    href="https://t.me/avtostock_uz"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 font-semibold text-primary hover:underline"
                  >
                    <Send className="h-4 w-4" />
                    Telegram: @avtostock_uz
                  </a>
                  <a
                    href="https://www.instagram.com/avtostock.uz/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 font-semibold text-pink-600 dark:text-pink-400 hover:underline"
                  >
                    <Instagram className="h-4 w-4" />
                    Instagram: @avtostock.uz
                  </a>
                </div>
                {contact?.workingHours && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    {contact.workingHours}
                  </div>
                )}
              </Card>
            </div>

            <Card className="p-5 sm:p-6 rounded-2xl border-border/80 shadow-md min-w-0">
              {submitted ? (
                <div className="py-8 text-center space-y-3">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold">
                    {tr("Arizangiz yuborildi!", "Заявка отправлена!")}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto">
                    {tr(
                      "Ma'lumotlaringiz administratorga yetkazildi. Tez orada siz bilan bog'lanamiz.",
                      "Данные переданы администратору. Мы скоро свяжемся с вами.",
                    )}
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setSubmitted(false)}>
                    {tr("Yana ariza yuborish", "Отправить ещё заявку")}
                  </Button>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                  <h3 className="font-bold text-base">
                    {tr("Ariza qoldirish", "Оставить заявку")}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">{tr("Ismingiz *", "Ваше имя *")}</Label>
                      <Input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={tr("Omonov Abbosbek", "Иван Иванов")}
                        className="mt-1 h-10 text-base sm:h-9 sm:text-sm"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">{tr("Telefon raqam *", "Номер телефона *")}</Label>
                      <Input
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+998 99 123 45 67"
                        className="mt-1 h-10 text-base sm:h-9 sm:text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <Label className="text-xs">{tr("Do'kon nomi", "Название магазина")}</Label>
                    <Input
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder={tr("Masalan: Sergeli Avto", "Например: Сергели Авто")}
                      className="mt-1 h-10 text-base sm:h-9 sm:text-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-xs">
                      {tr("Qiziqtirgan tarif", "Интересующий тариф")}
                    </Label>
                    <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                      <SelectTrigger className="mt-1 h-10 sm:h-9 text-sm sm:text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {plans.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {getSaasPlanLabel(p.id, p.label, isRu)} (
                            {p.monthlyPrice === 0
                              ? tr("Bepul · 7 kun", "Бесплатно · 7 дней")
                              : `${formatSom(p.monthlyPrice)}${tr("/oy", "/мес")}`}
                            )
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-xs">
                      {tr("Izoh (ixtiyoriy)", "Комментарий (необязательно)")}
                    </Label>
                    <Input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={tr("Savollaringiz bo'lsa yozing...", "Напишите ваши вопросы...")}
                      className="mt-1 h-10 text-base sm:h-9 sm:text-sm"
                    />
                  </div>

                  <Button type="submit" disabled={submitting} className="w-full h-10 gap-2">
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {submitting
                      ? tr("Yuborilmoqda...", "Отправка...")
                      : tr("Demo so'rash", "Запросить демо")}
                  </Button>
                </form>
              )}
            </Card>
          </div>

          <div className="space-y-3 pt-2 border-t border-border/50">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-semibold uppercase tracking-wider">
                {tr(
                  "QR kod orqali tezkor o‘tish (kamera bilan skanerlang)",
                  "Быстрый переход по QR-коду (наведите камеру)",
                )}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              {qrCards.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-3.5 rounded-2xl border border-border/70 bg-card/90 p-3.5 shadow-xs transition-all hover:border-primary/45 hover:shadow-md min-w-0"
                  >
                    <div className="shrink-0 rounded-xl bg-white p-1.5 border border-border/40 shadow-xs">
                      <img
                        src={item.qrSrc}
                        alt={`${item.title} QR`}
                        width={76}
                        height={76}
                        loading="lazy"
                        className="h-[72px] w-[72px] sm:h-[76px] sm:w-[76px] rounded-md block"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${item.accentClass}`}
                        >
                          <Icon className="h-3 w-3" />
                        </span>
                        <span className="text-xs font-bold text-foreground truncate">
                          {item.title}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-primary truncate flex items-center gap-1 group-hover:underline">
                        <span className="truncate">{item.handle}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                      </div>
                      <p className="text-[11px] leading-snug text-muted-foreground line-clamp-2">
                        {item.subtitle}
                      </p>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
