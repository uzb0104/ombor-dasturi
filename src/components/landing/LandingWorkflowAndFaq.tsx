import { useState } from "react";
import {
  ChevronDown,
  FileSpreadsheet,
  HelpCircle,
  Lock,
  Printer,
  Rocket,
  ScanBarcode,
  Send,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: Upload,
    title: "Tovarlarni 5 daqiqada yuklang",
    desc: "Tayyor Excel/CSV ro'yxatingizni bir zumda import qiling yoki qo'lda qo'shing. USD va so'm narxlari avtomatik hisoblanadi.",
  },
  {
    step: "02",
    icon: ScanBarcode,
    title: "Kassa va printerni ishga tushiring",
    desc: "Shtrix-kod skaneri hamda Xprinter (80mm/58mm) ni ulang. F2/F9 tezkor tugmalari bilan naqd, karta va qarzga soting.",
  },
  {
    step: "03",
    icon: Send,
    title: "Telefon orqali nazorat qiling",
    desc: "Uydan turib kunlik sof foyda, kassa smenasi, qarzlar va Telegram botdagi shubhali harakatlar haqida xabardor bo'ling.",
  },
] as const;

const HARDWARE_AND_EXTRAS = [
  {
    icon: Printer,
    title: "Xprinter 80mm / 58mm chek",
    desc: "Sotuv cheklari va Z-otchetlarni termo-printerga mos formatda hamda PDF shaklida chop eting.",
  },
  {
    icon: ScanBarcode,
    title: "Shtrix-kod etiketkasi",
    desc: "40x30mm va 58x40mm o'lchamdagi termo-etiketkalarni avtomatik generatsiya qilib yopishtiring.",
  },
  {
    icon: FileSpreadsheet,
    title: "Excel va PDF hisobotlar",
    desc: "Tovarlar qoldig'i, sotuvlar, xarajatlar va mijoz qarzdorligini bir bosishda yuklab oling.",
  },
  {
    icon: Lock,
    title: "Xodimlar huquqi (RBAC)",
    desc: "Sotuvchi faqat kassani ko'radi — tannarx, sof foyda va o'chirish huquqini yopib qo'yishingiz mumkin.",
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Dasturni o'rganish qiyin emasmi? Sotuvchilarim kompyuterni yaxshi bilmaydi.",
    a: "Yo'q, ZapZap 1C ga o'xshab murakkab emas. Kassa (POS) oynasida tovarni nomi, mashina brendi yoki shtrix-kodi orqali 2 soniyada topib, bitta tugma bilan chek chiqarish mumkin. Sotuvchiga 15 daqiqada to'liq o'rgatib beramiz.",
  },
  {
    q: "Omborda 500–2000 xil ehtiyot qism bor, hammasini qo'lda kiritish kerakmi?",
    a: "Shart emas. Agar ro'yxatingiz Excel yoki CSV faylda bo'lsa, tayyor import bo'limi orqali yuzlab tovarlarni bir necha soniyada tizimga yuklash mumkin. Boshlanishiga jamoamiz ham yuklashda yordam beradi.",
  },
  {
    q: "Xprinter chek printeri va shtrix-kod skaneri bilan ishlaydimi?",
    a: "Ha. Istalgan USB yoki simsiz shtrix-kod skaneri bilan qo'shimcha drayversiz ishlaydi. Cheklar uchun 80mm (Xprinter) va 58mm termo-chek shabloni hamda 40x30mm / 58x40mm shtrix-kod etiketka chop etish tizimi tayyor.",
  },
  {
    q: "Sotuvchi sotuvni o'chirib yuborsa yoki ruxsatsiz chegirma bersa bilsam bo'ladimi?",
    a: "Albatta. Sotuv o'chirilganda yoki siz belgilagan foizdan katta chegirma berilganda Telegram botingizga darhol ogohlantirish xabari keladi. Bundan tashqari, har bir amal Audit jurnalida saqlanadi.",
  },
  {
    q: "Dollar kursi o'zgarsa narxlarni har kuni almashtirish kerakmi?",
    a: "Yo'q. Tovar narxini USD da kiritishingiz mumkin — tizim O'zbekiston Markaziy Banki (CBU) kursi yoki o'zingiz belgilagan kurs bo'yicha so'mdagi sotuv narxini avtomatik hisoblaydi.",
  },
  {
    q: "Uydan turib telefon orqali do'konni nazorat qilsa bo'ladimi?",
    a: "Ha. ZapZap bulutli tizim bo'lgani uchun telefon, planshet yoki boshqa kompyuterdan kirib real vaqtdagi savdo, kassa qoldig'i, sof foyda va qarzdorlarni ko'rib tura olasiz.",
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
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">ZapZap qanday ishlaydi?</h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Murakkab sozlamalarsiz 3 ta oddiy qadamda do&apos;koningizni to&apos;liq nazoratga
            oling.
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
