import { Link } from "@tanstack/react-router";
import { Car, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingNavbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onScrollTo: (sectionId: string) => void;
}

export function LandingNavbar({ theme, onToggleTheme, onScrollTo }: LandingNavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight">
              Ombor<span className="text-primary">X</span>
            </div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Avto ehtiyot qismlar ERP
            </div>
          </div>
        </div>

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
            onClick={() => onScrollTo("demo-form")}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Aloqa
          </button>
        </nav>

        <div className="flex items-center gap-2">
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
        </div>
      </div>
    </header>
  );
}
