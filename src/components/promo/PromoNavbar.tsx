import { Link } from "@tanstack/react-router";
import { ArrowRight, Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";

interface PromoNavbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onScrollTo: (id: string) => void;
}

export function PromoNavbar({ theme, onToggleTheme, onScrollTo }: PromoNavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="shrink-0">
          <BrandLogo subtitle="Avto · Qurilish · Savdo POS" />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <button
            type="button"
            onClick={() => onScrollTo("promo-showcase")}
            className="hover:text-foreground transition cursor-pointer"
          >
            Imkoniyatlar
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("promo-sectors")}
            className="hover:text-foreground transition cursor-pointer"
          >
            Sohalar
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("promo-compare")}
            className="hover:text-foreground transition cursor-pointer"
          >
            Taqqoslash
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("pricing")}
            className="hover:text-foreground transition cursor-pointer"
          >
            Tariflar
          </button>
          <button
            type="button"
            onClick={() => onScrollTo("faq")}
            className="hover:text-foreground transition cursor-pointer"
          >
            FAQ
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleTheme}
            aria-label="Mavzuni almashtirish"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <Link to="/login">Kirish</Link>
          </Button>
          <Button size="sm" onClick={() => onScrollTo("demo-form")} className="gap-1.5">
            <span>Demo olish</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </header>
  );
}
