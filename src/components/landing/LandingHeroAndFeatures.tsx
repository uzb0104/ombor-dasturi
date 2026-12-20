import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BatteryCharging,
  Building2,
  Calculator,
  Car,
  CheckCircle2,
  Loader2,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useStore } from "@/lib/store";

interface LandingHeroAndFeaturesProps {
  onScrollToDemo: () => void;
}

const FEATURES = [
  {
    icon: Car,
    title: "Mashina va nom bilan tez qidiruv",
    desc: "Minglab zapchastga shtrix-kod yopishtirish shart emas. Mashina brendi, detal nomi yoki kodi orqali 2 soniyada toping.",
  },
  {
    icon: Smartphone,
    title: "Telefon va kompyuterda ishlaydi",
    desc: "Qimmat monoblok, printer yoki skaner shart emas. O'zingizning telefon va noutbukingizda ilova kabi ishlaydi.",
  },
  {
    icon: Wallet,
    title: "Nasiya daftaridan qutuling",
    desc: "Mijoz va yetkazib beruvchilar qarzi, bo'lib to'lash tarixi va qaytarishlar (vozvrat) avtomatik hisoblanadi.",
  },
  {
    icon: Calculator,
    title: "Kassa smenasi va Sotuvchi nazorati",
    desc: "Kunlik naqd/karta/o'tkazma tushumlari, xarajatlar va sotuvchi huquqlari (tannarx va o'chirishni yopish) nazoratda.",
  },
  {
    icon: BatteryCharging,
    title: "Eski akkumulyator va Reviziya",
    desc: "Eski akkumulyator almashinuvi (kirim-chiqim) hamda ombordagi haqiqiy qoldiqni sanab tekshirish (reviziya) tayyor.",
  },
  {
    icon: Send,
    title: "24/7 Telegram Bot hisobotlari",
    desc: "Kompyuter o'chiq bo'lsa ham har kuni bugungi, kechagi va haftalik sof foyda hamda shubhali o'chirishlar Telegramga boradi.",
  },
] as const;

const AUDIENCES = [
  {
    icon: Store,
    title: "Avto ehtiyot qismlar do'konlari",
    points: [
      "Shtrix-kodsiz mashina brendi va nomi bo'yicha tezkor savdo",
      "Sotuvchini cheklash va katta chegirma nazorati",
      "Mijoz qarzdorligi va har kechki sof foyda hisoboti",
    ],
  },
  {
    icon: Building2,
    title: "Akkumulyator, shina va aksessuarlar",
    points: [
      "Eski akkumulyator qabuli va almashtirish hisobi",
      "Amperaj, shina o'lchami va brend bo'yicha saralash",
      "Qaytarilgan tovar (vozvrat) va kassa tafsiloti",
    ],
  },
  {
    icon: Warehouse,
    title: "Ulgurji (Optom) avto-omborlar",
    points: [
      "USD va Markaziy Bank kursi bo'yicha avtomatik hisob",
      "Exceldan minglab tovarni bir zumda import qilish",
      "Kam qolgan tovarlar va yetkazib beruvchi qarzlari",
    ],
  },
] as const;

export function LandingHeroAndFeatures({ onScrollToDemo }: LandingHeroAndFeaturesProps) {
  const navigate = useNavigate();
  const demoLogin = useStore((s) => s.demoLogin);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleQuickDemo = async () => {
    setDemoLoading(true);
    try {
      await demoLogin();
      toast.success("Demo do'konga xush kelibsiz!");
      navigate({ to: "/dashboard" });
    } catch {
      toast.error("Demo serveriga ulanib bo'lmadi. Birozdan so'ng urinib ko'ring.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-primary/5 via-background to-background">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
            >
              Apparat va shtrix-kodsiz · Avto-biznes uchun maxsus tizim
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
              Qimmat POS apparatsiz —{" "}
              <span className="text-primary">avto-do&apos;koningizni telefonda</span> boshqaring
            </h1>

            <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
              AvtoStock — avto ehtiyot qismlar, akkumulyator, shina va aksessuar do&apos;konlari
              uchun yaratilgan bulutli boshqaruv tizimi. Monoblok, printer va skaner sotib olish
              shart emas — o&apos;zingizning telefon yoki kompyuteringizda ishlaydi.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={onScrollToDemo} className="gap-2">
                Bepul demo so&apos;rash
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="lg"
                variant="secondary"
                disabled={demoLoading}
                onClick={() => void handleQuickDemo()}
                className="gap-2 border border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
              >
                {demoLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Jonli Demo ko&apos;rish
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/login">Tizimga kirish</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />0 so&apos;m uskuna xarajati
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                O&apos;rnatib berish bepul
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                24/7 Telegram nazorati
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
                  <div className="text-xs font-bold">Jonli nazorat paneli</div>
                  <div className="text-[11px] text-muted-foreground">
                    Telefon va kompyuterda · Apparatsiz
                  </div>
                </div>
              </div>
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-none text-[10px]">
                Real vaqtda
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <div className="text-[11px] text-muted-foreground">Bugungi savdo</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-foreground">
                  18 450 000 so&apos;m
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                  34 ta savdo · Smena ochiq
                </div>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <div className="text-[11px] text-muted-foreground">Sof foyda</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  4 120 000 so&apos;m
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Valyuta: CBU avtomatik
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border/70 bg-background/70 p-3 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span>Ombor va qarzdorlik holati</span>
                <span className="text-primary">Avto-katalog</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">Jami tovarlar</div>
                  <div className="text-muted-foreground">1 240 xil detal</div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">Nasiya nazorati</div>
                  <div className="text-muted-foreground">18 ta faol qarz</div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">Kam qolgan</div>
                  <div className="text-muted-foreground">12 ta ogohlantirish</div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-900 dark:text-sky-200">
              <ShieldCheck className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>
                24/7 Telegram bot har kuni kassa, sof foyda, qarzlar va o&apos;chirilgan sotuvlarni
                yuboradi.
              </span>
            </div>
          </Card>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Do&apos;kon nazorati uchun barcha kerakli modullar
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Daftar va Exceldagi chalkashliklarni unuting — kirimdan tortib sof foydagacha hammasi
            avtomatik hisoblanadi.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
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
              Har qanday avto-do&apos;kon uchun tayyor
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              Yakka do&apos;kondan tortib yirik ulgurji avto-omborgacha ortiqcha apparatsiz ish
              boshlang.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {AUDIENCES.map(({ icon: Icon, title, points }) => (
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
