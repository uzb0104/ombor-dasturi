import { useState } from "react";
import {
  ChevronDown,
  HelpCircle,
  Lock,
  Printer,
  Rocket,
  Send,
  Smartphone,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/lib/i18n";

const WORKFLOW_STEPS_UZ = [
  {
    step: "01",
    icon: Rocket,
    title: "5 daqiqada bepul ulaning",
    desc: "Qimmat monoblok sotib olish majburiy emas — o'zingizning telefon yoki kompyuteringizda hisob ochamiz. Xohlasangiz POS printer va skaner ham ulaymiz.",
  },
  {
    step: "02",
    icon: Upload,
    title: "MoySklad / Excel bazasini kiriting",
    desc: "MoySklad yoki Excel faylingizni (qoldiq, birlik, chakana va optom narxlar bilan) bir zumda yuklaysiz yoki jamoamiz kiritib beradi.",
  },
  {
    step: "03",
    icon: Send,
    title: "24/7 Telefondan nazorat qiling",
    desc: "Uydan turib kunlik sof foyda, kassa, qarzlar va sotuvchining shubhali harakatlarini Telegram bot orqali kuzatib boring.",
  },
] as const;

const WORKFLOW_STEPS_RU = [
  {
    step: "01",
    icon: Rocket,
    title: "Бесплатное подключение за 5 минут",
    desc: "Дорогой моноблок покупать не нужно — откроем аккаунт на вашем телефоне или компьютере. При желании подключим принтер чеков и сканер.",
  },
  {
    step: "02",
    icon: Upload,
    title: "Загрузите базу МойСклад / Excel",
    desc: "Импортируйте Excel или базу МойСклад (остатки, единицы, розничные и оптовые цены) за пару секунд или с помощью нашей команды.",
  },
  {
    step: "03",
    icon: Send,
    title: "Контролируйте 24/7 с телефона",
    desc: "Следите из дома за ежедневной чистой прибылью, кассой, долгами и подозрительными действиями через Telegram-бота.",
  },
] as const;

const HARDWARE_UZ = [
  {
    icon: Smartphone,
    title: "Uskunasiz ham ishlaydi",
    desc: "Boshlash uchun monoblok, shtrix-kod skaneri yoki printer sotib olish shart emas — o'z telefon va kompyuteringiz yetarli.",
  },
  {
    icon: Send,
    title: "24/7 Telegram va PDF chek",
    desc: "Qog'oz chek o'rniga mijozga PDF chek yuboring, do'kon egasiga esa kechqurun Telegramga to'liq hisobot boradi.",
  },
  {
    icon: Printer,
    title: "80mm chek, A4 Nakladnoy va Akt Sverka",
    desc: "Xprinter chek, QR/barkod etiketka, skaner bilan birga ulgurji mijozlar uchun A4 Yuk xati va Akt Sverka hujjatlari ham tayyor.",
  },
  {
    icon: Lock,
    title: "Xodimlar huquqi (RBAC)",
    desc: "Sotuvchi faqat savdoni ko'radi — tannarx, sof foyda va sotuvni o'chirish huquqini yopib qo'yishingiz mumkin.",
  },
] as const;

const HARDWARE_RU = [
  {
    icon: Smartphone,
    title: "Работает без оборудования",
    desc: "Для запуска не нужно покупать моноблок, сканер или принтер — достаточно вашего телефона или компьютера.",
  },
  {
    icon: Send,
    title: "24/7 Telegram и PDF-чек",
    desc: "Отправляйте клиенту PDF-чек вместо бумаги, а вечером владелец получает полный отчёт в Telegram.",
  },
  {
    icon: Printer,
    title: "Чек 80мм, А4 Накладная и Акт сверки",
    desc: "Печать чеков Xprinter, этикеток с QR/штрих-кодом, а также А4 Накладная и Акт сверки для оптовых клиентов.",
  },
  {
    icon: Lock,
    title: "Права сотрудников (RBAC)",
    desc: "Продавец видит только продажи — доступ к себестоимости, прибыли и удалению чеков можно закрыть.",
  },
] as const;

const FAQ_ITEMS_UZ = [
  {
    q: "Faqat avto-zapchast emas, qurilish mollari yoki oddiy savdo do'koniga ham tushadimi?",
    a: "Ha! Do'kon sohasi sozlamasidan 'Avto-zapchast', 'Qurilish mollari' yoki 'Umumiy savdo' rejimini tanlashingiz mumkin. Qurilish mollari rejimida metr, kg, m², qop, litr kabi o'lchov birliklari va kasr sonli (12.5 metr, 0.5 kg) sotuv to'liq ishlaydi, mashinaga oid menyular esa yashiriladi.",
  },
  {
    q: "Optom (ulgurji) narx, A4 Nakladnoy va Akt Sverka bormi?",
    a: "Ha! Har bir mahsulotga chakana va optom narxlarni alohida belgilab, kassada 1 bosishda almashtirib sotish mumkin. Mijoz va ta'minotchilar bilan A4 Yuk xati (Nakladnoy) hamda sana oralig'ida Akt Sverka (PDF va Excel) bir zumda chiqariladi.",
  },
  {
    q: "MoySklad yoki Exceldagi tayyor bazamizni ko'chirib o'tkazsa bo'ladimi?",
    a: "Ha. Agar ro'yxatingiz MoySklad yoki Excel/CSV faylda bo'lsa, tayyor import bo'limi orqali tovarlar, qoldiq, o'lchov birligi, chakana va optom narxlarni bir necha soniyada yuklay olasiz.",
  },
  {
    q: "Monoblok, printer yoki shtrix-kod skaneri sotib olishim shartmi?",
    a: "Majburiy emas! AvtoStock telefon, planshet va kompyuterda hech qanday qo'shimcha uskunasisiz ham to'liq ishlaydi. Shu bilan birga, to'liq POS kassa xohlagan do'konlar uchun istalgan shtrix-kod skaneri, 80mm/58mm chek printeri va QR/barkod etiketkalar ham tayyor ulangan.",
  },
  {
    q: "Minglab mayda tovarlarga shtrix-kod yopishtirib chiqish kerakmi?",
    a: "Yo'q, shtrix-kod yopishtirish shart emas. Qidiruvga detal nomi, kodi yoki mashina brendi yozilsa 2 soniyada chiqadi. Shtrix-kod esa faqat o'zingiz xohlagan tovarlar uchun ixtiyoriy.",
  },
  {
    q: "Sotuvchi sotuvni o'chirib yuborsa yoki ruxsatsiz chegirma bersa bilsam bo'ladimi?",
    a: "Albatta. Sotuv o'chirilganda yoki siz belgilagan foizdan katta chegirma berilganda 24/7 Telegram botingizga darhol ogohlantirish xabari keladi. Har bir amal Audit jurnalida saqlanadi.",
  },
  {
    q: "Dollar kursi o'zgarsa narxlarni har kuni almashtirish kerakmi?",
    a: "Yo'q. Tovar narxini USD da kiritishingiz mumkin — tizim O'zbekiston Markaziy Banki (CBU) kursi yoki o'zingiz belgilagan kurs bo'yicha so'mdagi sotuv narxini avtomatik hisoblaydi.",
  },
  {
    q: "7 kunlik bepul sinov qanday ishlaydi?",
    a: "Pastdagi ariza formasiga telefon raqamingizni qoldirasiz — mutaxassisimiz do'koningiz uchun 7 kunlik bepul sinov hisobini ochib, qisqa tushuntirib beradi. Yoqmasa hech qanday to'lov qilmaysiz.",
  },
] as const;

const FAQ_ITEMS_RU = [
  {
    q: "Подходит ли программа для стройматериалов или обычного магазина, а не только для автозапчастей?",
    a: "Да! В настройках профиля магазина можно выбрать 'Автозапчасти', 'Стройматериалы' или 'Общая торговля'. В режиме стройматериалов работают метр, кг, м², мешок, литр и дробные продажи (12.5 м, 0.5 кг), а лишние автомобильные разделы скрываются.",
  },
  {
    q: "Есть ли оптовая цена, А4 Накладная и Акт сверки?",
    a: "Да! Для каждого товара задаются розничная и оптовая цены — переключение на кассе занимает 1 клик. А4 Накладная и Акт сверки (PDF и Excel) за любой период формируются моментально.",
  },
  {
    q: "Можно ли перенести готовую базу из МойСклад или Excel?",
    a: "Да. Если у вас есть файл Excel/CSV или выгрузка из МойСклад, раздел импорта загрузит товары, остатки, единицы измерения, розничные и оптовые цены за несколько секунд.",
  },
  {
    q: "Обязательно ли покупать моноблок, принтер или сканер штрих-кодов?",
    a: "Нет! AvtoStock полноценно работает на телефоне, планшете и ПК без дополнительного оборудования. А для полной POS-кассы уже встроена поддержка USB-сканеров, 80мм/58мм принтеров и печати этикеток.",
  },
  {
    q: "Нужно ли клеить штрих-коды на тысячи мелких товаров?",
    a: "Нет, это не обязательно. По названию, коду коробки или марке авто товар находится за 2 секунды. Штрих-коды используются по желанию.",
  },
  {
    q: "Узнаю ли я, если продавец удалит чек или сделает большую скидку?",
    a: "Конечно. При удалении продажи или скидке выше заданного процента 24/7 Telegram-бот сразу отправит уведомление. Каждое действие фиксируется в Журнале аудита.",
  },
  {
    q: "Нужно ли каждый день менять цены при изменении курса доллара?",
    a: "Нет. Можно указать цену товара в USD — система автоматически пересчитывает цену продажи в сумах по курсу ЦБУ или по вашему курсу.",
  },
  {
    q: "Как работает 7-дневный бесплатный тест?",
    a: "Оставьте телефон в форме ниже — наш специалист откроет 7-дневный тестовый доступ для вашего магазина и кратко всё покажет. Если не подойдёт, оплата не требуется.",
  },
] as const;

export function LandingFaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const { isRu, tr } = useLocale();
  const faqItems = isRu ? FAQ_ITEMS_RU : FAQ_ITEMS_UZ;

  return (
    <section id="faq" className="border-t border-border/60 bg-muted/15">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-9">
          <Badge variant="outline" className="border-primary/30 text-primary gap-1">
            <HelpCircle className="h-3.5 w-3.5" />
            FAQ
          </Badge>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {tr("Ko'p beriladigan savollar", "Частые вопросы")}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            {tr(
              "Do'kon egalari ulanishdan oldin eng ko'p so'raydigan savollarga aniq javoblar.",
              "Точные ответы на вопросы, которые чаще всего задают владельцы магазинов до подключения.",
            )}
          </p>
        </div>

        <div className="space-y-2.5">
          {faqItems.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <Card
                key={item.q}
                className={`rounded-2xl border transition-colors ${
                  isOpen ? "border-primary/40 bg-card shadow-xs" : "border-border/70 bg-card/70"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 p-4 sm:p-5 text-left cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-semibold text-foreground">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-primary" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/40">
                    {item.a}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function LandingWorkflowAndFaq() {
  const { isRu, tr } = useLocale();
  const steps = isRu ? WORKFLOW_STEPS_RU : WORKFLOW_STEPS_UZ;
  const extras = isRu ? HARDWARE_RU : HARDWARE_UZ;

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
          <Badge variant="outline" className="border-primary/30 text-primary gap-1">
            <Rocket className="h-3.5 w-3.5" />
            {tr("Tezkor start", "Быстрый старт")}
          </Badge>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {tr("AvtoStock qanday ishlaydi?", "Как работает AvtoStock?")}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            {tr(
              "Qulay interfeys bilan 3 ta oddiy qadamda do'koningizni nazoratga oling.",
              "Возьмите магазин под контроль за 3 простых шага.",
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {steps.map(({ step, icon: Icon, title, desc }) => (
            <Card key={step} className="relative p-6 rounded-2xl border-border/70 space-y-3">
              <div className="flex items-center justify-between">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-2xl font-black text-muted-foreground/25 tabular-nums">
                  {step}
                </span>
              </div>
              <h3 className="font-semibold text-base">{title}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{desc}</p>
            </Card>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {extras.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-border/70 bg-muted/20 p-4 space-y-1.5"
            >
              <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                <Icon className="h-4 w-4 text-primary shrink-0" />
                <span>{title}</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <LandingFaqSection />
    </>
  );
}
