import {
  createFileRoute,
  Outlet,
  redirect,
  isRedirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { useStore } from "@/lib/store";
import { getToken } from "@/lib/api";
import { hasRoutePermission } from "@/lib/constants";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n";

export const Route = createFileRoute("/_app")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    // JWT token mavjudligini tekshiramiz
    const token = getToken();
    if (!token) {
      // Zustand keshida ham tekshiramiz (tezkor redirect)
      const raw = window.localStorage.getItem("autoerp-pro-v2");
      if (!raw) throw redirect({ to: "/login" });
      let parsed: { state?: { user?: unknown } } | null = null;
      try {
        parsed = JSON.parse(raw) as { state?: { user?: unknown } };
      } catch (e) {
        if (isRedirect(e)) throw e;
        throw redirect({ to: "/login" });
      }
      if (!parsed?.state?.user) throw redirect({ to: "/login" });
    }
  },
  component: AppLayout,
});

function AppLayout() {
  const t = useT();
  const { tr } = useLocale();
  const user = useStore((s) => s.user);
  const activeStoreId = useStore((s) => s.activeStoreId);
  const restoreSession = useStore((s) => s.restoreSession);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [hydrated, setHydrated] = useState(false);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    // Zustand persist hydration + session restore
    setHydrated(true);
    // Sahifa yangilanganda sessiyani backenddan tekshiramiz
    restoreSession().finally(() => setRestoring(false));
  }, [restoreSession]);

  useEffect(() => {
    // Faqat hydration tugagach va restore tugagach, user yo'q bo'lsa login'ga yo'naltiramiz
    if (hydrated && !restoring && !user) {
      navigate({ to: "/login" });
    }
  }, [hydrated, restoring, user, navigate]);

  // Hydration kutilmoqda
  if (!hydrated) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">{t("common.loading")}</span>
        </div>
      </div>
    );
  }

  // Restoring va user mavjud — app'ni ko'rsatamiz (background'da session tekshiriladi)
  // Restoring va user yo'q — loading ko'rsatamiz
  // Restore tugagan va user yo'q — login'ga yo'naltiramiz (useEffect orqali)
  if (!user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">{t("common.loading")}</span>
        </div>
      </div>
    );
  }

  const allowed = hasRoutePermission(user, pathname, activeStoreId);
  const isPureSuperBlocked = user.role === "SuperAdmin" && !activeStoreId;
  const fallbackRoute =
    user.role === "SuperAdmin" ? "/stores" : user.permissions?.[0] || "/settings";

  return (
    <AppShell>
      {allowed ? (
        <Outlet />
      ) : (
        <Card className="p-8 max-w-md mx-auto mt-10 rounded-2xl text-center space-y-4">
          <ShieldAlert className="h-10 w-10 text-destructive mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold">
              {isPureSuperBlocked
                ? tr("Tekshirish rejimi faol emas", "Режим проверки не активен")
                : tr("Kirish taqiqlangan", "Доступ запрещён")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {isPureSuperBlocked
                ? tr(
                    "Do'kon ichki bo'limlarini ko'rish uchun avval Do'konlar ro'yxatidan biror do'konda 'Kirish' tugmasini bosing.",
                    "Чтобы просмотреть внутренние разделы магазина, нажмите кнопку «Войти» рядом с нужным магазином.",
                  )
                : tr(
                    "Sizda ushbu bo'limga kirish ruxsati mavjud emas.",
                    "У вас нет доступа к этому разделу.",
                  )}
            </p>
          </div>
          <Button onClick={() => navigate({ to: fallbackRoute })}>
            {isPureSuperBlocked
              ? tr("Do'konlar paneliga o'tish", "Перейти к списку магазинов")
              : tr("Ruxsat etilgan sahifaga o'tish", "Перейти в доступный раздел")}
          </Button>
        </Card>
      )}
    </AppShell>
  );
}
