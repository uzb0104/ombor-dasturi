import { useEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Search,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  Menu,
  Store,
  LifeBuoy,
  Building2,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { daysUntilExpiry } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { apiGetActiveAnnouncements, apiGetPlatformContact } from "@/lib/api";
import type { PlatformContactSettings, SaasAnnouncement } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { NotificationModal } from "@/components/notifications/NotificationModal";
import { StoreSupportDialog } from "@/components/stores/StoreSupportDialog";
import { AppSidebar } from "./AppSidebar";
import { AppCommandSearch } from "./AppCommandSearch";
import { AppTopBanners } from "./AppTopBanners";
import { LangSwitcher } from "./LangSwitcher";
import { MobileBottomNav } from "./MobileBottomNav";

const MOBILE_ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard", title: "Bosh sahifa" },
  { prefix: "/sales", title: "Kassa (POS)" },
  { prefix: "/products", title: "Tovarlar" },
  { prefix: "/incoming", title: "Kirim" },
  { prefix: "/inventory", title: "Ostatka" },
  { prefix: "/debts", title: "Qarzlar" },
  { prefix: "/customers", title: "Mijozlar" },
  { prefix: "/suppliers", title: "Ta'minotchilar" },
  { prefix: "/categories", title: "Toifalar" },
  { prefix: "/reports", title: "Hisobotlar" },
  { prefix: "/transfers", title: "Filiallar" },
  { prefix: "/returns", title: "Vozvrat" },
  { prefix: "/stock-checks", title: "Reviziya" },
  { prefix: "/shifts", title: "Smenalar" },
  { prefix: "/barcode-print", title: "Barkod" },
  { prefix: "/telegram", title: "Telegram Bot" },
  { prefix: "/audit", title: "Audit" },
  { prefix: "/employees", title: "Xodimlar" },
  { prefix: "/settings", title: "Sozlamalar" },
  { prefix: "/stores", title: "Do'konlar" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const t = useT();
  const {
    user,
    logout,
    theme,
    toggleTheme,
    simpleMode,
    products,
    branches,
    stores,
    activeStoreId,
    switchActiveStore,
    activeBranch,
    switchActiveBranch,
  } = useStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportInitialTab, setSupportInitialTab] = useState<"new" | "contact" | "history">("new");
  const [platformContact, setPlatformContact] = useState<PlatformContactSettings | null>(null);
  const [now, setNow] = useState(new Date());
  const [dismissedExpiryWarning, setDismissedExpiryWarning] = useState(false);
  const [announcements, setAnnouncements] = useState<SaasAnnouncement[]>([]);
  const [dismissedAnnIds, setDismissedAnnIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem("autoerp-dismissed-announcements");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const productList = Array.isArray(products) ? products : [];
  const lowStock = productList.filter((p) => {
    const qty = getProductBranchQty(p, activeBranch, branches);
    return qty > 0 && qty <= p.minQty;
  });
  const outStock = productList.filter((p) => getProductBranchQty(p, activeBranch, branches) === 0);
  const totalNotifications = lowStock.length + outStock.length;

  const isSuperAdmin = user?.role === "SuperAdmin";
  const isInspectingStore = isSuperAdmin && Boolean(activeStoreId);
  const activeStoreObj = activeStoreId ? stores.find((s) => s.id === activeStoreId) : undefined;
  const storeDaysLeft =
    !isSuperAdmin && user?.storeExpiresAt ? daysUntilExpiry(user.storeExpiresAt) : null;
  const showStoreExpiryWarning =
    !dismissedExpiryWarning && storeDaysLeft !== null && storeDaysLeft >= 0 && storeDaysLeft <= 5;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (!user || user.role === "SuperAdmin") {
      setAnnouncements([]);
      return;
    }
    let cancelled = false;
    apiGetActiveAnnouncements()
      .then((list) => {
        if (!cancelled && Array.isArray(list)) {
          setAnnouncements(list);
        }
      })
      .catch(() => {});
    apiGetPlatformContact()
      .then((data) => {
        if (!cancelled && data) {
          setPlatformContact(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const dismissAnnouncement = (id: string) => {
    setDismissedAnnIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      try {
        window.localStorage.setItem("autoerp-dismissed-announcements", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const visibleAnnouncements = announcements.filter((a) => !dismissedAnnIds.includes(a.id));
  const mobileTitle =
    MOBILE_ROUTE_TITLES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`))
      ?.title || "AvtoStock";

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <div className="hidden md:block">
        <AppSidebar
          user={user}
          activeStoreId={activeStoreId}
          activeStoreName={activeStoreObj?.name}
          onCloseMobile={() => setMobileOpen(false)}
        />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10">
            <AppSidebar
              user={user}
              activeStoreId={activeStoreId}
              activeStoreName={activeStoreObj?.name}
              onCloseMobile={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center gap-1.5 sm:gap-3 border-b bg-card/80 backdrop-blur px-2.5 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:py-3">
          <button
            type="button"
            className="md:hidden h-9 w-9 grid place-items-center rounded-lg hover:bg-muted/60 shrink-0"
            onClick={() => setMobileOpen(true)}
            aria-label="Menyu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="md:hidden min-w-0 flex-1 pr-1">
            <div className="text-sm font-bold leading-tight truncate text-foreground">
              {mobileTitle}
            </div>
            {(activeStoreObj?.name || user?.storeName) && (
              <div className="text-[10px] text-muted-foreground truncate">
                {activeStoreObj?.name || user?.storeName}
              </div>
            )}
          </div>

          <div className="relative hidden md:block w-72" onClick={() => setSearchOpen(true)}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              readOnly
              placeholder={t("nav.search")}
              className="pl-9 bg-muted/40 border-transparent cursor-pointer hover:bg-muted/60 focus-visible:bg-background"
            />
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setSearchOpen(true)}
            aria-label={t("nav.search")}
          >
            <Search className="h-4 w-4" />
          </Button>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden lg:block text-xs text-muted-foreground tabular-nums px-2">
              {now.toLocaleString("uz-UZ", { dateStyle: "medium", timeStyle: "short" })}
            </div>

            {isSuperAdmin && !isInspectingStore && (
              <Badge
                variant="outline"
                className="hidden sm:inline-flex h-8 gap-1.5 px-2.5 text-xs border-primary/30 text-primary bg-primary/5"
              >
                <Store className="h-3.5 w-3.5 shrink-0" />
                SaaS Super Admin
              </Badge>
            )}

            {isInspectingStore && stores.length > 0 && (
              <Select
                value={activeStoreId || undefined}
                onValueChange={(v) => {
                  void switchActiveStore(v);
                }}
              >
                <SelectTrigger className="hidden sm:flex h-9 w-[175px] text-xs">
                  <Store className="h-3.5 w-3.5 mr-1.5 text-primary shrink-0" />
                  <SelectValue placeholder="Do'kon tanlang" />
                </SelectTrigger>
                <SelectContent>
                  {stores.map((st) => (
                    <SelectItem key={st.id} value={st.id}>
                      {st.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {user?.branch ? (
              <Badge
                variant="outline"
                className="hidden sm:inline-flex h-8 gap-1.5 px-2.5 text-xs border-primary/30 text-primary bg-primary/5"
                title="Siz biriktirilgan filial"
              >
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                {user.branch}
              </Badge>
            ) : (
              (!isSuperAdmin || isInspectingStore) &&
              !simpleMode &&
              branches.length > 0 && (
                <Select
                  value={activeBranch}
                  onValueChange={(v) => {
                    void switchActiveBranch(v);
                  }}
                >
                  <SelectTrigger className="hidden sm:flex h-9 w-[160px] text-xs">
                    <Building2 className="h-3.5 w-3.5 mr-1.5 text-primary shrink-0" />
                    <SelectValue placeholder="Filial tanlang" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha filiallar</SelectItem>
                    {branches.map((br) => (
                      <SelectItem key={br} value={br}>
                        {br}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            )}

            {user?.role === "Admin" && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs px-2.5"
                onClick={() => {
                  setSupportInitialTab("new");
                  setSupportModalOpen(true);
                }}
                title="Super Adminga murojaat yuborish / Yordam"
              >
                <LifeBuoy className="h-3.5 w-3.5 text-primary" />
                <span className="hidden sm:inline">Yordam</span>
              </Button>
            )}

            <div className="hidden sm:flex items-center gap-1.5">
              <LangSwitcher />

              <Button variant="ghost" size="icon" onClick={toggleTheme}>
                {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </Button>
            </div>

            {(!isSuperAdmin || isInspectingStore) && (
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                onClick={() => setNotifModalOpen(true)}
                title={t("nav.notifications")}
              >
                <Bell className="h-4 w-4" />
                {totalNotifications > 0 && (
                  <Badge className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px] bg-destructive text-destructive-foreground animate-pulse">
                    {totalNotifications}
                  </Badge>
                )}
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 h-9 px-2">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      {user?.name?.slice(0, 2).toUpperCase() || "AU"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden md:flex flex-col items-start leading-tight">
                    <span className="text-xs font-medium">{user?.name}</span>
                    <span className="text-[10px] text-muted-foreground">{user?.role}</span>
                  </div>
                  <ChevronDown className="h-3 w-3 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="sm:hidden px-2 py-1.5 flex items-center justify-between gap-2">
                  <LangSwitcher />
                  <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={toggleTheme}>
                    {theme === "light" ? (
                      <Moon className="h-3.5 w-3.5" />
                    ) : (
                      <Sun className="h-3.5 w-3.5" />
                    )}
                    <span className="text-xs">{theme === "light" ? "Tungi" : "Kunduzgi"}</span>
                  </Button>
                </div>
                <DropdownMenuSeparator className="sm:hidden" />
                <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
                  {t("nav.settings")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    logout();
                    navigate({ to: "/login" });
                  }}
                >
                  <LogOut className="h-4 w-4 mr-2" /> {t("nav.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Mobile quick branch / store switcher bar */}
        {((!isSuperAdmin && !simpleMode && !user?.branch && branches.length > 0) ||
          (isInspectingStore && ((!simpleMode && branches.length > 0) || stores.length > 0))) && (
          <div className="flex sm:hidden items-center gap-2 border-b border-border/60 bg-muted/20 px-3 py-1.5 overflow-x-auto">
            {isInspectingStore && stores.length > 0 && (
              <Select
                value={activeStoreId || undefined}
                onValueChange={(v) => {
                  void switchActiveStore(v);
                }}
              >
                <SelectTrigger className="h-8 flex-1 min-w-[140px] text-xs">
                  <Store className="h-3.5 w-3.5 mr-1 text-primary shrink-0" />
                  <SelectValue placeholder="Do'kon" />
                </SelectTrigger>
                <SelectContent>
                  {stores.map((st) => (
                    <SelectItem key={st.id} value={st.id}>
                      {st.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {!user?.branch && branches.length > 0 && (
              <Select
                value={activeBranch}
                onValueChange={(v) => {
                  void switchActiveBranch(v);
                }}
              >
                <SelectTrigger className="h-8 flex-1 min-w-[140px] text-xs">
                  <Building2 className="h-3.5 w-3.5 mr-1 text-primary shrink-0" />
                  <SelectValue placeholder="Filial" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha filiallar</SelectItem>
                  {branches.map((br) => (
                    <SelectItem key={br} value={br}>
                      {br}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <AppTopBanners
          isInspectingStore={isInspectingStore}
          activeStoreName={activeStoreObj?.name || activeStoreId || ""}
          onExitInspect={() => {
            void (async () => {
              await switchActiveStore(null);
              navigate({ to: "/stores" });
            })();
          }}
          showStoreExpiryWarning={showStoreExpiryWarning}
          storeExpiresAt={user?.storeExpiresAt}
          storeDaysLeft={storeDaysLeft}
          isStoreAdmin={user?.role === "Admin"}
          platformContact={platformContact}
          onOpenSubscriptionContact={() => {
            setSupportInitialTab("contact");
            setSupportModalOpen(true);
          }}
          onDismissExpiryWarning={() => setDismissedExpiryWarning(true)}
          announcements={visibleAnnouncements}
          onDismissAnnouncement={dismissAnnouncement}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin">
          <div className="mx-auto max-w-300 p-3 sm:p-4 md:p-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-6 animate-fade-in">
            {children}
          </div>
        </main>
      </div>

      <MobileBottomNav
        user={user}
        activeStoreId={activeStoreId}
        onOpenMenu={() => setMobileOpen(true)}
      />

      <AppCommandSearch
        open={searchOpen}
        onOpenChange={setSearchOpen}
        user={user}
        activeStoreId={activeStoreId}
        products={products}
        onNavigate={(to) => navigate({ to })}
      />

      <NotificationModal
        open={notifModalOpen}
        onOpenChange={setNotifModalOpen}
        products={productList}
        onNavigate={(p) => navigate({ to: p })}
      />

      {user?.role === "Admin" && (
        <StoreSupportDialog
          open={supportModalOpen}
          onOpenChange={setSupportModalOpen}
          initialTab={supportInitialTab}
          storeName={user?.storeName}
          storeExpiresAt={user?.storeExpiresAt}
          prefetchedContact={platformContact}
        />
      )}
    </div>
  );
}
