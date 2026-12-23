import { useEffect, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { SAAS_PLANS } from "@/lib/constants";
import { getAuthenticatedRedirectPath, isDesktopOrAppMode } from "@/lib/app-mode";
import { apiGetAuthPlans, apiGetPlatformContact } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { PlatformContactSettings, SaasPlanConfig } from "@/lib/types";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { LandingHeroAndFeatures } from "@/components/landing/LandingHeroAndFeatures";
import { LandingWorkflowAndFaq } from "@/components/landing/LandingWorkflowAndFaq";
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
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar theme={theme} onToggleTheme={toggleTheme} onScrollTo={scrollTo} />
      <main>
        <LandingHeroAndFeatures onScrollToDemo={() => scrollTo("demo-form")} />
        <LandingWorkflowAndFaq />
        <LandingPricingAndDemo plans={plans} contact={contact} />
      </main>
      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} AvtoStock · Avto-biznes uchun ombor, savdo va POS boshqaruvi
      </footer>
    </div>
  );
}
