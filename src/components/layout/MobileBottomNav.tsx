import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Package,
  ShoppingCart,
  Store,
  Wallet,
} from "lucide-react";
import { hasRoutePermission, hasSalesTabPermission } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { SessionUser } from "@/lib/types";

interface MobileBottomNavProps {
  user: SessionUser | null;
  activeStoreId: string | null;
  onOpenMenu: () => void;
}

export function MobileBottomNav({ user, activeStoreId, onOpenMenu }: MobileBottomNavProps) {
  const { tr } = useLocale();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const searchTab = useRouterState({
    select: (s) => (s.location.search as { tab?: string } | undefined)?.tab || "stores",
  });

  const isSuperAdmin = user?.role === "SuperAdmin";
  const isPureSuperAdmin = isSuperAdmin && !activeStoreId;
  const simpleMode = useStore((s) => s.simpleMode);

  const canPos = hasSalesTabPermission(user, "pos", activeStoreId);
  const canOrders = hasSalesTabPermission(user, "orders", activeStoreId);
  const salesBottomLabel = canPos
    ? tr("Kassa", "Касса")
    : canOrders
      ? tr("Zakaz", "Заказы")
      : tr("Sotuv", "Продажи");

  const storeItems = [
    { to: "/dashboard", label: tr("Asosiy", "Главная"), icon: LayoutDashboard },
    { to: "/sales", label: salesBottomLabel, icon: ShoppingCart },
    { to: "/products", label: tr("Tovarlar", "Товары"), icon: Package },
    simpleMode
      ? { to: "/debts", label: tr("Qarzlar", "Долги"), icon: Wallet }
      : { to: "/reports", label: tr("Hisobot", "Отчёт"), icon: BarChart3 },
  ].filter((item) => hasRoutePermission(user, item.to, activeStoreId));

  const superItems = [
    { tab: "stores", label: tr("Do'konlar", "Магазины"), icon: Store },
    { tab: "payments", label: tr("To'lovlar", "Оплаты"), icon: CreditCard },
    { tab: "tickets", label: tr("Murojaat", "Обращения"), icon: LifeBuoy },
  ] as const;

  return (
    <nav
      aria-label={tr("Mobil navigatsiya", "Мобильная навигация")}
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/80 bg-card/95 backdrop-blur-lg shadow-[0_-4px_20px_rgba(0,0,0,0.08)] md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-stretch justify-around px-1.5 py-1.5">
        {isPureSuperAdmin
          ? superItems.map((item) => {
              const Icon = item.icon;
              const active = path === "/stores" && searchTab === item.tab;
              return (
                <Link
                  key={item.tab}
                  to="/stores"
                  search={item.tab === "stores" ? {} : { tab: item.tab }}
                  className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10.5px] transition active:scale-95 ${
                    active
                      ? "text-primary font-bold"
                      : "text-muted-foreground font-medium hover:text-foreground"
                  }`}
                >
                  <span
                    className={`grid place-items-center rounded-full px-3 py-0.5 transition ${
                      active ? "bg-primary/15 text-primary" : ""
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })
          : storeItems.map((item) => {
              const Icon = item.icon;
              const active =
                path === item.to || (item.to !== "/dashboard" && path.startsWith(item.to));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10.5px] transition active:scale-95 ${
                    active
                      ? "text-primary font-bold"
                      : "text-muted-foreground font-medium hover:text-foreground"
                  }`}
                >
                  <span
                    className={`grid place-items-center rounded-full px-3 py-0.5 transition ${
                      active ? "bg-primary/15 text-primary" : ""
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}

        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10.5px] font-medium text-muted-foreground hover:text-foreground transition active:scale-95 cursor-pointer"
        >
          <span className="grid place-items-center rounded-full px-3 py-0.5">
            <Menu className="h-[18px] w-[18px]" />
          </span>
          <span>{tr("Menyu", "Меню")}</span>
        </button>
      </div>
    </nav>
  );
}
