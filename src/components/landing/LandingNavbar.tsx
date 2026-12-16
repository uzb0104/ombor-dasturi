import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Menu, Moon, Sun, X } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { usePwaInstall } from "@/lib/usePwaInstall";

interface LandingNavbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onScrollTo: (sectionId: string) => void;
}

export function LandingNavbar({ theme, onToggleTheme, onScrollTo }: LandingNavbarProps) {
  const { canInstall, promptInstall } = usePwaInstall();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigateSection = (id: string) => {
    setMobileOpen(false);
    onScrollTo(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <BrandLogo subtitle="Avto ehtiyot qismlar ERP" />

        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <button
            type="button"
            onClick={() => onScrollTo("features")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Imkoniyatlar
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("audience")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Kimlar uchun
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("pricing")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Tariflar
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("faq")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Savollar
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("demo-form")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Aloqa
          </button>
        </nav>

        <div className="flex items-center gap-2">
          {canInstall && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="hidden sm:inline-flex gap-1.5 text-primary"
              onClick={() => void promptInstall()}
              title="Noutbuk yoki telefonga ilova sifatida o'rnatish"
            >
              <Download className="h-4 w-4" />
              Ilovani o&apos;rnatish
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleTheme}
            aria-label="Mavzuni almashtirish"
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
            Demo olish
          </Button>
          <Button asChild size="sm">
            <Link to="/login">Tizimga kirish</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menyu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-border/60 bg-background/95 px-4 py-3 space-y-2">
          <div className="grid grid-cols-2 gap-1.5 text-sm">
            {[
              ["features", "Imkoniyatlar"],
              ["audience", "Kimlar uchun"],
              ["pricing", "Tariflar"],
              ["faq", "Savollar"],
              ["demo-form", "Aloqa"],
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
              Demo olish
            </Button>
            {canInstall && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="flex-1 gap-1.5"
                onClick={() => {
                  setMobileOpen(false);
                  void promptInstall();
                }}
              >
                <Download className="h-4 w-4" />
                Ilovani o&apos;rnatish
              </Button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
