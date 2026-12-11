import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Warehouse as WarehouseIcon,
  Package,
  Tags,
  ShoppingCart,
  PackagePlus,
  Users,
  Truck,
  Wallet,
  UserCog,
  Receipt,
  BarChart3,
  ScanBarcode,
  Settings,
  FileClock,
  Bell,
  Search,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  Menu,
  Car,
  X,
  Smartphone,
  BatteryCharging,
  MapPin,
  Store,
  ArrowLeft,
  Eye,
  AlertTriangle,
  Megaphone,
  LifeBuoy,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { NAV, hasRoutePermission, daysUntilExpiry, formatDate } from "@/lib/constants";
import { apiGetActiveAnnouncements } from "@/lib/api";
import type { SaasAnnouncement } from "@/lib/types";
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
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useEffect, useState } from "react";
import { useLang, LANG_LABELS, UI_LANGS, type Lang } from "@/lib/i18n";
import { Languages } from "lucide-react";
import { NotificationModal } from "@/components/notifications/NotificationModal";
import { StoreSupportDialog } from "@/components/stores/StoreSupportDialog";

const ICONS = {
  LayoutDashboard,
  Warehouse: WarehouseIcon,
  Package,
  Tags,
  ShoppingCart,
  PackagePlus,
  Users,
  Truck,
  Wallet,
  UserCog,
  Receipt,
  BarChart3,
  ScanBarcode,
  Settings,
  FileClock,
  Smartphone,
  BatteryCharging,
  MapPin,
  Store,
} as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const t = useT();
  const {
    user,
    logout,
    theme,
    toggleTheme,
    warehouse,
    setWarehouse,
    branches,
    products,
    customers,
    stores,
    activeStoreId,
    switchActiveStore,
  } = useStore();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [now, setNow] = useState(new Date());
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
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
  const lowStock = productList.filter((p) => p.quantity > 0 && p.quantity <= p.minQty);
  const outStock = productList.filter((p) => p.quantity === 0);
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
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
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

  const sidebar = (
    <aside className="flex h-full w-64 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-5 py-4 border-b border-sidebar-border">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Car className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-base font-bold tracking-tight">AutoERP Pro</div>
          <div className="text-[10px] uppercase tracking-wider opacity-70 truncate max-w-[155px]">
            {isSuperAdmin
              ? activeStoreObj?.name || "SaaS Super Admin"
              : user?.storeName || "Avto ehtiyot qismlar"}
          </div>
        </div>
        <button className="ml-auto md:hidden" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider opacity-50">
          {t("nav.menu")}
        </div>
        {NAV.map((item) => {
          const Icon = (item.icon && ICONS[item.icon as keyof typeof ICONS]) || Package;
          const hasChildren =
            "children" in item &&
            Array.isArray((item as unknown as { children: unknown[] }).children);
          const allChildren = hasChildren
            ? (item as unknown as { children: { to: string; labelKey: string; icon: string }[] })
                .children
            : [];
          const children = allChildren.filter((c) => hasRoutePermission(user, c.to, activeStoreId));
          const parentAllowed = hasRoutePermission(user, item.to, activeStoreId);
          if (!parentAllowed && children.length === 0) return null;

          const isChildActive = children.some(
            (c) => path === c.to || (c.to !== "/dashboard" && path.startsWith(c.to)),
          );
          const isParentActive =
            path === item.to || (item.to !== "/dashboard" && path.startsWith(item.to));
          const active = isParentActive || isChildActive;

          if (hasChildren && children.length > 0) {
            const isOpen = openGroups[item.to] !== undefined ? openGroups[item.to] : active;
            const targetTo = parentAllowed ? item.to : children[0].to;
            return (
              <div key={item.to} className="my-0.5 space-y-1">
                <div
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                      : "hover:bg-sidebar-accent/40"
                  }`}
                >
                  <Link
                    to={targetTo}
                    onClick={() => {
                      setMobileOpen(false);
                      if (!isOpen) {
                        setOpenGroups((prev) => ({ ...prev, [item.to]: true }));
                      }
                    }}
                    className="flex items-center gap-3 flex-1 min-w-0"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t(item.labelKey)}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setOpenGroups((prev) => ({ ...prev, [item.to]: !isOpen }));
                    }}
                    className="p-1.5 rounded hover:bg-sidebar-accent/50 text-sidebar-foreground/70 transition cursor-pointer"
                    title="Bo'limlarni ko'rsatish/yashirish"
                    aria-expanded={isOpen}
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        isOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </button>
                </div>

                {isOpen && (
                  <div className="pl-4 space-y-0.5 ml-3 border-l-2 border-sidebar-border/60">
                    {children.map((child) => {
                      const ChildIcon =
                        (child.icon && ICONS[child.icon as keyof typeof ICONS]) || Package;
                      const childActive =
                        path === child.to ||
                        (child.to !== "/dashboard" && path.startsWith(child.to));
                      return (
                        <Link
                          key={child.to}
                          to={child.to}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                            childActive
                              ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                              : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
                          }`}
                        >
                          <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{t(child.labelKey)}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 my-0.5 text-sm transition ${
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "hover:bg-sidebar-accent/40"
              } ${String(item.to) === "/pos" ? "ring-1 ring-primary/40" : ""}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-3 text-xs opacity-70">
        © {new Date().getFullYear()} AutoERP Pro
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <div className="hidden md:block">{sidebar}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10">{sidebar}</div>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center gap-3 border-b bg-card/80 backdrop-blur px-4 py-3">
          <button className="md:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>

          <div className="relative hidden md:block w-72" onClick={() => setSearchOpen(true)}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              readOnly
              placeholder={t("nav.search")}
              className="pl-9 bg-muted/40 border-transparent cursor-pointer hover:bg-muted/60 focus-visible:bg-background"
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden lg:block text-xs text-muted-foreground tabular-nums px-2">
              {now.toLocaleString("uz-UZ", { dateStyle: "medium", timeStyle: "short" })}
            </div>

            {/* <Select value={warehouse} onValueChange={(v) => setWarehouse(v)}>
              <SelectTrigger className="hidden sm:flex h-9 w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {branches.map((w) => (
                  <SelectItem key={w} value={w}>
                    {w}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select> */}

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

            {user?.role === "Admin" && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs px-2.5"
                onClick={() => setSupportModalOpen(true)}
                title="Super Adminga murojaat yuborish / Yordam"
              >
                <LifeBuoy className="h-3.5 w-3.5 text-primary" />
                <span className="hidden sm:inline">Yordam</span>
              </Button>
            )}

            <LangSwitcher />

            <Button variant="ghost" size="icon" onClick={toggleTheme}>
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>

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

        {isInspectingStore && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="truncate">
                Tekshirish rejimi: Siz hozir{" "}
                <strong className="font-semibold">{activeStoreObj?.name || activeStoreId}</strong>{" "}
                do&apos;konini ko&apos;ryapsiz
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 text-xs border-amber-500/40 bg-background/80 hover:bg-background shrink-0"
              onClick={async () => {
                await switchActiveStore(null);
                navigate({ to: "/stores" });
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Orqaga qaytish
            </Button>
          </div>
        )}

        {showStoreExpiryWarning && user?.storeExpiresAt && (
          <div className="flex items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                {storeDaysLeft === 0 ? (
                  <>
                    Diqqat! Do&apos;kon obuna muddati <strong>bugun</strong> (
                    {formatDate(user.storeExpiresAt)}) tugaydi. Tizim uzilib qolmasligi uchun
                    administratorga murojaat qiling.
                  </>
                ) : (
                  <>
                    Diqqat! Do&apos;kon obuna muddati <strong>{storeDaysLeft} kunda</strong> (
                    {formatDate(user.storeExpiresAt)}) tugaydi. Uzaytirish uchun administratorga
                    murojaat qiling.
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDismissedExpiryWarning(true)}
              className="p-1 rounded hover:bg-amber-500/20 shrink-0"
              aria-label="Ogohlantirishni yopish"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {visibleAnnouncements.map((ann) => {
          const styleClass =
            ann.severity === "urgent"
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : ann.severity === "warning"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                : "border-blue-500/30 bg-blue-500/10 text-blue-900 dark:text-blue-200";
          const IconComp = ann.severity === "warning" ? AlertTriangle : Megaphone;
          return (
            <div
              key={ann.id}
              className={`flex items-center justify-between gap-2 border-b px-4 py-2 text-xs ${styleClass}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <IconComp className="h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <strong className="font-semibold mr-1.5">{ann.title}:</strong>
                  <span>{ann.message}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissAnnouncement(ann.id)}
                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
                aria-label="Xabarni yopish"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="mx-auto max-w-300 p-4 md:p-6 animate-fade-in">{children}</div>
        </main>
      </div>
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput placeholder={t("nav.searchPlaceholder")} />
        <CommandList>
          <CommandEmpty>{t("nav.searchEmpty")}</CommandEmpty>
          <CommandGroup heading={t("nav.pages")}>
            {NAV.filter((item) => hasRoutePermission(user, item.to, activeStoreId)).map((item) => {
              const Icon = ICONS[item.icon as keyof typeof ICONS];
              return (
                <CommandItem
                  key={item.to}
                  onSelect={() => {
                    navigate({ to: item.to });
                    setSearchOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  <Icon className="mr-2 h-4 w-4" />
                  {t(item.labelKey)}
                </CommandItem>
              );
            })}
          </CommandGroup>
          {hasRoutePermission(user, "/products", activeStoreId) && (
            <CommandGroup heading={t("nav.productsTop")}>
              {products.slice(0, 10).map((p) => (
                <CommandItem
                  key={p.id}
                  onSelect={() => {
                    navigate({ to: "/products" });
                    setSearchOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  <Package className="mr-2 h-4 w-4" />
                  {p.name} ({p.vehicle}) - {p.quantity} {t("nav.pcs")}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {/* Kelajakda ochish uchun komentga olindi:
          <CommandGroup heading={t("nav.customersTop")}>
            {customers.slice(0, 5).map((c) => (
              <CommandItem
                key={c.id}
                onSelect={() => {
                  navigate({ to: "/customers" });
                  setSearchOpen(false);
                }}
                className="cursor-pointer"
              >
                <Users className="mr-2 h-4 w-4" />
                {c.name} - {c.phone}
              </CommandItem>
            ))}
          </CommandGroup>
          */}
        </CommandList>
      </CommandDialog>

      <NotificationModal
        open={notifModalOpen}
        onOpenChange={setNotifModalOpen}
        products={productList}
        onNavigate={(p) => navigate({ to: p })}
      />

      {user?.role === "Admin" && (
        <StoreSupportDialog open={supportModalOpen} onOpenChange={setSupportModalOpen} />
      )}
    </div>
  );
}

function LangSwitcher() {
  const { lang, setLang } = useLang();
  const current = lang === "uz_cyr" ? "uz" : lang;
  return (
    <Select value={current} onValueChange={(v) => setLang(v as Lang)}>
      <SelectTrigger className="h-9 w-auto gap-1 px-2" aria-label="Til">
        <Languages className="h-4 w-4" />
        <span className="hidden sm:inline text-xs">
          {LANG_LABELS[current as keyof typeof LANG_LABELS]}
        </span>
      </SelectTrigger>
      <SelectContent align="end">
        {UI_LANGS.map((l) => (
          <SelectItem key={l} value={l}>
            {LANG_LABELS[l]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
