import { useState } from "react";
import {
  Bot,
  FileText,
  Monitor,
  Printer,
  ShoppingCart,
  Smartphone,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/lib/i18n";

type ShowcaseTab = "pos" | "telegram" | "docs" | "devices";

export function PromoShowcaseSection() {
  const [tab, setTab] = useState<ShowcaseTab>("pos");
  const { isRu, tr } = useLocale();

  const cardsBottom = isRu
    ? [
        {
          icon: TrendingUp,
          title: "Курс доллара ЦБУ автоматически",
          desc: "Цены товаров в валюте автоматически пересчитываются в сумы по курсу Центрального Банка.",
        },
        {
          icon: Printer,
          title: "Редактор чека как в Word",
          desc: "Настройте заголовок чека, QR-код, номер телефона и текст гарантии под свой магазин.",
        },
        {
          icon: ShieldCheck,
          title: "Импорт из Excel / МойСклад",
          desc: "Загрузим тысячи ваших товаров в базу за несколько минут.",
        },
      ]
    : [
        {
          icon: TrendingUp,
          title: "CBU Dollar kursi avtomatik",
          desc: "Valyutadagi tovarlar narxi Markaziy Bank kursi bo'yicha so'mda avtomatik yangilanadi.",
        },
        {
          icon: Printer,
          title: "Word uslubida chek muharriri",
          desc: "Chek sarlavhasi, QR kod, telefon raqam va kafolat matnini o'zingiz moslaysiz.",
        },
        {
          icon: ShieldCheck,
          title: "Excel / MoySklad importi",
          desc: "Minglab eski tovarlaringizni bir necha daqiqada bazaga yuklab beramiz.",
        },
      ];

  return (
    <section id="promo-showcase" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-2xl text-center space-y-2 mb-8">
        <Badge variant="secondary" className="text-xs">
          {tr("Jonli tizim ko‘rgazmasi", "Интерактивный обзор системы")}
        </Badge>
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {tr("AvtoStock ichida hamma narsa tayyor", "Внутри AvtoStock всё готово к работе")}
        </h2>
        <p className="text-sm text-muted-foreground sm:text-base">
          {tr(
            "Kassadan tortib Telegram bot hisobotlari, A4 hujjatlar va telefon ilovasigacha — har bir modulni ko‘rib chiqing.",
            "От кассы и Telegram-отчётов до документов А4 и мобильного приложения — изучите каждый модуль.",
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-6">
        {(
          [
            { id: "pos", label: tr("POS Kassa & Chek", "POS Касса и Чек"), icon: ShoppingCart },
            { id: "telegram", label: tr("24/7 Telegram Bot", "24/7 Telegram-бот"), icon: Bot },
            {
              id: "docs",
              label: tr("A4 Nakladnoy & Sverka", "A4 Накладная и Сверка"),
              icon: FileText,
            },
            {
              id: "devices",
              label: tr("Telefon · PC · Web", "Телефон · ПК · Web"),
              icon: Smartphone,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-xl border px-2.5 py-2.5 sm:px-3 sm:py-3 text-[11px] sm:text-sm font-bold leading-tight text-center transition cursor-pointer ${
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-md"
                  : "border-border/70 bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <Card className="rounded-2xl border-border/80 bg-card p-4 sm:p-8 shadow-lg">
        {tab === "pos" && (
          <div className="grid gap-5 sm:gap-6 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4 min-w-0">
              <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-0">
                {tr("Tezkor kassa · F2 / F4 / F9", "Быстрая касса · F2 / F4 / F9")}
              </Badge>
              <h3 className="text-xl sm:text-2xl font-bold">
                {tr(
                  "2 soniyada qidiruv, kasr miqdor va 1 bosishda Xprinter cheki",
                  "Поиск за 2 секунды, дробное количество и чек Xprinter в 1 клик",
                )}
              </h3>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Chakana va Optom narxlar:", "Розничные и Оптовые цены:")}</strong>{" "}
                    {tr(
                      "savat tepasida 1 tugma bilan ulgurji narxga o‘tish.",
                      "переключение на оптовый прайс одной кнопкой над корзиной.",
                    )}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Moslashuvchan to‘lov:", "Гибкая оплата:")}</strong>{" "}
                    {tr(
                      "Naqd, Karta, O‘tkazma, Aralash (Naqd + Karta) va Qarzga sotuv.",
                      "Наличные, Карта, Перевод, Смешанная (Нал + Карта) и в долг.",
                    )}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Chek tanlovi (Ha / Yo‘q):", "Выбор печати (Да / Нет):")}</strong>{" "}
                    {tr(
                      "POS printer bo‘lmasa ham savdoni cheksiz saqlash, bo‘lsa 80mm / 58mm Xprinter’dan to‘g‘ridan-to‘g‘ri chiqarish.",
                      "сохраняйте продажу без принтера или печатайте сразу на 80мм / 58мм Xprinter.",
                    )}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Kechiktirish va Zakaz:", "Отложенные чеки и Заказы:")}</strong>{" "}
                    {tr(
                      "navbat kutayotgan mijoz chekini ushlab turish yoki oldindan band qilish.",
                      "отложите чек покупателя в один клик или оформите предзаказ.",
                    )}
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 sm:p-5 space-y-3 min-w-0">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{tr("Kassa Savati · Qurilish / Avto", "Корзина кассы · Строй / Авто")}</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {tr("F9 · Yakunlash", "F9 · Завершить")}
                </span>
              </div>
              <div className="rounded-xl border border-border/60 bg-background p-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold min-w-0 truncate">
                    {tr("Kabel VVGng 3x2.5 (12.5 metr)", "Кабель ВВГнг 3x2.5 (12.5 м)")}
                  </span>
                  <span className="font-bold shrink-0 tabular-nums">
                    {tr("175,000 so'm", "175,000 сум")}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-muted-foreground">
                  <span className="min-w-0 truncate">
                    {tr("Sement M400 (10 qop)", "Цемент М400 (10 меш.)")}
                  </span>
                  <span className="shrink-0 tabular-nums">{tr("460,000 so'm", "460,000 сум")}</span>
                </div>
                <div className="border-t border-border/60 pt-2 flex justify-between gap-2 font-extrabold text-sm">
                  <span>{tr("JAMI TO'LOV:", "ИТОГО К ОПЛАТЕ:")}</span>
                  <span className="text-primary shrink-0 tabular-nums">
                    {tr("635,000 so'm", "635,000 сум")}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Printer className="h-4 w-4 text-primary" />
                  {tr("Chek chiqarish kerakmi?", "Распечатать чек?")}
                </span>
                <div className="flex gap-1.5">
                  <span className="rounded-md border border-border bg-background px-2 py-0.5 font-medium">
                    {tr("Yo'q, saqlash", "Нет, сохранить")}
                  </span>
                  <span className="rounded-md bg-primary px-2 py-0.5 text-primary-foreground font-bold">
                    {tr("Ha (80mm)", "Да (80мм)")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "telegram" && (
          <div className="grid gap-5 sm:gap-6 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4 min-w-0">
              <Badge className="bg-sky-500/15 text-sky-600 dark:text-sky-400 border-0">
                {tr(
                  "Egasi do‘konda bo‘lmasa ham nazorat",
                  "Контроль, даже когда вас нет в магазине",
                )}
              </Badge>
              <h3 className="text-xl sm:text-2xl font-bold">
                {tr(
                  "Har kechqurun hisobot va shubhali harakatlar Telegram'ga keladi",
                  "Каждый вечер отчёт и тревожные события приходят в Telegram",
                )}
              </h3>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Kechki avtomatik hisobot:", "Вечерний авто-отчёт:")}</strong>{" "}
                    {tr(
                      "savdo, naqd, karta, qarz, xarajat va sof foyda.",
                      "выручка, наличные, карта, долги, расходы и чистая прибыль.",
                    )}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Anti-o‘g‘rilik signallari:", "Анти-кража уведомления:")}</strong>{" "}
                    {tr(
                      "sotuv o‘chirilsa, katta chegirma berilsa yoki tovar qaytarilsa darhol xabar keladi.",
                      "мгновенное оповещение при удалении продажи, большой скидке или возврате.",
                    )}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Bot ichidan qidiruv:", "Поиск прямо в боте:")}</strong>{" "}
                    {tr(
                      "botga tovar nomini yozsangiz, barcha filialdagi qoldiq va narxini chiqaradi.",
                      "напишите название товара боту — покажет остатки и цены по всем филиалам.",
                    )}
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border/70 bg-slate-950 text-slate-100 p-4 sm:p-5 font-mono text-xs space-y-2 shadow-inner min-w-0">
              <div className="text-sky-400 font-bold">
                {tr("🤖 AvtoStock Bot — Kunlik hisobot", "🤖 AvtoStock Бот — Дневной отчёт")}
              </div>
              <div className="text-slate-400">━━━━━━━━━━━━━━</div>
              <div>
                {tr(
                  "💰 Jami savdo: 14,850,000 so'm (28 ta chek)",
                  "💰 Выручка: 14,850,000 сум (28 чеков)",
                )}
              </div>
              <div>
                {tr(
                  "💵 Naqd: 8,200,000 · 💳 Karta: 4,900,000",
                  "💵 Нал: 8,200,000 · 💳 Карта: 4,900,000",
                )}
              </div>
              <div>{tr("📝 Nasiya (Qarz): 1,750,000 so'm", "📝 В долг: 1,750,000 сум")}</div>
              <div className="text-emerald-400 font-bold">
                {tr("📈 Sof foyda: +3,120,000 so'm", "📈 Чистая прибыль: +3,120,000 сум")}
              </div>
              <div className="text-amber-400">
                {tr("⚠️ Kam qolgan tovarlar: 6 xil", "⚠️ Мало на складе: 6 позиций")}
              </div>
            </div>
          </div>
        )}

        {tab === "docs" && (
          <div className="grid gap-5 sm:gap-6 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4 min-w-0">
              <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-0">
                {tr("Ulgurji savdo va Prorablar uchun", "Для оптовых продаж и прорабов")}
              </Badge>
              <h3 className="text-xl sm:text-2xl font-bold">
                {tr(
                  "Rasmiy A4 Nakladnoy, Akt Sverka va Nelikvid tahlili",
                  "Официальная А4 Накладная, Акт сверки и анализ неликвида",
                )}
              </h3>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("A4 Yuk xati (Nakladnoy):", "А4 Накладная:")}</strong>{" "}
                    {tr(
                      "mijoz, filial, birlik (metr / qop / dona) va imzo joyi bilan chop etish.",
                      "печать с данными клиента, филиала, единиц измерения и полями для подписи.",
                    )}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Akt Sverka:", "Акт сверки:")}</strong>{" "}
                    {tr(
                      "har bir mijoz va ta’minotchi bilan Debet / Kredit / Saldo tarixi va Excel eksport.",
                      "история Дебет / Кредит / Сальдо с каждым клиентом и поставщиком + экспорт в Excel.",
                    )}
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>{tr("Nelikvid nazorati:", "Контроль неликвида:")}</strong>{" "}
                    {tr(
                      "14, 30, 60, 90 kun sotilmagan tovarlar va muzlagan mablag‘ hisoboti.",
                      "отчёт по товарам без продаж за 14, 30, 60, 90 дней и замороженному капиталу.",
                    )}
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 sm:p-5 space-y-2.5 text-xs min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                <span>{tr("AKT SVERKA · Prorab Jasur", "АКТ СВЕРКИ · Прораб Жасур")}</span>
                <span className="text-primary">A4 / Excel</span>
              </div>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-background p-2 border border-border/60">
                  <div className="text-[10px] text-muted-foreground">
                    {tr("Oldi (Debet)", "Взято (Дебет)")}
                  </div>
                  <div className="font-bold mt-0.5">24,500,000</div>
                </div>
                <div className="rounded-lg bg-background p-2 border border-border/60">
                  <div className="text-[10px] text-muted-foreground">
                    {tr("To'ladi", "Оплачено")}
                  </div>
                  <div className="font-bold text-emerald-600 mt-0.5">21,000,000</div>
                </div>
                <div className="rounded-lg bg-background p-2 border border-border/60">
                  <div className="text-[10px] text-muted-foreground">{tr("Qoldiq", "Сальдо")}</div>
                  <div className="font-bold text-amber-600 mt-0.5">3,500,000</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "devices" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-muted/25 p-5 space-y-2">
              <Smartphone className="h-6 w-6 text-primary" />
              <h4 className="font-bold text-base">
                {tr("Android Telefon (APK & Web)", "Android Телефон (APK и Web)")}
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {tr(
                  "Do‘konda yurib tovar sotish, narx tekshirish, kamera orqali shtrix-kod skanerlash va qoldiqni ko‘rish.",
                  "Продавайте прямо в зале, проверяйте цены, сканируйте штрих-коды камерой и смотрите остатки.",
                )}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/25 p-5 space-y-2">
              <Monitor className="h-6 w-6 text-primary" />
              <h4 className="font-bold text-base">
                {tr("Kompyuter versiya va Brauzer", "ПК-версия и Браузер")}
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {tr(
                  "Kassa kompyuteriga 80mm / 58mm Xprinter, barkod printer va USB skanerni ulab tezkor ishlatish.",
                  "Подключайте 80мм / 58мм Xprinter, принтер этикеток и USB-сканер для мгновенной кассы.",
                )}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/25 p-5 space-y-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              <h4 className="font-bold text-base">
                {tr("Xavfsiz Bulut + Rollarga bo‘lish", "Надёжное облако + Роли (RBAC)")}
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {tr(
                  "Sotuvchiga tan narx va umumiy foyda ko‘rinmaydi, zararga sotish bloklanadi, har bir o‘chirish auditga yoziladi.",
                  "Себестоимость и прибыль скрыты от продавца, продажа в минус блокируется, удаления пишутся в аудит.",
                )}
              </p>
            </div>
          </div>
        )}
      </Card>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cardsBottom.map((f) => {
          const Icon = f.icon;
          return (
            <Card
              key={f.title}
              className="p-4 rounded-2xl border-border/60 bg-card/85 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md transition-all duration-200 flex gap-3 items-start"
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold">{f.title}</h4>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{f.desc}</p>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
