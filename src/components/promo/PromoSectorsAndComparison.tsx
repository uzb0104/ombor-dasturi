import { Building2, Car, Check, Layers, Package, Store, Warehouse, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/lib/i18n";

const SECTORS_UZ = [
  {
    icon: Car,
    title: "Avto-zapchast & Servis",
    desc: "Cobalt, Gentra, Damas va inomarka detallari, rasm qo'shish, usta qarzlari va eski akkumulyator qabuli.",
  },
  {
    icon: Building2,
    title: "Qurilish mollari bazasi",
    desc: "Sement, armatura, kafel, laminat, bo'yoq — metr, kg, qop, m² birliklari va kasr sonli (12.5 m) savdo.",
  },
  {
    icon: Layers,
    title: "Santexnika & Elektr jihozlari",
    desc: "Kabel, quvur, rozetka, avtomatlar, prorablar bilan A4 Yuk xati (Nakladnoy) va Akt Sverka hisobi.",
  },
  {
    icon: Package,
    title: "Aksessuar & Kichik do'konlar",
    desc: "Soddalashtirilgan Mini rejim, ortiqcha menyularsiz tezkor kassa va minimal oylik xarajat.",
  },
  {
    icon: Warehouse,
    title: "Ulgurji (Optom) omborlar",
    desc: "Optom/Chakana narxlar, ta'minotchi qarzlari, viloyatlar kesimida kirim narx tahlili va Nelikvid nazorati.",
  },
  {
    icon: Store,
    title: "Filialli savdo tarmoqlari",
    desc: "Har bir filialda alohida qoldiq, kassa smenasi, sotuvchi KPI foizi va filiallararo tovar ko'chirish.",
  },
] as const;

const SECTORS_RU = [
  {
    icon: Car,
    title: "Автозапчасти и Сервис",
    desc: "Детали на Cobalt, Gentra, Damas и иномарки, фото товаров, долги мастеров и приём старых АКБ.",
  },
  {
    icon: Building2,
    title: "База стройматериалов",
    desc: "Цемент, арматура, кафель, ламинат, краски — метр, кг, мешок, м² и дробная продажа (12.5 м).",
  },
  {
    icon: Layers,
    title: "Сантехника и Электрика",
    desc: "Кабель, трубы, розетки, автоматы, А4 Накладная и Акт сверки для прорабов и объектов.",
  },
  {
    icon: Package,
    title: "Аксессуары и Малые магазины",
    desc: "Упрощённый Мини-режим без лишних разделов, быстрая касса и минимальная ежемесячная оплата.",
  },
  {
    icon: Warehouse,
    title: "Оптовые склады",
    desc: "Оптовые и розничные цены, долги поставщикам, анализ закупок по регионам и контроль неликвида.",
  },
  {
    icon: Store,
    title: "Сети магазинов с филиалами",
    desc: "Отдельные остатки по каждому филиалу, смены кассы, KPI продавцов и перемещения между складами.",
  },
] as const;

const COMPARISON_ROWS_UZ = [
  {
    feature: "O'rganish va ishga tushirish",
    excel: "Qo'lda jadval tuzish, xato ko'p",
    heavy: "Murakkab, 1-2 hafta o'rganish",
    avtostock: "1 soatda tayyor, juda oson",
  },
  {
    feature: "Telefonda to'liq ishlash",
    excel: "Juda noqulay",
    heavy: "Asosan kompyuterda",
    avtostock: "Telefon + Kompyuterda to'liq",
  },
  {
    feature: "Qurilish & Avto moslashuv",
    excel: "Alohida moslash kerak",
    heavy: "Umumiy, soha bo'limlari yo'q",
    avtostock: "3 ta soha rejimi + kasr birlik",
  },
  {
    feature: "24/7 Telegram nazorati",
    excel: "Yo'q",
    heavy: "Qo'shimcha pullik modul",
    avtostock: "Bepul o'rnatilgan + signal",
  },
  {
    feature: "Xprinter chek & A4 Nakladnoy",
    excel: "Qo'lda tayyorlanadi",
    heavy: "Sozlash qiyin",
    avtostock: "80/58mm + A4 Akt Sverka tayyor",
  },
  {
    feature: "Anti-o'g'rilik va sotuvchi nazorati",
    excel: "Tekshirib bo'lmaydi",
    heavy: "Qisman",
    avtostock: "Tan narx yopiq + o'chirish auditi",
  },
] as const;

const COMPARISON_ROWS_RU = [
  {
    feature: "Обучение и запуск",
    excel: "Ручные таблицы, много ошибок",
    heavy: "Сложно, обучение 1–2 недели",
    avtostock: "Готово за 1 час, очень просто",
  },
  {
    feature: "Полноценная работа с телефона",
    excel: "Крайне неудобно",
    heavy: "В основном только на ПК",
    avtostock: "Полная работа на телефоне и ПК",
  },
  {
    feature: "Адаптация под Строй и Авто",
    excel: "Нужно дорабатывать вручную",
    heavy: "Шаблонно, нет отраслевых настроек",
    avtostock: "3 отраслевых режима + дробный учёт",
  },
  {
    feature: "24/7 Telegram-контроль",
    excel: "Нет",
    heavy: "Дополнительный платный модуль",
    avtostock: "Встроено бесплатно + сигналы",
  },
  {
    feature: "Чек Xprinter и А4 Накладная",
    excel: "Составляется вручную",
    heavy: "Сложная настройка",
    avtostock: "80/58мм + А4 Акт сверки сразу готовы",
  },
  {
    feature: "Контроль продавцов и анти-кража",
    excel: "Невозможно отследить",
    heavy: "Частично",
    avtostock: "Закуп скрыт + аудит удалений",
  },
] as const;

const SECTOR_ACCENTS = [
  "bg-sky-500/12 text-sky-500 ring-1 ring-sky-500/20",
  "bg-amber-500/12 text-amber-500 ring-1 ring-amber-500/20",
  "bg-cyan-500/12 text-cyan-500 ring-1 ring-cyan-500/20",
  "bg-violet-500/12 text-violet-500 ring-1 ring-violet-500/20",
  "bg-emerald-500/12 text-emerald-500 ring-1 ring-emerald-500/20",
  "bg-indigo-500/12 text-indigo-500 ring-1 ring-indigo-500/20",
] as const;

export function PromoSectorsSection() {
  const { isRu, tr } = useLocale();
  const sectors = isRu ? SECTORS_RU : SECTORS_UZ;

  return (
    <section id="promo-sectors" className="border-y border-border/60 bg-muted/20 py-10 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-8 sm:mb-10">
          <Badge
            variant="outline"
            className="border-primary/30 bg-primary/5 text-primary whitespace-normal text-center"
          >
            {tr("Har bir soha uchun moslashtirilgan", "Настроено под каждую сферу")}
          </Badge>
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {tr("Qaysi do'konlarga to‘liq tushadi?", "Для каких магазинов подходит идеально?")}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            {tr(
              "Do‘koningiz turini tanlaganingizda dastur o‘zi sizning sohangizga moslashadi — ortiqcha bo‘limlar ko‘rinmaydi.",
              "При выборе типа магазина система сама адаптируется под вашу отрасль — лишние разделы скрываются.",
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sectors.map((s, idx) => {
            const Icon = s.icon;
            const accent = SECTOR_ACCENTS[idx % SECTOR_ACCENTS.length];
            return (
              <Card
                key={s.title}
                className="group relative overflow-hidden p-5 rounded-2xl border-border/70 bg-card/90 hover:-translate-y-1 hover:border-primary/45 hover:shadow-lg transition-all duration-200 space-y-3"
              >
                <div
                  className={`grid h-11 w-11 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-base text-foreground">{s.title}</h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PromoComparisonSection() {
  const { isRu, tr } = useLocale();
  const rows = isRu ? COMPARISON_ROWS_RU : COMPARISON_ROWS_UZ;

  return (
    <section id="promo-compare" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-2xl text-center space-y-2 mb-8">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {tr(
            "Nega tadbirkorlar AvtoStock'ga o‘tishmoqda?",
            "Почему предприниматели переходят на AvtoStock?",
          )}
        </h2>
        <p className="text-sm text-muted-foreground sm:text-base">
          {tr(
            "Daftar, Excel va murakkab dasturlar bilan oddiy taqqoslash.",
            "Наглядное сравнение с тетрадью, Excel и громоздкими программами.",
          )}
        </p>
      </div>

      <div className="md:hidden space-y-3">
        {rows.map((row) => (
          <Card key={row.feature} className="p-4 rounded-2xl border-border/80 space-y-2.5">
            <div className="font-bold text-sm text-foreground">{row.feature}</div>
            <div className="grid gap-1.5 text-xs">
              <div className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-2 text-muted-foreground">
                <span className="shrink-0 font-medium">
                  {tr("Daftar / Excel:", "Тетрадь / Excel:")}
                </span>
                <span className="inline-flex items-center gap-1 text-right">
                  <X className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                  {row.excel}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-2 text-muted-foreground">
                <span className="shrink-0 font-medium">
                  {tr("Og'ir dasturlar:", "Тяжёлые программы:")}
                </span>
                <span className="text-right">{row.heavy}</span>
              </div>
              <div className="flex items-start justify-between gap-2 rounded-lg bg-primary/10 border border-primary/25 px-2.5 py-2 font-semibold text-foreground">
                <span className="shrink-0 text-primary font-extrabold">AvtoStock:</span>
                <span className="inline-flex items-center gap-1 text-right">
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  {row.avtostock}
                </span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="hidden md:block rounded-2xl border-border/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-muted/60 border-b border-border/70">
              <tr>
                <th className="p-3.5 font-bold">{tr("Imkoniyat", "Функция")}</th>
                <th className="p-3.5 font-semibold text-muted-foreground">
                  {tr("Daftar / Excel", "Тетрадь / Excel")}
                </th>
                <th className="p-3.5 font-semibold text-muted-foreground">
                  {tr("Og'ir dasturlar", "Тяжёлые программы")}
                </th>
                <th className="p-3.5 font-extrabold text-primary bg-primary/5">AvtoStock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {rows.map((row) => (
                <tr key={row.feature} className="hover:bg-muted/20">
                  <td className="p-3.5 font-semibold text-foreground">{row.feature}</td>
                  <td className="p-3.5 text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <X className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                      {row.excel}
                    </span>
                  </td>
                  <td className="p-3.5 text-muted-foreground">{row.heavy}</td>
                  <td className="p-3.5 font-semibold text-foreground bg-primary/5">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                      {row.avtostock}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}

export function PromoSectorsAndComparison() {
  return (
    <>
      <PromoSectorsSection />
      <PromoComparisonSection />
    </>
  );
}
