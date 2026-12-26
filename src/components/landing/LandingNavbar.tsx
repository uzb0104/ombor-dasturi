import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, Moon, Sun, X } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { LangSwitcher } from "@/components/layout/LangSwitcher";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";

interface LandingNavbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onScrollTo: (sectionId: string) => void;
}

export function LandingNavbar({ theme, onToggleTheme, onScrollTo }: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { tr } = useLocale();

  const navigateSection = (id: string) => {
    setMobileOpen(false);
    onScrollTo(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <BrandLogo subtitle={tr("Savdo, Ombor & POS Tizimi", "Система торговли, склада и POS")} />

        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <button
            type="button"
            onClick={() => onScrollTo("features")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            {tr("Imkoniyatlar", "Возможности")}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("audience")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            {tr("Kimlar uchun", "Для кого")}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("pricing")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            {tr("Tariflar", "Тарифы")}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("faq")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            {tr("Savollar", "Вопросы")}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("demo-form")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            {tr("Aloqa", "Контакты")}
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <LangSwitcher />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleTheme}
            aria-label={tr("Mavzuni almashtirish", "Сменить тему")}
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => onScrollTo("demo-form")}
          >
            {tr("Demo olish", "Получить демо")}
          </Button>
          <Button asChild size="sm">
            <Link to="/login">{tr("Tizimga kirish", "Войти")}</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={tr("Menyu", "Меню")}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-border/60 bg-background/95 px-4 py-3 space-y-2">
          <div className="grid grid-cols-2 gap-1.5 text-sm">
            {[
              ["features", tr("Imkoniyatlar", "Возможности")],
              ["audience", tr("Kimlar uchun", "Для кого")],
              ["pricing", tr("Tariflar", "Тарифы")],
              ["faq", tr("Savollar", "Вопросы")],
              ["demo-form", tr("Aloqa", "Контакты")],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateSection(id)}
                className="rounded-lg px-3 py-2 text-left text-muted-foreground hover:bg-muted hover:text-foreground transition"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-border/50">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => navigateSection("demo-form")}
            >
              {tr("Demo olish", "Получить демо")}
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
