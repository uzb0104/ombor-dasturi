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

type ShowcaseTab = "pos" | "telegram" | "docs" | "devices";

export function PromoShowcaseSection() {
  const [tab, setTab] = useState<ShowcaseTab>("pos");

  return (
    <section id="promo-showcase" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-2xl text-center space-y-2 mb-8">
        <Badge variant="secondary" className="text-xs">
          Jonli tizim ko‘rgazmasi
        </Badge>
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          AvtoStock ichida hamma narsa tayyor
        </h2>
        <p className="text-sm text-muted-foreground sm:text-base">
          Kassadan tortib Telegram bot hisobotlari, A4 hujjatlar va telefon ilovasigacha — har bir
          modulni ko‘rib chiqing.
        </p>
      </div>

      {/* Interactive Module Selector */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-6">
        {(
          [
            { id: "pos", label: "POS Kassa & Chek", icon: ShoppingCart },
            { id: "telegram", label: "24/7 Telegram Bot", icon: Bot },
            { id: "docs", label: "A4 Nakladnoy & Sverka", icon: FileText },
            { id: "devices", label: "Telefon · PC · Web", icon: Smartphone },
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
                Tezkor kassa · F2 / F4 / F9
              </Badge>
              <h3 className="text-xl sm:text-2xl font-bold">
                2 soniyada qidiruv, kasr miqdor va 1 bosishda Xprinter cheki
              </h3>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Chakana va Optom narxlar:</strong> savat tepasida 1 tugma bilan ulgurji
                    narxga o‘tish.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Moslashuvchan to‘lov:</strong> Naqd, Karta, O‘tkazma, Aralash (Naqd +
                    Karta) va Qarzga sotuv.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Chek tanlovi (Ha / Yo‘q):</strong> POS printer bo‘lmasa ham savdoni
                    cheksiz saqlash, bo‘lsa 80mm / 58mm Xprinter’dan to‘g‘ridan-to‘g‘ri chiqarish.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Kechiktirish va Zakaz:</strong> navbat kutayotgan mijoz chekini ushlab
                    turish yoki oldindan band qilish.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 sm:p-5 space-y-3 min-w-0">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Kassa Savati · Qurilish / Avto</span>
                <span className="text-emerald-600 dark:text-emerald-400">F9 · Yakunlash</span>
              </div>
              <div className="rounded-xl border border-border/60 bg-background p-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="font-semibold">Kabel VVGng 3x2.5 (12.5 metr)</span>
                  <span className="font-bold">175,000 so&apos;m</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Sement M400 (10 qop)</span>
                  <span>460,000 so&apos;m</span>
                </div>
                <div className="border-t border-border/60 pt-2 flex justify-between font-extrabold text-sm">
                  <span>JAMI TO&apos;LOV:</span>
                  <span className="text-primary">635,000 so&apos;m</span>
                </div>
              </div>
              <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Printer className="h-4 w-4 text-primary" />
                  Chek chiqarish kerakmi?
                </span>
                <div className="flex gap-1.5">
                  <span className="rounded-md border border-border bg-background px-2 py-0.5 font-medium">
                    Yo&apos;q, saqlash
                  </span>
                  <span className="rounded-md bg-primary px-2 py-0.5 text-primary-foreground font-bold">
                    Ha (80mm)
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
                Egasi do‘konda bo‘lmasa ham nazorat
              </Badge>
              <h3 className="text-xl sm:text-2xl font-bold">
                Har kechqurun hisobot va shubhali harakatlar Telegram&apos;ga keladi
              </h3>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Kechki avtomatik hisobot:</strong> savdo, naqd, karta, qarz, xarajat va
                    sof foyda.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Anti-o‘g‘rilik signallari:</strong> sotuv o‘chirilsa, katta chegirma
                    berilsa yoki tovar qaytarilsa darhol xabar keladi.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Bot ichidan qidiruv:</strong> botga tovar nomini yozsangiz, barcha
                    filialdagi qoldiq va narxini chiqaradi.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border/70 bg-slate-950 text-slate-100 p-4 sm:p-5 font-mono text-xs space-y-2 shadow-inner min-w-0">
              <div className="text-sky-400 font-bold">🤖 AvtoStock Bot — Kunlik hisobot</div>
              <div className="text-slate-400">━━━━━━━━━━━━━━</div>
              <div>💰 Jami savdo: 14,850,000 so&apos;m (28 ta chek)</div>
              <div>💵 Naqd: 8,200,000 · 💳 Karta: 4,900,000</div>
              <div>📝 Nasiya (Qarz): 1,750,000 so&apos;m</div>
              <div className="text-emerald-400 font-bold">📈 Sof foyda: +3,120,000 so&apos;m</div>
              <div className="text-amber-400">⚠️ Kam qolgan tovarlar: 6 xil</div>
            </div>
          </div>
        )}

        {tab === "docs" && (
          <div className="grid gap-5 sm:gap-6 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4 min-w-0">
              <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-0">
                Ulgurji savdo va Prorablar uchun
              </Badge>
              <h3 className="text-xl sm:text-2xl font-bold">
                Rasmiy A4 Nakladnoy, Akt Sverka va Nelikvid tahlili
              </h3>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>A4 Yuk xati (Nakladnoy):</strong> mijoz, filial, birlik
                    (`metr/qop/dona`) va imzo joyi bilan chop etish.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Akt Sverka:</strong> har bir mijoz va ta’minotchi bilan Debet / Kredit /
                    Saldo tarixi va Excel eksport.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Nelikvid nazorati:</strong> 14, 30, 60, 90 kun sotilmagan tovarlar va
                    muzlagan mablag‘ hisoboti.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 sm:p-5 space-y-2.5 text-xs min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                <span>AKT SVERKA · Prorab Jasur</span>
                <span className="text-primary">A4 / Excel</span>
              </div>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-background p-2 border border-border/60">
                  <div className="text-[10px] text-muted-foreground">Oldi (Debet)</div>
                  <div className="font-bold mt-0.5">24,500,000</div>
                </div>
                <div className="rounded-lg bg-background p-2 border border-border/60">
                  <div className="text-[10px] text-muted-foreground">To&apos;ladi</div>
                  <div className="font-bold text-emerald-600 mt-0.5">21,000,000</div>
                </div>
                <div className="rounded-lg bg-background p-2 border border-border/60">
                  <div className="text-[10px] text-muted-foreground">Qoldiq</div>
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
              <h4 className="font-bold text-base">Android Telefon (APK &amp; Web)</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Do‘konda yurib tovar sotish, narx tekshirish, kamera orqali shtrix-kod skanerlash va
                qoldiqni ko‘rish.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/25 p-5 space-y-2">
              <Monitor className="h-6 w-6 text-primary" />
              <h4 className="font-bold text-base">Kompyuter (.exe &amp; Brauzer)</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Kassa kompyuteriga 80mm / 58mm Xprinter, barkod printer va USB skanerni ulab tezkor
                ishlatish.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/25 p-5 space-y-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              <h4 className="font-bold text-base">Xavfsiz Bulut + Rollarga bo‘lish</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Sotuvchiga tan narx va umumiy foyda ko‘rinmaydi, zararga sotish bloklanadi, har bir
                o‘chirish auditga yoziladi.
              </p>
            </div>
          </div>
        )}
      </Card>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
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
        ].map((f) => {
          const Icon = f.icon;
          return (
            <Card key={f.title} className="p-4 rounded-2xl border-border/60 flex gap-3 items-start">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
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
