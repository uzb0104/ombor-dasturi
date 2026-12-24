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

interface LandingHeroAndFeaturesProps {
  onScrollToDemo: () => void;
}

const FEATURES = [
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
    title: "Telefon, kompyuter (.exe / .apk) va POS",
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

const AUDIENCES = [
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

export function LandingHeroAndFeatures({ onScrollToDemo }: LandingHeroAndFeaturesProps) {
  return (
    <>
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-primary/5 via-background to-background">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
            >
              Avto-zapchast · Qurilish mollari · Ulgurji va Chakana savdo
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
              Do&apos;kon va omboringizni telefonda ham,{" "}
              <span className="text-primary">to&apos;liq POS kassa</span> sifatida ham boshqaring
            </h1>

            <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
              AvtoStock — avto ehtiyot qismlar, qurilish mollari va savdo do&apos;konlari uchun
              yaratilgan zamonaviy tizim. Optom va chakana narxlar, A4 Nakladnoy, Akt Sverka,
              nelikvid tahlili va 24/7 Telegram nazorati — barchasi bitta qulay dasturda.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={onScrollToDemo} className="gap-2">
                Bepul demo so&apos;rash
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/login">Tizimga kirish</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Optom &amp; Chakana + A4 Nakladnoy
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Akt Sverka &amp; Nelikvid tahlili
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
                    Web · Windows (.exe) · Android (.apk)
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
                  Chakana + Optom · Smena ochiq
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
                <span>Ombor, hujjatlar va tahlil</span>
                <span className="text-primary">Pro &amp; Business</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">A4 &amp; Sverka</div>
                  <div className="text-muted-foreground">Nakladnoy · Akt</div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">Nelikvid nazorat</div>
                  <div className="text-muted-foreground">Yotib qolgan mol</div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="font-medium truncate">O&apos;lchov birlik</div>
                  <div className="text-muted-foreground">dona · metr · qop</div>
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
            Do&apos;kon nazorati uchun barcha professional modullar
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Kichik do&apos;kondan katta ulgurji bazagacha — optom narxlar, A4 hujjatlar, nelikvid
            tahlili va Telegram nazorati bir joyda.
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
              Har qanday savdo sohasi uchun tayyor
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              Avto-zapchast, qurilish mollari, aksessuar yoki ulgurji ombor — o&apos;z sohangizga
              mos rejimni yoqib darrov ish boshlang.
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
