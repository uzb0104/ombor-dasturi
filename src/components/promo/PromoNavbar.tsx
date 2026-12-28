import { Link } from "@tanstack/react-router";
import { ArrowRight, Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { LangSwitcher } from "@/components/layout/LangSwitcher";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";

interface PromoNavbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onScrollTo: (id: string) => void;
}

export function PromoNavbar({ theme, onToggleTheme, onScrollTo }: PromoNavbarProps) {
  const { tr } = useLocale();
  const navItems = [
    { id: "promo-sectors", label: tr("Sohalar", "Сферы") },
    { id: "promo-showcase", label: tr("Imkoniyatlar", "Возможности") },
    { id: "promo-compare", label: tr("Taqqoslash", "Сравнение") },
    { id: "pricing", label: tr("Tariflar", "Тарифы") },
    { id: "faq", label: tr("FAQ", "FAQ") },
  ] as const;

  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
        <Link to="/" className="inline-flex items-center min-w-0 shrink overflow-hidden">
          <BrandLogo
            subtitle={tr("Avto · Qurilish · Savdo POS", "Авто · Строй · Торговля POS")}
            subtitleClassName="hidden sm:block"
          />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onScrollTo(item.id)}
              className="hover:text-foreground transition cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <LangSwitcher />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 sm:h-9 sm:w-9"
            onClick={onToggleTheme}
            aria-label={tr("Mavzuni almashtirish", "Сменить тему")}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
          >
            <Link to="/login">{tr("Kirish", "Войти")}</Link>
          </Button>
          <Button
            size="sm"
            onClick={() => onScrollTo("demo-form")}
            className="h-8 px-2.5 text-xs gap-1 sm:h-9 sm:px-3 sm:text-sm sm:gap-1.5"
          >
            <span className="sm:hidden">{tr("Demo", "Демо")}</span>
            <span className="hidden sm:inline">{tr("Demo olish", "Получить демо")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <nav className="flex md:hidden items-center justify-between gap-2 overflow-x-auto border-t border-border/40 px-3 py-1.5 text-xs font-medium text-muted-foreground no-scrollbar">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onScrollTo(item.id)}
            className="shrink-0 rounded-md px-2 py-1 hover:bg-muted/50 hover:text-foreground transition cursor-pointer"
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
