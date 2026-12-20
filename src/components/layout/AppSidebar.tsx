import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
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
  Download,
  Megaphone,
  LifeBuoy,
  SlidersHorizontal,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useT } from "@/lib/i18n";
import { usePwaInstall } from "@/lib/usePwaInstall";
import { NAV, hasRoutePermission, hasSaasPermission } from "@/lib/constants";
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
  { tab: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { tab: "stores", label: "Do'konlar", icon: Store },
  { tab: "payments", label: "Obuna to'lovlari", icon: CreditCard },
  { tab: "announcements", label: "E'lonlar", icon: Megaphone },
  { tab: "audit", label: "SaaS Audit", icon: FileClock },
  { tab: "tickets", label: "Murojaatlar", icon: LifeBuoy },
  { tab: "plans", label: "Tariflar", icon: SlidersHorizontal },
] as const;

interface AppSidebarProps {
  user: SessionUser | null;
  activeStoreId: string | null;
  activeStoreName?: string;
  onCloseMobile: () => void;
}

export function AppSidebar({
  user,
  activeStoreId,
  activeStoreName,
  onCloseMobile,
}: AppSidebarProps) {
  const t = useT();
  const { canInstall, promptInstall } = usePwaInstall();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const searchTab = useRouterState({
    select: (s) => (s.location.search as { tab?: string } | undefined)?.tab || "dashboard",
  });
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const isSuperAdmin = user?.role === "SuperAdmin";
  const isPureSuperAdmin = isSuperAdmin && !activeStoreId;

  return (
    <aside className="flex h-full w-64 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-5 py-4 border-b border-sidebar-border">
        <BrandLogo
          subtitle={
            isSuperAdmin
              ? activeStoreName || "SaaS Super Admin"
              : user?.storeName || "Avto ehtiyot qismlar"
          }
          subtitleClassName="max-w-[155px]"
        />
        <button className="ml-auto md:hidden" onClick={onCloseMobile}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider opacity-50">
          {t("nav.menu")}
        </div>
        {isPureSuperAdmin ? (
          <>
            {SAAS_SIDEBAR_ITEMS.filter((item) => hasSaasPermission(user, `saas:${item.tab}`)).map(
              (item) => {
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
                    <span>{item.label}</span>
                  </Link>
                );
              },
            )}
            <Link
              to="/settings"
              onClick={onCloseMobile}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 my-0.5 text-sm transition ${
                path.startsWith("/settings")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "hover:bg-sidebar-accent/40"
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span>{t("nav.settings")}</span>
            </Link>
          </>
        ) : (
          NAV.map((item) => {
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
                          (child.icon && NAV_ICONS[child.icon as keyof typeof NAV_ICONS]) ||
                          Package;
                        const childActive =
                          path === child.to ||
                          (child.to !== "/dashboard" && path.startsWith(child.to));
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

      <div className="border-t border-sidebar-border p-3 space-y-2">
        {canInstall && (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/15 px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/25 transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ilovani o&apos;rnatish</span>
          </button>
        )}
        <div className="text-xs opacity-70">© {new Date().getFullYear()} AvtoStock</div>
      </div>
    </aside>
  );
}
