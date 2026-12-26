import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Warehouse as WarehouseIcon,
  Package,
  Tags,
  Car,
  ShoppingCart,
  PackagePlus,
  Users,
  Truck,
  Wallet,
  UserCog,
  Receipt,
  BarChart3,
  Calendar,
  ScanBarcode,
  Settings,
  FileClock,
  ChevronDown,
  X,
  Smartphone,
  BatteryCharging,
  MapPin,
  Store,
  ArrowLeftRight,
  RotateCcw,
  Send,
  ClipboardCheck,
  Calculator,
  CreditCard,
  DollarSign,
  Headset,
  Megaphone,
  MessageCircle,
  LifeBuoy,
  PanelLeftClose,
  Shield,
  SlidersHorizontal,
  Sun,
  User as UserIcon,
  ShoppingBag,
  BookmarkCheck,
  History,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useLocale, useT } from "@/lib/i18n";
import {
  getBusinessTypeLabel,
  NAV,
  hasRoutePermission,
  hasSaasPermission,
  hasSalesTabPermission,
} from "@/lib/constants";
import { useStore } from "@/lib/store";
import type { SessionUser } from "@/lib/types";

export const NAV_ICONS = {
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
  Calendar,
  ScanBarcode,
  Settings,
  FileClock,
  Smartphone,
  BatteryCharging,
  MapPin,
  Store,
  ArrowLeftRight,
  RotateCcw,
  Send,
  ClipboardCheck,
  Calculator,
} as const;

const SAAS_SIDEBAR_ITEMS = [
  {
    tab: "dashboard",
    labelUz: "Dashboard",
    labelRu: "Dashboard",
    icon: LayoutDashboard,
    perm: "saas:dashboard",
  },
  { tab: "stores", labelUz: "Do'konlar", labelRu: "Магазины", icon: Store, perm: "saas:stores" },
  {
    tab: "payments",
    labelUz: "Obuna to'lovlari",
    labelRu: "Оплаты подписок",
    icon: CreditCard,
    perm: "saas:payments",
  },
  {
    tab: "announcements",
    labelUz: "E'lonlar",
    labelRu: "Объявления",
    icon: Megaphone,
    perm: "saas:announcements",
  },
  {
    tab: "audit",
    labelUz: "SaaS Audit",
    labelRu: "Аудит SaaS",
    icon: FileClock,
    perm: "saas:audit",
  },
  {
    tab: "tickets",
    labelUz: "Murojaatlar",
    labelRu: "Обращения",
    icon: LifeBuoy,
    perm: "saas:tickets",
  },
  {
    tab: "chat",
    labelUz: "Bot Chat",
    labelRu: "Бот-чат",
    icon: MessageCircle,
    perm: "saas:tickets",
  },
  {
    tab: "plans",
    labelUz: "Tariflar",
    labelRu: "Тарифы",
    icon: SlidersHorizontal,
    perm: "saas:plans",
  },
] as const;

interface AppSidebarProps {
  user: SessionUser | null;
  activeStoreId: string | null;
  activeStoreName?: string;
  onCloseMobile: () => void;
  onCollapseDesktop?: () => void;
}

export function AppSidebar({
  user,
  activeStoreId,
  activeStoreName,
  onCloseMobile,
  onCollapseDesktop,
}: AppSidebarProps) {
  const t = useT();
  const { isRu, tr } = useLocale();
  const simpleMode = useStore((s) => s.simpleMode);
  const businessType = useStore((s) => s.businessType);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const rawSearchTab = useRouterState({
    select: (s) => {
      const fromSearch = (s.location.search as { tab?: string } | undefined)?.tab;
      if (fromSearch) return fromSearch;
      return s.location.searchStr
        ? new URLSearchParams(s.location.searchStr).get("tab") || undefined
        : undefined;
    },
  });
  const searchTab = rawSearchTab || "dashboard";
  const settingsTab = rawSearchTab || "profile";
  const reportsTab = rawSearchTab || "overview";
  const salesTab = rawSearchTab || "pos";
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const isSuperAdmin = user?.role === "SuperAdmin";
  const isPureSuperAdmin = isSuperAdmin && !activeStoreId;
  const isAdmin = user?.role === "Admin" || isSuperAdmin;
  const canManageAutoBrands =
    !isPureSuperAdmin &&
    businessType === "auto" &&
    !user?.branch &&
    hasRoutePermission(user, "/categories", activeStoreId);
  const canManageSaasSettings = hasSaasPermission(user, "saas:settings");
  const canUseBarcode =
    !isPureSuperAdmin &&
    !simpleMode &&
    (isAdmin || hasRoutePermission(user, "/products", activeStoreId));
  const canViewAudit =
    !isPureSuperAdmin &&
    !simpleMode &&
    isAdmin &&
    hasRoutePermission(user, "/audit", activeStoreId);

  const settingsChildren = [
    { tab: "profile", label: t("settings.tab.profile"), icon: UserIcon, show: true },
    {
      tab: "currency",
      label: t("settings.tab.currency"),
      icon: DollarSign,
      show: !isPureSuperAdmin,
    },
    {
      tab: "users",
      label: t("settings.tab.users"),
      icon: Shield,
      show: isAdmin && !isPureSuperAdmin,
    },
    {
      tab: "receipt",
      label: tr("Chek ko'rinishi", "Вид чека"),
      icon: Receipt,
      show: isAdmin && !isPureSuperAdmin && !simpleMode,
    },
    {
      tab: "barcode",
      label: tr("Barkod etiketka", "Штрих-коды"),
      icon: ScanBarcode,
      show: canUseBarcode,
    },
    {
      tab: "audit",
      label: t("nav.audit"),
      icon: FileClock,
      show: canViewAudit,
    },
    {
      tab: "superadmin-team",
      label: tr("SuperAdmin jamoasi", "Команда SuperAdmin"),
      icon: Users,
      show: isSuperAdmin && canManageSaasSettings,
    },
    {
      tab: "platform",
      label: t("settings.tab.platform"),
      icon: Headset,
      show: isSuperAdmin && canManageSaasSettings,
    },
    { tab: "appearance", label: t("settings.tab.appearance"), icon: Sun, show: true },
  ].filter((c) => c.show);

  const reportsChildren = [
    { tab: "overview", label: tr("Tahlil va Grafik", "Аналитика и графики"), icon: BarChart3 },
    {
      tab: "products",
      label: tr("Sotilgan tovarlar tahlili", "Анализ проданных товаров"),
      icon: Package,
    },
    { tab: "sales", label: tr("Sotuvlar ro'yxati", "Список продаж"), icon: ShoppingCart },
    { tab: "calendar", label: tr("Kalendar", "Календарь"), icon: Calendar },
  ];

  const renderTabbedGroup = ({
    groupKey,
    to,
    label,
    ParentIcon,
    active,
    activeTab,
    defaultTab,
    children,
  }: {
    groupKey: string;
    to: "/settings" | "/reports";
    label: string;
    ParentIcon: typeof Settings;
    active: boolean;
    activeTab: string;
    defaultTab: string;
    children: Array<{ tab: string; label: string; icon: typeof Settings }>;
  }) => {
    const isOpen = openGroups[groupKey] !== undefined ? openGroups[groupKey] : active;
    return (
      <div key={groupKey} className="my-0.5 space-y-1">
        <div
          className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
            active
              ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
              : "hover:bg-sidebar-accent/40"
          }`}
        >
          <Link
            to={to}
            search={{}}
            onClick={() => {
              onCloseMobile();
              if (!isOpen) {
                setOpenGroups((prev) => ({ ...prev, [groupKey]: true }));
              }
            }}
            className="flex items-center gap-3 flex-1 min-w-0"
          >
            <ParentIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </Link>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setOpenGroups((prev) => ({ ...prev, [groupKey]: !isOpen }));
            }}
            className="p-1.5 rounded hover:bg-sidebar-accent/50 text-sidebar-foreground/70 transition cursor-pointer"
            title={tr("Bo'limlarni ko'rsatish/yashirish", "Показать/скрыть подразделы")}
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
              const ChildIcon = child.icon;
              const childActive = active && activeTab === child.tab;
              return (
                <Link
                  key={child.tab}
                  to={to}
                  search={child.tab === defaultTab ? {} : { tab: child.tab }}
                  onClick={onCloseMobile}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                    childActive
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
                  }`}
                >
                  <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{child.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const salesTabChildren = (
    [
      { tab: "pos", label: t("nav.salesPos"), icon: ShoppingBag },
      { tab: "orders", label: t("nav.salesOrders"), icon: BookmarkCheck },
      { tab: "history", label: t("nav.salesHistory"), icon: History },
    ] as const
  ).filter((child) => hasSalesTabPermission(user, child.tab, activeStoreId));

  const renderSalesGroup = (
    routeChildren: readonly { to: string; labelKey: string; icon: string }[],
  ) => {
    const allowedRouteChildren = routeChildren.filter((c) =>
      hasRoutePermission(user, c.to, activeStoreId),
    );
    const parentAllowed = salesTabChildren.length > 0;
    if (!parentAllowed && allowedRouteChildren.length === 0) return null;

    const isChildActive = allowedRouteChildren.some((c) => path === c.to || path.startsWith(c.to));
    const isParentActive = path === "/sales" || path.startsWith("/sales");
    const active = isParentActive || isChildActive;
    const isOpen = openGroups["/sales"] !== undefined ? openGroups["/sales"] : active;
    const firstSalesTab = salesTabChildren[0]?.tab;
    const targetTo = parentAllowed ? "/sales" : allowedRouteChildren[0].to;

    return (
      <div key="/sales" className="my-0.5 space-y-1">
        <div
          className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
            active
              ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
              : "hover:bg-sidebar-accent/40"
          }`}
        >
          <Link
            to={targetTo}
            search={
              targetTo === "/sales"
                ? firstSalesTab && firstSalesTab !== "pos"
                  ? { tab: firstSalesTab }
                  : {}
                : undefined
            }
            onClick={() => {
              onCloseMobile();
              if (!isOpen) {
                setOpenGroups((prev) => ({ ...prev, "/sales": true }));
              }
            }}
            className="flex items-center gap-3 flex-1 min-w-0"
          >
            <ShoppingCart className="h-4 w-4 shrink-0" />
            <span className="truncate">{t("nav.sales")}</span>
          </Link>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setOpenGroups((prev) => ({ ...prev, "/sales": !isOpen }));
            }}
            className="p-1.5 rounded hover:bg-sidebar-accent/50 text-sidebar-foreground/70 transition cursor-pointer"
            title={tr("Bo'limlarni ko'rsatish/yashirish", "Показать/скрыть подразделы")}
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
            {parentAllowed &&
              salesTabChildren.map((child) => {
                const ChildIcon = child.icon;
                const childActive = path === "/sales" && salesTab === child.tab;
                return (
                  <Link
                    key={child.tab}
                    to="/sales"
                    search={child.tab === "pos" ? {} : { tab: child.tab }}
                    onClick={onCloseMobile}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                      childActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
                    }`}
                  >
                    <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{child.label}</span>
                  </Link>
                );
              })}
            {allowedRouteChildren.map((child) => {
              const ChildIcon =
                (child.icon && NAV_ICONS[child.icon as keyof typeof NAV_ICONS]) || Package;
              const childActive = path === child.to || path.startsWith(child.to);
              return (
                <Link
                  key={child.to}
                  to={child.to}
                  onClick={onCloseMobile}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                    childActive
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
                  }`}
                >
                  <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t(child.labelKey)}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderSettingsGroup = () =>
    renderTabbedGroup({
      groupKey: "/settings",
      to: "/settings",
      label: t("nav.settings"),
      ParentIcon: Settings,
      active: path.startsWith("/settings"),
      activeTab: settingsTab,
      defaultTab: "profile",
      children: settingsChildren,
    });

  const renderReportsGroup = () => {
    if (!hasRoutePermission(user, "/reports", activeStoreId)) return null;
    const isDayDetail = path.startsWith("/report-day");
    return renderTabbedGroup({
      groupKey: "/reports",
      to: "/reports",
      label: t("nav.reports"),
      ParentIcon: BarChart3,
      active: path === "/reports" || isDayDetail,
      activeTab: isDayDetail ? "calendar" : reportsTab,
      defaultTab: "overview",
      children: reportsChildren,
    });
  };

  return (
    <aside className="flex h-full w-64 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-5 py-4 border-b border-sidebar-border">
        <BrandLogo
          subtitle={
            isSuperAdmin
              ? activeStoreName || "SaaS Super Admin"
              : user?.storeName || getBusinessTypeLabel(businessType, isRu)
          }
          subtitleClassName="max-w-[155px]"
        />
        <button className="ml-auto md:hidden" onClick={onCloseMobile}>
          <X className="h-5 w-5" />
        </button>
        {onCollapseDesktop && (
          <button
            type="button"
            onClick={onCollapseDesktop}
            title={tr("Menyuni yig'ish", "Свернуть меню")}
            aria-label={tr("Menyuni yig'ish", "Свернуть меню")}
            className="ml-auto hidden md:grid h-8 w-8 place-items-center rounded-lg text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider opacity-50">
          {t("nav.menu")}
        </div>
        {isPureSuperAdmin ? (
          <>
            {SAAS_SIDEBAR_ITEMS.filter((item) => hasSaasPermission(user, item.perm)).map((item) => {
              const Icon = item.icon;
              const isItemActive = path === "/stores" && searchTab === item.tab;
              return (
                <Link
                  key={item.tab}
                  to="/stores"
                  search={item.tab === "dashboard" ? {} : { tab: item.tab }}
                  onClick={onCloseMobile}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 my-0.5 text-sm transition ${
                    isItemActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "hover:bg-sidebar-accent/40"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{isRu ? item.labelRu : item.labelUz}</span>
                </Link>
              );
            })}
            {renderSettingsGroup()}
          </>
        ) : simpleMode ? (
          <>
            <Link
              to="/settings"
              search={{ tab: "appearance" }}
              onClick={onCloseMobile}
              className="mx-1 mb-2.5 flex items-center justify-between rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/15 transition"
              title={tr(
                "Sozlamalarda to'liq rejimga o'tish mumkin",
                "В настройках можно переключиться на полный режим",
              )}
            >
              <span>{tr("Oddiy rejim", "Простой режим")}</span>
              <span className="opacity-75">{tr("Sozlash →", "Настроить →")}</span>
            </Link>
            {[
              { to: "/dashboard", label: t("nav.dashboard"), icon: LayoutDashboard },
              { to: "/products", label: t("nav.products"), icon: Package },
              { to: "/categories", label: t("nav.categories"), icon: Tags },
              ...(canManageAutoBrands
                ? [
                    {
                      to: "/categories",
                      tab: "brands" as const,
                      label: tr("Avto modellar", "Модели авто"),
                      icon: Car,
                    },
                  ]
                : []),
              { to: "/incoming", label: t("nav.incoming"), icon: PackagePlus },
              { to: "/sales", label: t("nav.sales"), icon: ShoppingCart },
              { to: "/debts", label: t("nav.debts"), icon: Wallet },
              { to: "/suppliers", label: t("nav.supplierDebts"), icon: Truck },
            ]
              .filter((item) => hasRoutePermission(user, item.to, activeStoreId))
              .map((item) => {
                if (item.to === "/sales") {
                  return renderSalesGroup([]);
                }
                const Icon = item.icon;
                const itemTab = "tab" in item ? item.tab : undefined;
                const active =
                  item.to === "/categories"
                    ? path === "/categories" &&
                      (itemTab ? searchTab === itemTab : searchTab !== "brands")
                    : path === item.to || (item.to !== "/dashboard" && path.startsWith(item.to));
                return (
                  <Link
                    key={`${item.to}-${itemTab || "default"}`}
                    to={item.to}
                    search={itemTab ? { tab: itemTab } : {}}
                    onClick={onCloseMobile}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 my-0.5 text-sm transition ${
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                        : "hover:bg-sidebar-accent/40"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            {renderSettingsGroup()}
          </>
        ) : (
          NAV.map((item) => {
            if (item.to === "/settings") {
              return renderSettingsGroup();
            }
            if (item.to === "/reports") {
              return renderReportsGroup();
            }
            if (item.to === "/sales") {
              const salesChildren =
                "children" in item && Array.isArray(item.children) ? item.children : [];
              return renderSalesGroup(salesChildren);
            }
            const Icon = (item.icon && NAV_ICONS[item.icon as keyof typeof NAV_ICONS]) || Package;
            const hasChildren =
              "children" in item &&
              Array.isArray((item as unknown as { children: unknown[] }).children);
            const allChildren = hasChildren
              ? (item as unknown as { children: { to: string; labelKey: string; icon: string }[] })
                  .children
              : [];
            const children = allChildren.filter((c) =>
              hasRoutePermission(user, c.to, activeStoreId),
            );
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
                        onCloseMobile();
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
                      title={tr("Bo'limlarni ko'rsatish/yashirish", "Показать/скрыть подразделы")}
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
                          (child.icon && NAV_ICONS[child.icon as keyof typeof NAV_ICONS]) ||
                          Package;
                        const childActive =
                          child.to === "/categories"
                            ? path === "/categories" && searchTab !== "brands"
                            : path === child.to ||
                              (child.to !== "/dashboard" && path.startsWith(child.to));
                        return (
                          <div key={child.to} className="space-y-0.5">
                            <Link
                              to={child.to}
                              search={child.to === "/categories" ? {} : undefined}
                              onClick={onCloseMobile}
                              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                                childActive
                                  ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
                              }`}
                            >
                              <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>{t(child.labelKey)}</span>
                            </Link>
                            {child.to === "/categories" && canManageAutoBrands && (
                              <Link
                                to="/categories"
                                search={{ tab: "brands" }}
                                onClick={onCloseMobile}
                                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                                  path === "/categories" && searchTab === "brands"
                                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
                                }`}
                              >
                                <Car className="h-3.5 w-3.5 shrink-0" />
                                <span>{tr("Avto modellar", "Модели авто")}</span>
                              </Link>
                            )}
                          </div>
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
                onClick={onCloseMobile}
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
          })
        )}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="text-xs opacity-70">© {new Date().getFullYear()} AvtoStock</div>
      </div>
    </aside>
  );
}
