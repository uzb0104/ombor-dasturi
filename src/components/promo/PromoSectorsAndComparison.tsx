import { Building2, Car, Check, Layers, Package, Store, Warehouse, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const SECTORS = [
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

const COMPARISON_ROWS = [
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

export function PromoSectorsAndComparison() {
  return (
    <>
      <section id="promo-sectors" className="border-y border-border/60 bg-muted/20 py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center space-y-2 mb-8 sm:mb-10">
            <Badge
              variant="outline"
              className="border-primary/30 text-primary whitespace-normal text-center"
            >
              Har bir soha uchun moslashtirilgan
            </Badge>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Qaysi do&apos;konlarga to‘liq tushadi?
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              Do‘koningiz turini tanlaganingizda dastur o‘zi sizning sohangizga moslashadi —
              ortiqcha bo‘limlar ko‘rinmaydi.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SECTORS.map((s) => {
              const Icon = s.icon;
              return (
                <Card
                  key={s.title}
                  className="p-5 rounded-2xl border-border/70 bg-card hover:border-primary/50 transition space-y-2.5"
                >
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-base">{s.title}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {s.desc}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <section id="promo-compare" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-8">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Nega tadbirkorlar AvtoStock&apos;ga o‘tishmoqda?
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Daftar, Excel va murakkab dasturlar bilan oddiy taqqoslash.
          </p>
        </div>

        {/* Mobile stacked comparison cards */}
        <div className="md:hidden space-y-3">
          {COMPARISON_ROWS.map((row) => (
            <Card key={row.feature} className="p-4 rounded-2xl border-border/80 space-y-2.5">
              <div className="font-bold text-sm text-foreground">{row.feature}</div>
              <div className="grid gap-1.5 text-xs">
                <div className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-2 text-muted-foreground">
                  <span className="shrink-0 font-medium">Daftar / Excel:</span>
                  <span className="inline-flex items-center gap-1 text-right">
                    <X className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                    {row.excel}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-2 text-muted-foreground">
                  <span className="shrink-0 font-medium">Og&apos;ir dasturlar:</span>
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

        {/* Desktop comparison table */}
        <Card className="hidden md:block rounded-2xl border-border/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-muted/60 border-b border-border/70">
                <tr>
                  <th className="p-3.5 font-bold">Imkoniyat</th>
                  <th className="p-3.5 font-semibold text-muted-foreground">Daftar / Excel</th>
                  <th className="p-3.5 font-semibold text-muted-foreground">
                    Og&apos;ir dasturlar
                  </th>
                  <th className="p-3.5 font-extrabold text-primary bg-primary/5">AvtoStock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {COMPARISON_ROWS.map((row) => (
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
    </>
  );
}
