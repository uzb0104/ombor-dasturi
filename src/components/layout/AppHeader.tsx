import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  ChevronDown,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Snowflake,
  Store,
  Sun,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocale, useT } from "@/lib/i18n";
import { roleLabel } from "@/lib/i18n/helpers";
import { useStore } from "@/lib/store";
import type { SessionUser, StoreTenant } from "@/lib/types";
import { LangSwitcher } from "./LangSwitcher";

const MOBILE_ROUTE_TITLES: Array<{ prefix: string; uz: string; ru: string }> = [
  { prefix: "/dashboard", uz: "Bosh sahifa", ru: "Главная" },
  { prefix: "/sales", uz: "Kassa (POS)", ru: "Касса (POS)" },
  { prefix: "/products", uz: "Tovarlar", ru: "Товары" },
  { prefix: "/incoming", uz: "Kirim", ru: "Поступления" },
  { prefix: "/inventory", uz: "Ostatka", ru: "Остатки" },
  { prefix: "/debts", uz: "Qarzlar", ru: "Долги" },
  { prefix: "/customers", uz: "Mijozlar", ru: "Клиенты" },
  { prefix: "/suppliers", uz: "Ta'minotchilar", ru: "Поставщики" },
  { prefix: "/categories", uz: "Toifalar", ru: "Категории" },
  { prefix: "/reports", uz: "Hisobotlar", ru: "Отчёты" },
  { prefix: "/transfers", uz: "Filiallar", ru: "Филиалы" },
  { prefix: "/returns", uz: "Vozvrat", ru: "Возвраты" },
  { prefix: "/inventory-check", uz: "Reviziya", ru: "Ревизия" },
  { prefix: "/shifts", uz: "Smenalar", ru: "Смены" },
  { prefix: "/barcode", uz: "Barkod", ru: "Штрих-код" },
  { prefix: "/telegram", uz: "Telegram Bot", ru: "Telegram-бот" },
  { prefix: "/audit", uz: "Audit", ru: "Аудит" },
  { prefix: "/employees", uz: "Xodimlar", ru: "Сотрудники" },
  { prefix: "/settings", uz: "Sozlamalar", ru: "Настройки" },
  { prefix: "/stores", uz: "Do'konlar", ru: "Магазины" },
];

function HeaderClock({ isRu }: { isRu: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="hidden lg:block text-xs text-muted-foreground tabular-nums px-2">
      {now.toLocaleString(isRu ? "ru-RU" : "uz-UZ", {
        dateStyle: "medium",
        timeStyle: "short",
      })}
    </div>
  );
}

interface AppHeaderProps {
  pathname: string;
  user: SessionUser | null;
  theme: "light" | "dark";
  toggleTheme: () => void;
  simpleMode: boolean;
  isSuperAdmin: boolean;
  isInspectingStore: boolean;
  activeStoreId: string | null;
  activeStoreName?: string;
  stores: StoreTenant[];
  branches: string[];
  activeBranch: string;
  totalNotifications: number;
  onOpenMobileMenu: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onOpenSearch: () => void;
  onOpenNotifModal: () => void;
  onOpenSupport: () => void;
  onSwitchStore: (storeId: string) => void;
  onSwitchBranch: (branch: string) => void;
  onNavigateSettings: () => void;
  onLogout: () => void;
}

/** Top navigation header for both mobile AppBar and desktop workspace controls. */
export function AppHeader({
  pathname,
  user,
  theme,
  toggleTheme,
  simpleMode,
  isSuperAdmin,
  isInspectingStore,
  activeStoreId,
  activeStoreName,
  stores,
  branches,
  activeBranch,
  totalNotifications,
  onOpenMobileMenu,
  sidebarCollapsed = false,
  onToggleSidebar,
  onOpenSearch,
  onOpenNotifModal,
  onOpenSupport,
  onSwitchStore,
  onSwitchBranch,
  onNavigateSettings,
  onLogout,
}: AppHeaderProps) {
  const t = useT();
  const { isRu, tr } = useLocale();
  const snowEnabled = useStore((s) => s.snowEnabled);
  const toggleSnow = useStore((s) => s.toggleSnow);
  const matchedTitle = MOBILE_ROUTE_TITLES.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
  );
  const mobileTitle = matchedTitle ? (isRu ? matchedTitle.ru : matchedTitle.uz) : "AvtoStock";

  return (
    <>
      <header className="flex items-center gap-1.5 sm:gap-3 border-b bg-card/80 backdrop-blur px-2.5 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:py-3">
        <button
          type="button"
          className="md:hidden h-9 w-9 grid place-items-center rounded-lg hover:bg-muted/60 shrink-0"
          onClick={onOpenMobileMenu}
          aria-label={t("nav.menu")}
        >
          <Menu className="h-5 w-5" />
        </button>

        {onToggleSidebar && (
          <Button
            type="button"
            variant={sidebarCollapsed ? "secondary" : "ghost"}
            size="icon"
            className="hidden md:inline-flex h-9 w-9 shrink-0 rounded-lg"
            onClick={onToggleSidebar}
            title={
              sidebarCollapsed
                ? tr("Yon menyuni ochish", "Открыть боковое меню")
                : tr("Yon menyuni yopish", "Свернуть боковое меню")
            }
            aria-label={
              sidebarCollapsed
                ? tr("Yon menyuni ochish", "Открыть боковое меню")
                : tr("Yon menyuni yopish", "Свернуть боковое меню")
            }
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 text-primary" />
            ) : (
              <PanelLeftClose className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>
        )}

        <div className="md:hidden min-w-0 flex-1 pr-1">
          <div className="text-sm font-bold leading-tight truncate text-foreground">
            {mobileTitle}
          </div>
          {(activeStoreName || user?.storeName) && (
            <div className="text-[10px] text-muted-foreground truncate">
              {activeStoreName || user?.storeName}
            </div>
          )}
        </div>

        <div className="relative hidden md:block w-72" onClick={onOpenSearch}>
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
          onClick={onOpenSearch}
          aria-label={t("nav.search")}
        >
          <Search className="h-4 w-4" />
        </Button>

        <div className="ml-auto flex items-center gap-2">
          <HeaderClock isRu={isRu} />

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
            <Select value={activeStoreId || undefined} onValueChange={onSwitchStore}>
              <SelectTrigger className="hidden sm:flex h-9 w-[175px] text-xs">
                <Store className="h-3.5 w-3.5 mr-1.5 text-primary shrink-0" />
                <SelectValue placeholder={tr("Do'kon tanlang", "Выберите магазин")} />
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
              title={tr("Siz biriktirilgan filial", "Ваш закреплённый филиал")}
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              {user.branch}
            </Badge>
          ) : (
            (!isSuperAdmin || isInspectingStore) &&
            !simpleMode &&
            branches.length > 0 && (
              <Select value={activeBranch} onValueChange={onSwitchBranch}>
                <SelectTrigger className="hidden sm:flex h-9 w-[160px] text-xs">
                  <Building2 className="h-3.5 w-3.5 mr-1.5 text-primary shrink-0" />
                  <SelectValue placeholder={tr("Filial tanlang", "Выберите филиал")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tr("Barcha filiallar", "Все филиалы")}</SelectItem>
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
              onClick={onOpenSupport}
              title={tr(
                "Super Adminga murojaat yuborish / Yordam",
                "Обратиться к Супер Админу / Помощь",
              )}
            >
              <LifeBuoy className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">{tr("Yordam", "Помощь")}</span>
            </Button>
          )}

          <div className="hidden sm:flex items-center gap-1.5">
            <LangSwitcher />

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSnow}
              title={tr(
                snowEnabled ? "Bayram effektini o‘chirish" : "Bayram effektini yoqish",
                snowEnabled ? "Выключить эффект" : "Включить эффект",
              )}
              aria-label={tr("Bayram effekti", "Праздничный эффект")}
            >
              <Snowflake className={`h-4 w-4 ${snowEnabled ? "text-sky-500" : "opacity-50"}`} />
            </Button>

            <Button variant="ghost" size="icon" onClick={toggleTheme}>
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>
          </div>

          {(!isSuperAdmin || isInspectingStore) && (
            <Button
              variant="ghost"
              size="icon"
              className="relative"
              onClick={onOpenNotifModal}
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
                  <span className="text-[10px] text-muted-foreground">
                    {user?.role ? roleLabel(t, user.role) : ""}
                  </span>
                </div>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="sm:hidden px-2 py-1.5 flex items-center justify-between gap-1.5">
                <LangSwitcher />
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={toggleSnow}
                    aria-label={tr("Bayram effekti", "Праздничный эффект")}
                  >
                    <Snowflake
                      className={`h-3.5 w-3.5 ${snowEnabled ? "text-sky-500" : "opacity-50"}`}
                    />
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={toggleTheme}>
                    {theme === "light" ? (
                      <Moon className="h-3.5 w-3.5" />
                    ) : (
                      <Sun className="h-3.5 w-3.5" />
                    )}
                    <span className="text-xs">
                      {theme === "light" ? tr("Tungi", "Тёмная") : tr("Kunduzgi", "Светлая")}
                    </span>
                  </Button>
                </div>
              </div>
              <DropdownMenuSeparator className="sm:hidden" />
              <DropdownMenuItem onClick={onNavigateSettings}>{t("nav.settings")}</DropdownMenuItem>
              <DropdownMenuItem onClick={onLogout}>
                <LogOut className="h-4 w-4 mr-2" /> {t("nav.logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {((!isSuperAdmin && !simpleMode && !user?.branch && branches.length > 0) ||
        (isInspectingStore && ((!simpleMode && branches.length > 0) || stores.length > 0))) && (
        <div className="flex sm:hidden items-center gap-2 border-b border-border/60 bg-muted/20 px-3 py-1.5 overflow-x-auto">
          {isInspectingStore && stores.length > 0 && (
            <Select value={activeStoreId || undefined} onValueChange={onSwitchStore}>
              <SelectTrigger className="h-8 flex-1 min-w-[140px] text-xs">
                <Store className="h-3.5 w-3.5 mr-1 text-primary shrink-0" />
                <SelectValue placeholder={tr("Do'kon", "Магазин")} />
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
            <Select value={activeBranch} onValueChange={onSwitchBranch}>
              <SelectTrigger className="h-8 flex-1 min-w-[140px] text-xs">
                <Building2 className="h-3.5 w-3.5 mr-1 text-primary shrink-0" />
                <SelectValue placeholder={tr("Filial", "Филиал")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Barcha filiallar", "Все филиалы")}</SelectItem>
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
    </>
  );
}
