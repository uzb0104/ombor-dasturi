import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Moon,
  Phone,
  Send,
  ShieldCheck,
  Sun,
  User,
  Warehouse,
} from "lucide-react";
import { BrandLogo, BrandMark } from "@/components/common/BrandLogo";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocale, useT } from "@/lib/i18n";
import { LangSwitcher } from "@/components/layout/LangSwitcher";
import { getAuthenticatedRedirectPath, isDesktopOrAppMode } from "@/lib/app-mode";
import { apiGetPlatformContact } from "@/lib/api";
import {
  formatTelegramDisplay,
  normalizeTelegramHref,
  normalizeTelHref,
} from "@/lib/platform-contact";
import type { PlatformContactSettings } from "@/lib/types";

export const Route = createFileRoute("/login")({
  beforeLoad: () => {
    const target = getAuthenticatedRedirectPath();
    if (target) {
      throw redirect({ to: target });
    }
  },
  component: LoginPage,
});

function LoginPage() {
  const t = useT();
  const { tr } = useLocale();
  const navigate = useNavigate();
  const login = useStore((s) => s.login);
  const theme = useStore((s) => s.theme);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [blockedError, setBlockedError] = useState<string | null>(null);
  const [platformContact, setPlatformContact] = useState<PlatformContactSettings | null>(null);
  const [isAppMode] = useState(() => isDesktopOrAppMode());

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    let active = true;
    apiGetPlatformContact()
      .then((res) => {
        if (active && res) setPlatformContact(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const performLogin = async () => {
    if (loading) return;
    if (!email.trim() || !password) {
      toast.error(tr("Login va parolni kiriting", "Введите логин и пароль"));
      return;
    }
    setLoading(true);
    setBlockedError(null);
    try {
      const ok = await login(email, password, true);
      if (ok) {
        toast.success(t("login.success"));
        const loggedUser = useStore.getState().user;
        if (loggedUser?.role === "SuperAdmin") {
          navigate({ to: "/stores" });
        } else if (
          loggedUser?.role === "Admin" ||
          loggedUser?.permissions?.includes("/dashboard")
        ) {
          navigate({ to: "/dashboard" });
        } else {
          navigate({ to: loggedUser?.permissions?.[0] || "/settings" });
        }
      } else toast.error(t("login.fail"));
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: number }).status)
          : undefined;
      const message =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message?: string }).message)
          : "";

      if (status === 403 && message) {
        setBlockedError(message);
        toast.error(message, { duration: 6000 });
      } else if (!status || message.includes("fetch")) {
        toast.error(
          tr(
            "Server yuklanmoqda. Iltimos, 10-15 soniya kutib qayta urinib ko'ring.",
            "Сервер запускается. Подождите 10–15 секунд и попробуйте снова.",
          ),
          {
            duration: 6000,
          },
        );
      } else {
        toast.error(t("login.serverError"));
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.05fr_0.95fr] bg-background">
      {/* Left Desktop Showcase Panel */}
      <div className="hidden lg:flex relative overflow-hidden bg-slate-950 text-slate-50 p-12 flex-col justify-between border-r border-white/10">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div className="absolute -top-28 -left-24 h-80 w-80 rounded-full bg-primary/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-28 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between">
          <BrandLogo
            size="lg"
            subtitle={t("login.brandSubtitle")}
            className="text-white"
            subtitleClassName="text-slate-400 opacity-100"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            {tr("24/7 Xavfsiz", "24/7 Защита")}
          </span>
        </div>

        <div className="space-y-6 max-w-lg relative z-10">
          <div className="space-y-3">
            <h2 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-white">
              {t("login.tagline")}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">{t("login.taglineDesc")}</p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              {
                icon: Warehouse,
                title: t("login.feature1Title"),
                desc: t("login.feature1Desc"),
              },
              {
                icon: BarChart3,
                title: t("login.feature2Title"),
                desc: t("login.feature2Desc"),
              },
              {
                icon: Send,
                title: t("login.feature3Title"),
                desc: t("login.feature3Desc"),
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl bg-white/[0.04] backdrop-blur-sm p-3.5 border border-white/10 space-y-2"
              >
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-primary/20 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="text-sm font-bold leading-tight text-white">{title}</div>
                <div className="text-[11px] text-slate-400 leading-snug">{desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-500 relative z-10 flex items-center justify-between">
          <span>© {new Date().getFullYear()} AvtoStock</span>
          <span>{tr("Ombor · Kassa · Telegram nazorat", "Склад · Касса · Telegram-контроль")}</span>
        </div>
      </div>

      {/* Right Sign-In Area */}
      <div className="relative flex flex-col justify-center items-center px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] sm:p-8 bg-gradient-to-b from-primary/[0.06] via-background to-background">
        <div className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-4 sm:top-6 sm:right-6 flex items-center gap-2">
          <LangSwitcher />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-xl border-border/70 bg-card/80 backdrop-blur"
            onClick={toggleTheme}
            aria-label={tr("Mavzuni almashtirish", "Сменить тему")}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        <div className="w-full max-w-[420px] space-y-5">
          <div className="text-center lg:text-left space-y-2">
            <div className="lg:hidden inline-flex flex-col items-center gap-2 mb-1">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 border border-primary/20 shadow-sm">
                <BrandMark className="h-10 w-10" />
              </div>
              <span className="text-lg font-extrabold tracking-tight">
                Avto<span className="text-primary">Stock</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              {t("login.title")}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">{t("login.subtitle")}</p>
          </div>

          <Card className="p-5 sm:p-7 rounded-3xl border-border/80 bg-card/95 backdrop-blur shadow-2xl space-y-5">
            <div
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void performLogin();
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label
                  htmlFor="avtostock_login_id"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {tr("Login", "Логин")}
                </Label>
                <div className="relative group">
                  <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-focus-within:bg-primary group-focus-within:text-primary-foreground">
                    <User className="h-4 w-4" />
                  </div>
                  <Input
                    id="avtostock_login_id"
                    name="avtostock_login_id"
                    type="text"
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 pl-12 pr-4 rounded-xl bg-muted/35 border-border/80 text-sm font-medium focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary/40 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="avtostock_access_code"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {t("login.password")}
                </Label>
                <div className="relative group">
                  <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-focus-within:bg-primary group-focus-within:text-primary-foreground">
                    <Lock className="h-4 w-4" />
                  </div>
                  <Input
                    id="avtostock_access_code"
                    name="avtostock_access_code"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 pl-12 pr-12 rounded-xl bg-muted/35 border-border/80 text-sm font-medium focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary/40 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                    tabIndex={-1}
                    aria-label={
                      showPassword
                        ? tr("Parolni yashirish", "Скрыть пароль")
                        : tr("Parolni ko'rsatish", "Показать пароль")
                    }
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => void performLogin()}
                className="w-full h-12 rounded-xl text-sm sm:text-base font-bold gap-2 shadow-lg shadow-primary/25 hover:shadow-primary/35 transition-all"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <span>{t("login.submit")}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>

            {!isAppMode && (
              <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-2 text-xs">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {tr("Bosh sahifaga qaytish", "На главную")}
                </Link>
                <Link
                  to="/"
                  hash="demo-form"
                  className="text-primary font-semibold hover:underline"
                >
                  {tr("Demo so'rash", "Запросить демо")}
                </Link>
              </div>
            )}

            {blockedError && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs space-y-2 text-amber-900 dark:text-amber-200">
                <div className="flex items-start gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>{blockedError}</span>
                </div>
                {platformContact?.paymentCardNumber && (
                  <div className="rounded-xl border border-amber-500/30 bg-background/80 px-3 py-2 space-y-0.5">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <CreditCard className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="font-mono">{platformContact.paymentCardNumber}</span>
                    </div>
                    {(platformContact.paymentCardHolder || platformContact.paymentBankName) && (
                      <div className="text-[11px] text-muted-foreground">
                        {[platformContact.paymentCardHolder, platformContact.paymentBankName]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </Card>

          {(platformContact?.supportPhone || platformContact?.supportTelegram) && (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              {platformContact.supportPhone && normalizeTelHref(platformContact.supportPhone) && (
                <a
                  href={normalizeTelHref(platformContact.supportPhone) || undefined}
                  className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  {platformContact.supportPhone}
                </a>
              )}
              {platformContact.supportTelegram &&
                normalizeTelegramHref(platformContact.supportTelegram) && (
                  <a
                    href={normalizeTelegramHref(platformContact.supportTelegram) || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-primary font-medium hover:underline"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {formatTelegramDisplay(platformContact.supportTelegram)}
                  </a>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
