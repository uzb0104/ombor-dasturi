import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  Layers,
  Printer,
  Send,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type SectorKey = "auto" | "construction" | "general";

const SECTOR_PREVIEWS: Record<
  SectorKey,
  {
    badge: string;
    storeTitle: string;
    kpi1Label: string;
    kpi1Value: string;
    kpi2Label: string;
    kpi2Value: string;
    kpi3Label: string;
    kpi3Value: string;
    items: Array<{ name: string; meta: string; stock: string; price: string }>;
    receiptNote: string;
  }
> = {
  auto: {
    badge: "Avto-zapchast & Aksesuar",
    storeTitle: "Sergeli Avto Zapchast",
    kpi1Label: "Bugungi savdo",
    kpi1Value: "6,420,000 so'm",
    kpi2Label: "Detal qidirish",
    kpi2Value: "2 soniya",
    kpi3Label: "Kam qolgan",
    kpi3Value: "7 ta detal",
    items: [
      {
        name: "Cobalt tormoz kolodka (Hi-Q)",
        meta: "Chevrolet Cobalt · Tormoz tizimi",
        stock: "24 dona",
        price: "185,000 so'm",
      },
      {
        name: "Gentra moy filtri (Original GM)",
        meta: "Chevrolet Gentra · Dvigatel",
        stock: "48 dona",
        price: "60,000 so'm",
      },
      {
        name: "Eski akkumulyator (Lom qabul)",
        meta: "60Ah · 14.5 kg hisob",
        stock: "+120 kg",
        price: "180,000 so'm",
      },
    ],
    receiptNote: "80mm Xprinter · Chek #0042 · QR kod + Qaytim",
  },
  construction: {
    badge: "Qurilish mollari",
    storeTitle: "Bunyodkor Qurilish Bazasi",
    kpi1Label: "Bugungi savdo",
    kpi1Value: "14,850,000 so'm",
    kpi2Label: "O'lchov birliklari",
    kpi2Value: "9 xil (metr, kg, qop...)",
    kpi3Label: "Prorab qarzlari",
    kpi3Value: "Akt Sverka tayyor",
    items: [
      {
        name: "Sement M400 (50 kg)",
        meta: "Quruq aralashmalar · Optom & Chakana",
        stock: "340 qop",
        price: "46,000 so'm / qop",
      },
      {
        name: "Kabel VVGng 3x2.5",
        meta: "Kabel va Simlar · Kasr savdo: 12.5 metr",
        stock: "480 metr",
        price: "14,000 so'm / metr",
      },
      {
        name: "Fasad bo'yog'i 15 kg",
        meta: "Bo'yoq va Laklar · A4 Yuk xati",
        stock: "18 chelak",
        price: "320,000 so'm",
      },
    ],
    receiptNote: "A4 Nakladnoy + Akt Sverka + Chek chiqarish (Ha/Yo'q)",
  },
  general: {
    badge: "Umumiy & Ulgurji savdo",
    storeTitle: "Baraka Savdo Tarmog'i",
    kpi1Label: "Bugungi savdo",
    kpi1Value: "9,150,000 so'm",
    kpi2Label: "To'lov usullari",
    kpi2Value: "Naqd · Karta · Aralash",
    kpi3Label: "Telegram nazorat",
    kpi3Value: "24/7 jonli",
    items: [
      {
        name: "Optom & Chakana narx darajasi",
        meta: "1 tugmada ulgurji narxga o'tish",
        stock: "Faol",
        price: "-12% optom",
      },
      {
        name: "Mijoz buyurtmasi (Zakaz)",
        meta: "Tovarni oldindan band qilish",
        stock: "4 ta zakaz",
        price: "Kassaga yuklash",
      },
      {
        name: "Yotib qolgan (Nelikvid) tahlili",
        meta: "30 / 60 / 90 kunda sotilmaganlar",
        stock: "Hisobot",
        price: "Aniq foyda",
      },
    ],
    receiptNote: "Filiallararo transfer + Sotuvchi KPI + Telefon/Desktop",
  },
};

interface PromoHeroSectionProps {
  onScrollToDemo: () => void;
  onScrollToShowcase: () => void;
}

export function PromoHeroSection({ onScrollToDemo, onScrollToShowcase }: PromoHeroSectionProps) {
  const [sector, setSector] = useState<SectorKey>("construction");
  const current = SECTOR_PREVIEWS[sector];

  return (
    <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-primary/10 via-background to-background">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:py-20">
        <div className="grid gap-8 sm:gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div className="space-y-5 sm:space-y-6 min-w-0">
            <h1 className="text-[28px] leading-[1.15] font-black tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]">
              Do&apos;kon va omborni <span className="text-primary">real vaqtda</span> to‘liq
              nazoratga oling
            </h1>

            <p className="max-w-xl text-sm sm:text-lg text-muted-foreground leading-relaxed">
              <strong>AvtoStock</strong> — endi faqat avto-zapchast emas!{" "}
              <strong>Qurilish mollari</strong> (metr, kg, qop, m², kasr miqdor),{" "}
              <strong>Avto ehtiyot qismlar</strong> va <strong>Umumiy/Ulgurji savdo</strong>{" "}
              do‘konlari uchun yagona tezkor kassa, ombor, qarzlar va 24/7 Telegram nazorati.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 pt-1">
              <Button
                size="lg"
                onClick={onScrollToDemo}
                className="w-full sm:w-auto gap-2 font-bold shadow-md"
              >
                Bepul demo ulash
                <ArrowRight className="h-4 w-4" />
              </Button>
              <div className="grid grid-cols-2 sm:contents gap-2">
                <Button
                  size="lg"
                  variant="outline"
                  onClick={onScrollToShowcase}
                  className="w-full sm:w-auto px-3"
                >
                  Imkoniyatlar
                </Button>
                <Button asChild size="lg" variant="ghost" className="w-full sm:w-auto px-3">
                  <Link to="/login">Tizimga kirish →</Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              {[
                { label: "Qidiruv tezligi", value: "2 soniya" },
                { label: "O'lchov birliklari", value: "9+ xil" },
                { label: "Telegram hisobot", value: "24/7 jonli" },
                { label: "Qurilmalar", value: "Tel · PC · Web" },
              ].map((st) => (
                <div
                  key={st.label}
                  className="rounded-xl border border-border/60 bg-card/70 px-3 py-2.5"
                >
                  <div className="text-sm sm:text-base font-extrabold text-foreground">
                    {st.value}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{st.label}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Qimmat apparat shart emas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />1 kunda ishga tushiramiz
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Xprinter 80/58mm + A4 Nakladnoy
              </span>
            </div>
          </div>

          <div className="space-y-3 min-w-0">
            {/* 3-Sector Interactive Switcher */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border/80 bg-muted/50 p-1.5">
              {(
                [
                  { id: "auto", label: "Avto-zapchast", icon: Car },
                  { id: "construction", label: "Qurilish mollari", icon: Building2 },
                  { id: "general", label: "Umumiy savdo", icon: ShoppingBag },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = sector === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSector(tab.id)}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-xs font-bold leading-tight text-center transition cursor-pointer ${
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <Card className="rounded-2xl border-border/80 bg-card/95 p-4 sm:p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground shrink-0">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{current.storeTitle}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{current.badge}</p>
                  </div>
                </div>
                <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-0 shrink-0">
                  Jonli rejim
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="col-span-2 sm:col-span-1 rounded-xl border border-border/60 bg-muted/40 p-2.5">
                  <p className="text-[10px] text-muted-foreground">{current.kpi1Label}</p>
                  <p className="mt-1 text-sm font-extrabold text-foreground">{current.kpi1Value}</p>
                </div>
                <div className="rounded-xl border border-border/60 bg-muted/40 p-2.5">
                  <p className="text-[10px] text-muted-foreground">{current.kpi2Label}</p>
                  <p className="mt-1 text-xs sm:text-sm font-extrabold text-primary">
                    {current.kpi2Value}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-muted/40 p-2.5">
                  <p className="text-[10px] text-muted-foreground">{current.kpi3Label}</p>
                  <p className="mt-1 text-xs sm:text-sm font-extrabold text-amber-600 dark:text-amber-400">
                    {current.kpi3Value}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {current.items.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 sm:gap-3 rounded-xl border border-border/60 bg-background/80 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{item.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{item.meta}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-primary tabular-nums">{item.price}</p>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {item.stock}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-primary/35 bg-primary/5 px-3 py-2 text-[11px] text-foreground">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Printer className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="leading-snug">{current.receiptNote}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-primary font-semibold shrink-0 ml-auto">
                  <Send className="h-3 w-3" />
                  Bot
                </span>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Subtle Bottom Value Strip */}
      <div className="border-t border-border/50 bg-muted/25">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 flex flex-wrap items-center justify-center sm:justify-between gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-primary" />
            Do&apos;kon sohasi bir tugmada almashadi: Avto-zapchast · Qurilish mollari · Umumiy
            savdo
          </span>
          <span>Excel / MoySklad bazangizni bepul ko&apos;chirib beramiz</span>
        </div>
      </div>
    </section>
  );
}
