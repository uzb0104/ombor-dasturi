import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Hammer,
  Layers,
  Send,
  ShieldCheck,
  Smartphone,
  Store,
  TrendingUp,
  Wallet,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/lib/i18n";

interface LandingHeroAndFeaturesProps {
  onScrollToDemo: () => void;
}

const FEATURES_UZ = [
  {
    icon: Layers,
    title: "Optom va Chakana narxlar (1 bosishda)",
    desc: "Har bir tovarga ham chakana, ham ulgurji (optom) narx belgilang — kassada bitta tugma bilan mijozga qarab almashtirib soting.",
  },
  {
    icon: FileText,
    title: "A4 Nakladnoy va Akt Sverka",
    desc: "80mm/58mm chekdan tashqari muhr va imzo joyli A4 Yuk xati hamda mijoz/ta'minotchilar bilan o'zaro hisob-kitob akti (PDF/Excel).",
  },
  {
    icon: Smartphone,
    title: "Telefon, kompyuter versiya va POS",
    desc: "Boshlash uchun qimmat apparat shart emas — telefon va kompyuterda ishlaydi. Xohlovchilar uchun chek printer va skaner ham ulanadi.",
  },
  {
    icon: Hammer,
    title: "Avto-zapchast va Qurilish mollari",
    desc: "Mashina rusumlari va eski akkumulyator bilan birga metr, kg, qop, m² birliklari hamda kasr sonli (12.5 metr) savdo to'liq ishlaydi.",
  },
  {
    icon: AlertTriangle,
    title: "Nelikvid va Ombor reviziyasi",
    desc: "14/30/60/90 kunda sotilmay yotib qolgan tovarlardagi muzlagan mablag'ni ko'ring, omborni to'xtatmasdan reviziya qiling.",
  },
  {
    icon: Calculator,
    title: "Parallel cheklar (Hold) va Smena",
    desc: "Bir mijoz o'ylanib qolganda chekni kutishga olib qo'yib ikkinchisini soting. Sotuvchilar huquqi (tannarx, o'chirish) yopiladi.",
  },
  {
    icon: Wallet,
    title: "Mijoz va Ta'minotchi qarzlari",
    desc: "Nasiya daftaridan qutuling — mijoz qarzlari, bo'lib to'lash, vozvrat hamda ta'minotchidan qarzga tovar olish tarixi aniq yuradi.",
  },
  {
    icon: FileSpreadsheet,
    title: "MoySklad va Exceldan tez ko'chish",
    desc: "MoySklad yoki Exceldagi tayyor bazangizni (qoldiq, birlik, chakana va optom narxlar bilan) bir necha soniyada import qiling.",
  },
  {
    icon: Send,
    title: "24/7 Telegram Bot nazorati",
    desc: "Uyda o'tirib ham kunlik sof foyda, kassa, qarzlar va sotuvchining shubhali o'chirish/chegirmalarini Telegramda ko'rib turing.",
  },
] as const;

const FEATURES_RU = [
  {
    icon: Layers,
    title: "Оптовые и Розничные цены (в 1 клик)",
    desc: "Задайте каждому товару розничную и оптовую цену — переключайте прямо на кассе под клиента.",
  },
  {
    icon: FileText,
    title: "А4 Накладная и Акт сверки",
    desc: "Помимо чеков 80мм/58мм формируйте А4 Накладную с полями подписи и Акт сверки в PDF/Excel.",
  },
  {
    icon: Smartphone,
    title: "Телефон, ПК-версия и POS",
    desc: "Не нужно дорогое оборудование для старта — работает на телефоне и ПК. Поддерживает принтер чеков и сканер.",
  },
  {
    icon: Hammer,
    title: "Автозапчасти и Стройматериалы",
    desc: "Марки авто и приём старых АКБ, а также единицы (м, кг, мешок, м²) и дробная продажа (12.5 м).",
  },
  {
    icon: AlertTriangle,
    title: "Неликвид и Ревизия склада",
    desc: "Отслеживайте товары без продаж за 14/30/60/90 дней и проводите инвентаризацию без остановки торговли.",
  },
  {
    icon: Calculator,
    title: "Отложенные чеки (Hold) и Смены",
    desc: "Откладывайте чек пока клиент выбирает и обслуживайте следующего. Доступ продавцов (себестоимость, удаление) закрыт.",
  },
  {
    icon: Wallet,
    title: "Долги клиентов и поставщиков",
    desc: "Избавьтесь от тетрадей — долги клиентов, частичные оплаты, возвраты и закупки в долг под полным контролем.",
  },
  {
    icon: FileSpreadsheet,
    title: "Быстрый перенос из МойСклад и Excel",
    desc: "Импортируйте готовую базу из МойСклад или Excel с остатками, единицами и ценами за пару секунд.",
  },
  {
    icon: Send,
    title: "24/7 Контроль через Telegram-бота",
    desc: "Получайте дневную прибыль, кассу, долги и уведомления об удалениях или крупных скидках в Telegram.",
  },
] as const;

const AUDIENCES_UZ = [
  {
    icon: Store,
    title: "Avto-zapchast va Aksesuarlar",
    points: [
      "Mashina rusumlari, skaner va eski akkumulyator hisobi",
      "Chakana / Optom narxlar va ustalarga A4 Nakladnoy",
      "Sotuvchini cheklash va Telegramda kunlik sof foyda",
    ],
  },
  {
    icon: Building2,
    title: "Qurilish mollari va Xo'jalik",
    points: [
      "Dona, metr, kg, m², qop, litr birliklari va kasr miqdor (0.5 kg)",
      "Santexnika, Bo'yoq, Kabel, Mix kabi tayyor toifalar",
      "Prorab va mijozlar uchun A4 Yuk xati va Akt Sverka",
    ],
  },
  {
    icon: Warehouse,
    title: "Ulgurji (Optom) omborlar va Tarmoqlar",
    points: [
      "Markaziy Bank (CBU) kursi bo'yicha avtomatik USD/UZS hisobi",
      "Yotib qolgan (Nelikvid) tovarlar va filiallar transferi",
      "MoySklad / Exceldan minglab tovarlarni tezkor ko'chirish",
    ],
  },
] as const;

const AUDIENCES_RU = [
  {
    icon: Store,
    title: "Автозапчасти и Аксессуары",
    points: [
      "Марки авто, сканер штрих-кодов и учёт старых АКБ",
      "Розничные / Оптовые цены и А4 Накладная мастерам",
      "Ограничение прав продавца и чистая прибыль в Telegram",
    ],
  },
  {
    icon: Building2,
    title: "Стройматериалы и Хозтовары",
    points: [
      "Единицы шт, м, кг, м², мешок, л и дробное кол-во (0.5 кг)",
      "Готовые категории: Сантехника, Краски, Кабели, Крепёж",
      "А4 Накладная и Акт сверки для прорабов и клиентов",
    ],
  },
  {
    icon: Warehouse,
    title: "Оптовые склады и Сети",
    points: [
      "Автоматический расчёт USD/UZS по курсу ЦБУ",
      "Контроль неликвида и перемещения между филиалами",
      "Быстрый импорт тысяч товаров из МойСклад и Excel",
    ],
  },
] as const;

export function LandingHeroAndFeatures({ onScrollToDemo }: LandingHeroAndFeaturesProps) {
  const { isRu, tr } = useLocale();
  const features = isRu ? FEATURES_RU : FEATURES_UZ;
  const audiences = isRu ? AUDIENCES_RU : AUDIENCES_UZ;

  return (
    <>
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-primary/5 via-background to-background">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
            >
              {tr(
                "Avto-zapchast · Qurilish mollari · Ulgurji va Chakana savdo",
                "Автозапчасти · Стройматериалы · Опт и Розница",
              )}
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
              {isRu ? (
                <>
                  Управляйте магазином и складом с телефона и как{" "}
                  <span className="text-primary">полноценная POS-касса</span>
                </>
              ) : (
                <>
                  Do&apos;kon va omboringizni telefonda ham,{" "}
                  <span className="text-primary">to&apos;liq POS kassa</span> sifatida ham
                  boshqaring
                </>
              )}
            </h1>

            <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
              {tr(
                "AvtoStock — avto ehtiyot qismlar, qurilish mollari va savdo do'konlari uchun yaratilgan zamonaviy tizim. Optom va chakana narxlar, A4 Nakladnoy, Akt Sverka, nelikvid tahlili va 24/7 Telegram nazorati — barchasi bitta qulay dasturda.",
                "AvtoStock — современная система для магазинов автозапчастей, стройматериалов и торговли. Опт и розница, А4 Накладные, Акт сверки, анализ неликвида и 24/7 Telegram-контроль в одном удобном решении.",
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={onScrollToDemo} className="gap-2">
                {tr("Bepul demo so'rash", "Запросить бесплатное демо")}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/login">{tr("Tizimga kirish", "Войти в систему")}</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                {tr("Optom & Chakana + A4 Nakladnoy", "Опт и Розница + А4 Накладная")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                {tr("Akt Sverka & Nelikvid tahlili", "Акт сверки и Анализ неликвида")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                {tr("24/7 Telegram nazorati", "24/7 Telegram-контроль")}
              </span>
            </div>
          </div>

          <Card className="rounded-2xl border-border/80 bg-card/90 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">
                    {tr("Jonli nazorat paneli", "Панель онлайн-контроля")}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {tr(
                      "Web · Kompyuter versiya · Android (.apk)",
                      "Web · ПК-версия · Android (.apk)",
                    )}
                  </div>
                </div>
              </div>
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-none text-[10px]">
                {tr("Real vaqtda", "Онлайн")}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <div className="text-[11px] text-muted-foreground">
                  {tr("Bugungi savdo", "Продажи сегодня")}
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums text-foreground">
                  {tr("18 450 000 so'm", "18 450 000 сум")}
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                  {tr("Chakana + Optom · Smena ochiq", "Розница + Опт · Смена открыта")}
                </div>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <div className="text-[11px] text-muted-foreground">
                  {tr("Sof foyda", "Чистая прибыль")}
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {tr("4 120 000 so'm", "4 120 000 сум")}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {tr("Valyuta: CBU avtomatik", "Валюта: ЦБУ автоматически")}
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border/70 bg-background/70 p-3 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span>{tr("Ombor, hujjatlar va tahlil", "Склад, документы и аналитика")}</span>
                <span className="text-primary">Pro &amp; Business</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">{tr("A4 & Sverka", "А4 и Сверка")}</div>
                  <div className="text-muted-foreground">
                    {tr("Nakladnoy · Akt", "Накладная · Акт")}
                  </div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">
                    {tr("Nelikvid nazorat", "Контроль неликвида")}
                  </div>
                  <div className="text-muted-foreground">
                    {tr("Yotib qolgan mol", "Залежалый товар")}
                  </div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">
                    {tr("O'lchov birlik", "Единицы учёта")}
                  </div>
                  <div className="text-muted-foreground">
                    {tr("dona · metr · qop", "шт · м · мешок")}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-900 dark:text-sky-200">
              <ShieldCheck className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>
                {tr(
                  "24/7 Telegram bot har kuni kassa, sof foyda, qarzlar va o'chirilgan sotuvlarni yuboradi.",
                  "24/7 Telegram-бот каждый день отправляет кассу, прибыль, долги и удалённые продажи.",
                )}
              </span>
            </div>
          </Card>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {tr(
              "Do'kon nazorati uchun barcha professional modullar",
              "Все профессиональные модули для контроля магазина",
            )}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            {tr(
              "Kichik do'kondan katta ulgurji bazagacha — optom narxlar, A4 hujjatlar, nelikvid tahlili va Telegram nazorati bir joyda.",
              "От небольшого магазина до оптовой базы — оптовые цены, А4 документы, анализ неликвида и Telegram-контроль в одном месте.",
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-5 rounded-2xl border-border/70 space-y-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-base">{title}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{desc}</p>
            </Card>
          ))}
        </div>
      </section>

      <section id="audience" className="border-y border-border/60 bg-muted/20">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {tr("Har qanday savdo sohasi uchun tayyor", "Готово для любой сферы торговли")}
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              {tr(
                "Avto-zapchast, qurilish mollari, aksessuar yoki ulgurji ombor — o'z sohangizga mos rejimni yoqib darrov ish boshlang.",
                "Автозапчасти, стройматериалы, аксессуары или оптовый склад — включите режим вашей сферы и сразу начинайте работу.",
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {audiences.map(({ icon: Icon, title, points }) => (
              <Card key={title} className="p-5 rounded-2xl space-y-3 border-border/70">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-sm sm:text-base">{title}</h3>
                </div>
                <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground">
                  {points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
