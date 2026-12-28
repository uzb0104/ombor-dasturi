import { useEffect, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { SAAS_PLANS } from "@/lib/constants";
import { getAuthenticatedRedirectPath, isDesktopOrAppMode } from "@/lib/app-mode";
import { apiGetAuthPlans, apiGetPlatformContact } from "@/lib/api";
import { useStore } from "@/lib/store";
import { useLocale } from "@/lib/i18n";
import type { PlatformContactSettings, SaasPlanConfig } from "@/lib/types";
import { PromoNavbar } from "@/components/promo/PromoNavbar";
import { PromoHeroSection } from "@/components/promo/PromoHeroSection";
import { PromoShowcaseSection } from "@/components/promo/PromoShowcaseSection";
import {
  PromoComparisonSection,
  PromoSectorsSection,
} from "@/components/promo/PromoSectorsAndComparison";
import { LandingFaqSection } from "@/components/landing/LandingWorkflowAndFaq";
import { LandingPricingAndDemo } from "@/components/landing/LandingPricingAndDemo";

const FALLBACK_PLANS: SaasPlanConfig[] = Object.entries(SAAS_PLANS).map(([id, p]) => ({
  id,
  label: p.label,
  monthlyPrice: p.monthlyPrice,
  maxUsers: p.maxUsers,
  maxBranches: p.maxBranches,
  description: p.description,
  modules: p.modules,
}));

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    const target = getAuthenticatedRedirectPath();
    if (target) {
      throw redirect({ to: target });
    }
    if (isDesktopOrAppMode()) {
      throw redirect({ to: "/login" });
    }
  },
  component: LandingPage,
});

function LandingPage() {
  const { tr } = useLocale();
  const theme = useStore((s) => s.theme);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const [plans, setPlans] = useState<SaasPlanConfig[]>(FALLBACK_PLANS);
  const [contact, setContact] = useState<PlatformContactSettings | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    let active = true;
    Promise.all([apiGetAuthPlans().catch(() => null), apiGetPlatformContact().catch(() => null)])
      .then(([pList, cData]) => {
        if (!active) return;
        if (Array.isArray(pList) && pList.length > 0) setPlans(pList);
        if (cData) setContact(cData);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground overflow-x-clip">
      <PromoNavbar theme={theme} onToggleTheme={toggleTheme} onScrollTo={scrollTo} />
      <main className="flex-1">
        <PromoHeroSection onScrollToShowcase={() => scrollTo("promo-showcase")} />
        <PromoSectorsSection />
        <PromoShowcaseSection />
        <PromoComparisonSection />
        <LandingFaqSection />
        <LandingPricingAndDemo plans={plans} contact={contact} />
      </main>
      <footer className="shrink-0 border-t border-border/60 py-6 px-4 text-center text-xs text-muted-foreground overflow-hidden">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>
            © {new Date().getFullYear()} AvtoStock ·{" "}
            {tr(
              "Avto-zapchast, Qurilish mollari va Savdo do'konlari uchun ombor & POS tizimi",
              "Система склада и POS для автозапчастей, стройматериалов и торговых магазинов",
            )}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            <a
              href="https://www.instagram.com/avtostock.uz/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground/80 hover:text-primary transition-colors"
            >
              Instagram: @avtostock.uz
            </a>
            <a
              href="https://t.me/avtostock_uz"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground/80 hover:text-primary transition-colors"
            >
              Telegram: @avtostock_uz
            </a>
            <a
              href="https://t.me/avtostock_app_bot"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground/80 hover:text-primary transition-colors"
            >
              Bot: @avtostock_app_bot
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
