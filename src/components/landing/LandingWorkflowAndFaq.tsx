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

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: Rocket,
    title: "5 daqiqada bepul ulaning",
    desc: "Qimmat monoblok sotib olish majburiy emas — o'zingizning telefon yoki kompyuteringizda hisob ochamiz. Xohlasangiz POS printer va skaner ham ulaymiz.",
  },
  {
    step: "02",
    icon: Upload,
    title: "Tovarlar va qarz daftarini kiriting",
    desc: "Excel faylni bir zumda yuklaysiz yoki jamoamiz kelib asosiy tovarlaringizni bazaga kiritib, sotuvchilaringizni o'rgatib beradi.",
  },
  {
    step: "03",
    icon: Send,
    title: "24/7 Telefondan nazorat qiling",
    desc: "Uydan turib kunlik sof foyda, kassa, qarzlar va sotuvchining shubhali harakatlarini Telegram bot orqali kuzatib boring.",
  },
] as const;

const HARDWARE_AND_EXTRAS = [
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
    title: "To'liq POS uskuna qo'llab-quvvatlovi",
    desc: "Xohlasangiz istalgan 80mm/58mm termo chek printer (QR kodli), shtrix-kod skaneri va barkod etiketka printeri to'liq ishlaydi.",
  },
  {
    icon: Lock,
    title: "Xodimlar huquqi (RBAC)",
    desc: "Sotuvchi faqat savdoni ko'radi — tannarx, sof foyda va sotuvni o'chirish huquqini yopib qo'yishingiz mumkin.",
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Monoblok, printer yoki shtrix-kod skaneri sotib olishim shartmi?",
    a: "Majburiy emas! AvtoStock telefon, planshet va kompyuterda hech qanday qo'shimcha uskunasisiz ham to'liq ishlaydi. Shu bilan birga, to'liq POS kassa xohlagan do'konlar uchun istalgan shtrix-kod skaneri, 80mm/58mm chek printeri va QR/barkod etiketkalar ham tayyor ulangan.",
  },
  {
    q: "Minglab mayda zapchastlarga shtrix-kod yopishtirib chiqish kerakmi?",
    a: "Yo'q, shtrix-kod yopishtirish shart emas. Qidiruvga mashina brendi, detal nomi yoki kodi yozilsa 2 soniyada chiqadi. Shtrix-kod esa faqat o'zingiz xohlagan tovarlar uchun ixtiyoriy.",
  },
  {
    q: "O'rnatib berish va xodimlarga o'rgatish qancha turadi?",
    a: "Tizimni ulab, sozlab berish mutlaqo bepul (7 kun bepul sinov bilan). Agar omboringizdagi tovarlarni kiritib berishimiz va xodimlaringizni jonli o'qitishimizni xohlasangiz, hamyonbop bir martalik xizmat haqi evaziga tez bitirib beramiz.",
  },
  {
    q: "Sotuvchi sotuvni o'chirib yuborsa yoki ruxsatsiz chegirma bersa bilsam bo'ladimi?",
    a: "Albatta. Sotuv o'chirilganda yoki siz belgilagan foizdan katta chegirma berilganda 24/7 Telegram botingizga darhol ogohlantirish xabari keladi. Har bir amal Audit jurnalida saqlanadi.",
  },
  {
    q: "Omborda 500–2000 xil ehtiyot qism bor, hammasini qo'lda kiritish kerakmi?",
    a: "Shart emas. Agar ro'yxatingiz Excel yoki CSV faylda bo'lsa, tayyor import bo'limi orqali yuzlab tovarlarni bir necha soniyada tizimga yuklash mumkin. Boshlanishiga jamoamiz ham kiritishda yordam beradi.",
  },
  {
    q: "Dollar kursi o'zgarsa narxlarni har kuni almashtirish kerakmi?",
    a: "Yo'q. Tovar narxini USD da kiritishingiz mumkin — tizim O'zbekiston Markaziy Banki (CBU) kursi yoki o'zingiz belgilagan kurs bo'yicha so'mdagi sotuv narxini avtomatik hisoblaydi.",
  },
  {
    q: "7 kunlik bepul sinov qanday ishlaydi?",
    a: "Pastdagi ariza formasiga telefon raqamingizni qoldirasiz — mutaxassisimiz do'koningiz uchun 7 kunlik bepul sinov hisobini ochib, qisqa tushuntirib beradi. Yoqmasa hech qanday to'lov qilmaysiz.",
  },
  {
    q: "Keyinchalik tarifni o'zgartirsam ma'lumotlarim saqlanib qoladimi?",
    a: "Ha, barcha tovarlar, mijozlar, qarzlar va savdo tarixi xavfsiz bulutli bazada saqlanadi. Istalgan vaqt Start, Pro yoki Business tarifiga ma'lumotlarni yo'qotmasdan o'tishingiz mumkin.",
  },
] as const;

export function LandingWorkflowAndFaq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <>
      {/* 3-step workflow */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
          <Badge variant="outline" className="border-primary/30 text-primary gap-1">
            <Rocket className="h-3.5 w-3.5" />
            Tezkor start
          </Badge>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            AvtoStock qanday ishlaydi?
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Qulay interfeys bilan 3 ta oddiy qadamda do&apos;koningizni nazoratga oling.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {WORKFLOW_STEPS.map(({ step, icon: Icon, title, desc }) => (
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

        {/* Hardware & Security strip */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {HARDWARE_AND_EXTRAS.map(({ icon: Icon, title, desc }) => (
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

      {/* FAQ Section */}
      <section id="faq" className="border-t border-border/60 bg-muted/15">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-2xl text-center space-y-2 mb-9">
            <Badge variant="outline" className="border-primary/30 text-primary gap-1">
              <HelpCircle className="h-3.5 w-3.5" />
              FAQ
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ko&apos;p beriladigan savollar
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              Do&apos;kon egalari ulanishdan oldin eng ko&apos;p so&apos;raydigan savollarga aniq
              javoblar.
            </p>
          </div>

          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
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
    </>
  );
}
