import { Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, Layers, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";
import { HeroDevicesShowcase } from "./HeroDevicesShowcase";

interface PromoHeroSectionProps {
  onScrollToShowcase: () => void;
}

export function PromoHeroSection({ onScrollToShowcase }: PromoHeroSectionProps) {
  const { isRu, tr } = useLocale();

  return (
    <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-primary/10 via-background to-background">
      {/* Ambient radial lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-12 right-0 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
        <div className="grid gap-8 sm:gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-5 min-w-0">
            <h1 className="text-[28px] leading-[1.14] font-black tracking-tight text-foreground sm:text-[40px] lg:text-[44px] lg:leading-[1.12]">
              {isRu ? (
                <>
                  Полный контроль магазина и склада{" "}
                  <span className="bg-gradient-to-r from-primary via-sky-400 to-emerald-400 bg-clip-text text-transparent">
                    в реальном времени
                  </span>
                </>
              ) : (
                <>
                  Do&apos;kon va omborni{" "}
                  <span className="bg-gradient-to-r from-primary via-sky-400 to-emerald-400 bg-clip-text text-transparent">
                    real vaqtda
                  </span>{" "}
                  nazoratga oling
                </>
              )}
            </h1>

            <p className="max-w-lg text-sm sm:text-base text-muted-foreground leading-relaxed">
              {isRu ? (
                <>
                  <strong>AvtoStock</strong> — теперь не только автозапчасти! Единая быстрая касса,
                  склад, долги и Telegram-контроль 24/7 для <strong>стройматериалов</strong>,{" "}
                  <strong>автозапчастей</strong> и <strong>общей/оптовой торговли</strong>.
                </>
              ) : (
                <>
                  <strong>AvtoStock</strong> — endi faqat avto-zapchast emas!{" "}
                  <strong>Qurilish mollari</strong>, <strong>Avto ehtiyot qismlar</strong> va{" "}
                  <strong>Umumiy/Ulgurji savdo</strong> do‘konlari uchun yagona tezkor kassa, ombor,
                  qarzlar va 24/7 Telegram nazorati.
                </>
              )}
            </p>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-3 pt-1">
              <Button
                size="lg"
                onClick={onScrollToShowcase}
                className="w-full sm:w-auto px-2.5 sm:px-5 text-xs min-[390px]:text-sm gap-1.5 sm:gap-2 font-bold shadow-md"
              >
                <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span className="truncate">{tr("Imkoniyatlar", "Возможности")}</span>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full sm:w-auto px-2.5 sm:px-5 text-xs min-[390px]:text-sm gap-1.5 sm:gap-2 font-semibold bg-card/60 hover:bg-card"
              >
                <Link to="/login">
                  <span className="truncate">{tr("Tizimga kirish", "Войти в систему")}</span>
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                </Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                {tr("Telefon va kompyuterda ishlaydi", "Работает на телефоне и ПК")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                {tr("10 daqiqada ishga tushadi", "Запуск за 10 минут")}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              {[
                {
                  label: tr("Qidiruv tezligi", "Поиск товара"),
                  value: tr("2 soniya", "2 секунды"),
                  dot: "bg-sky-400",
                },
                {
                  label: tr("Telegram nazorat", "Telegram 24/7"),
                  value: tr("24/7 jonli", "Онлайн"),
                  dot: "bg-amber-400",
                },
                {
                  label: tr("Xavfsiz baza", "Надёжность"),
                  value: tr("100% bulut", "Облако"),
                  dot: "bg-emerald-400",
                },
                {
                  label: tr("Qurilmalar", "Устройства"),
                  value: tr("Tel · PC", "Тел · ПК"),
                  dot: "bg-indigo-400",
                },
              ].map((st) => (
                <div
                  key={st.label}
                  className="group rounded-xl border border-border/60 bg-card/75 backdrop-blur-sm px-3 py-2.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${st.dot} shrink-0`} />
                    <div className="text-sm font-extrabold text-foreground tracking-tight whitespace-nowrap">
                      {st.value}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <HeroDevicesShowcase />
        </div>
      </div>

      <div className="border-t border-border/50 bg-muted/25">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 sm:gap-3 text-center sm:text-left text-xs text-muted-foreground">
          <span className="inline-flex items-center justify-center sm:justify-start gap-1.5">
            <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
            {tr(
              "Do'kon sohasi bir tugmada almashadi: Avto-zapchast · Qurilish mollari · Umumiy savdo",
              "Профиль магазина переключается в один клик: Автозапчасти · Стройматериалы · Общая торговля",
            )}
          </span>
          <span>
            {tr(
              "Excel / MoySklad bazangizni bepul ko'chirib beramiz",
              "Бесплатно перенесём вашу базу из Excel / МойСклад",
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
