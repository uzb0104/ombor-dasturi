import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card } from "@/components/ui/card";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Phone,
  Send,
  Sparkles,
  Warehouse,
} from "lucide-react";
import { BrandLogo, BrandMark } from "@/components/common/BrandLogo";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { apiGetPlatformContact } from "@/lib/api";
import {
  formatTelegramDisplay,
  normalizeTelegramHref,
  normalizeTelHref,
} from "@/lib/platform-contact";
import type { PlatformContactSettings } from "@/lib/types";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const t = useT();
  const navigate = useNavigate();
  const login = useStore((s) => s.login);
  const demoLogin = useStore((s) => s.demoLogin);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [blockedError, setBlockedError] = useState<string | null>(null);
  const [platformContact, setPlatformContact] = useState<PlatformContactSettings | null>(null);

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

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setBlockedError(null);
    try {
      const ok = await login(email, password, remember);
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
        toast.error("Server yuklanmoqda. Iltimos, 10-15 soniya kutib qayta urinib ko'ring.", {
          duration: 6000,
        });
      } else {
        toast.error(t("login.serverError"));
      }
    }
    setLoading(false);
  };

  const handleDemoLogin = async () => {
    setDemoLoading(true);
    setBlockedError(null);
    try {
      await demoLogin();
      toast.success("Demo do'konga muvaffaqiyatli kirdingiz!");
      navigate({ to: "/dashboard" });
    } catch {
      toast.error("Demo do'konga kirishda xatolik. Birozdan so'ng qayta urinib ko'ring.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      <div className="hidden lg:flex relative overflow-hidden bg-sidebar text-sidebar-foreground p-12 flex-col justify-between">
        <BrandLogo size="lg" subtitle={t("login.brandSubtitle")} />
        <div className="space-y-4 max-w-md relative z-10">
          <h2 className="text-4xl font-bold leading-tight">{t("login.tagline")}</h2>
          <p className="text-sm opacity-80">{t("login.taglineDesc")}</p>
          <div className="grid grid-cols-3 gap-3 pt-4">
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
                className="rounded-xl bg-sidebar-accent/30 p-3 border border-sidebar-border space-y-1.5"
              >
                <Icon className="h-5 w-5 text-primary" />
                <div className="text-sm font-semibold leading-tight">{title}</div>
                <div className="text-[11px] opacity-70 leading-snug">{desc}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-primary/30 blur-3xl" />
        <div className="text-xs opacity-50 relative z-10">
          © {new Date().getFullYear()} AvtoStock
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <Card className="w-full max-w-md p-8 card-elevated rounded-2xl">
          <div className="text-center mb-6">
            <BrandMark className="lg:hidden h-12 w-12 mx-auto mb-3" />
            <h1 className="text-2xl font-bold tracking-tight">{t("login.title")}</h1>
            <p className="text-sm text-muted-foreground mt-1">{t("login.subtitle")}</p>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email yoki Login</Label>
              <Input
                id="email"
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@avtostock.uz yoki login"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">{t("login.password")}</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox checked={remember} onCheckedChange={(v) => setRemember(!!v)} />
                {t("login.remember")}
              </label>
            </div>
            <Button type="submit" className="w-full h-11" disabled={loading || demoLoading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("login.submit")}
            </Button>
          </form>

          <div className="mt-4 pt-4 border-t border-border/60 space-y-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleDemoLogin()}
              disabled={loading || demoLoading}
              className="w-full h-10 gap-2 border-primary/40 bg-primary/5 hover:bg-primary/10 text-primary font-semibold"
            >
              {demoLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Demo do&apos;konni ko&apos;rish (1 bosishda)
            </Button>
            <p className="text-[11px] text-center text-muted-foreground">
              Demo kirish: <span className="font-mono text-foreground">demo@avtostock.uz</span> /{" "}
              <span className="font-mono text-foreground">demo123</span>
            </p>
          </div>

          <div className="mt-3 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              Bosh sahifaga qaytish
            </Link>
          </div>

          {blockedError && (
            <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-2 text-amber-900 dark:text-amber-200">
              <div className="flex items-start gap-2 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>{blockedError}</span>
              </div>
              {platformContact?.paymentCardNumber && (
                <div className="rounded-lg border border-amber-500/30 bg-background/70 px-2.5 py-1.5 space-y-0.5">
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

          {(platformContact?.supportPhone || platformContact?.supportTelegram) && (
            <div className="mt-5 pt-4 border-t border-border/60 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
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
                    className="inline-flex items-center gap-1.5 text-primary hover:underline"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {formatTelegramDisplay(platformContact.supportTelegram)}
                  </a>
                )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
