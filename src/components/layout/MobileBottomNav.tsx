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
import { hasRoutePermission } from "@/lib/constants";
import { useStore } from "@/lib/store";
import type { SessionUser } from "@/lib/types";

interface MobileBottomNavProps {
  user: SessionUser | null;
  activeStoreId: string | null;
  onOpenMenu: () => void;
}

export function MobileBottomNav({ user, activeStoreId, onOpenMenu }: MobileBottomNavProps) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const searchTab = useRouterState({
    select: (s) => (s.location.search as { tab?: string } | undefined)?.tab || "stores",
  });

  const isSuperAdmin = user?.role === "SuperAdmin";
  const isPureSuperAdmin = isSuperAdmin && !activeStoreId;
  const simpleMode = useStore((s) => s.simpleMode);

  const storeItems = [
    { to: "/dashboard", label: "Asosiy", icon: LayoutDashboard },
    { to: "/sales", label: "Kassa", icon: ShoppingCart },
    { to: "/products", label: "Tovarlar", icon: Package },
    simpleMode
      ? { to: "/debts", label: "Qarzlar", icon: Wallet }
      : { to: "/reports", label: "Hisobot", icon: BarChart3 },
  ].filter((item) => hasRoutePermission(user, item.to, activeStoreId));

  const superItems = [
    { tab: "stores", label: "Do'konlar", icon: Store },
    { tab: "payments", label: "To'lovlar", icon: CreditCard },
    { tab: "tickets", label: "Murojaat", icon: LifeBuoy },
  ] as const;

  return (
    <nav
      aria-label="Mobil navigatsiya"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/80 bg-card/95 backdrop-blur-md md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-stretch justify-around px-1 py-1">
        {isPureSuperAdmin
          ? superItems.map((item) => {
              const Icon = item.icon;
              const active = path === "/stores" && searchTab === item.tab;
              return (
                <Link
                  key={item.tab}
                  to="/stores"
                  search={item.tab === "stores" ? {} : { tab: item.tab }}
                  className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition ${
                    active ? "text-primary font-semibold" : "text-muted-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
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
                  className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition ${
                    active ? "text-primary font-semibold" : "text-muted-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}

        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium text-muted-foreground hover:text-foreground transition cursor-pointer"
        >
          <Menu className="h-4 w-4" />
          <span>Menyu</span>
        </button>
      </div>
    </nav>
  );
}
