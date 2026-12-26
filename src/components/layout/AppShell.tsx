import { useEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { daysUntilExpiry } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { apiGetActiveAnnouncements, apiGetPlatformContact } from "@/lib/api";
import type { PlatformContactSettings, SaasAnnouncement } from "@/lib/types";
import { useStore } from "@/lib/store";
import { NotificationModal } from "@/components/notifications/NotificationModal";
import { StoreSupportDialog } from "@/components/stores/StoreSupportDialog";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";
import { AppCommandSearch } from "./AppCommandSearch";
import { AppTopBanners } from "./AppTopBanners";
import { MobileBottomNav } from "./MobileBottomNav";

export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchTab = useRouterState({
    select: (s) => {
      const fromSearch = (s.location.search as { tab?: string } | undefined)?.tab;
      if (fromSearch) return fromSearch;
      return s.location.searchStr
        ? new URLSearchParams(s.location.searchStr).get("tab") || undefined
        : undefined;
    },
  });
  const isKassaPos = pathname === "/sales" && (!searchTab || searchTab === "pos");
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <div
        className={`hidden md:block shrink-0 overflow-hidden transition-[width] duration-300 ease-in-out ${
          sidebarCollapsed ? "w-0" : "w-64"
        }`}
      >
        <AppSidebar
          user={user}
          activeStoreId={activeStoreId}
          activeStoreName={activeStoreObj?.name}
          onCloseMobile={() => setMobileOpen(false)}
          onCollapseDesktop={() => setSidebarCollapsed(true)}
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
        <AppHeader
          pathname={pathname}
          user={user}
          theme={theme}
          toggleTheme={toggleTheme}
          simpleMode={simpleMode}
          isSuperAdmin={isSuperAdmin}
          isInspectingStore={isInspectingStore}
          activeStoreId={activeStoreId}
          activeStoreName={activeStoreObj?.name}
          stores={stores}
          branches={branches}
          activeBranch={activeBranch}
          totalNotifications={totalNotifications}
          now={now}
          onOpenMobileMenu={() => setMobileOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenNotifModal={() => setNotifModalOpen(true)}
          onOpenSupport={() => {
            setSupportInitialTab("new");
            setSupportModalOpen(true);
          }}
          onSwitchStore={(v) => void switchActiveStore(v)}
          onSwitchBranch={(v) => void switchActiveBranch(v)}
          onNavigateSettings={() => void navigate({ to: "/settings" })}
          onLogout={() => {
            logout();
            void navigate({ to: "/login" });
          }}
        />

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

        <main
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin ${
            isKassaPos ? "lg:overflow-hidden" : ""
          }`}
        >
          <div
            className={`${
              isKassaPos
                ? "w-full p-2.5 sm:p-3.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-3.5 lg:h-full lg:min-h-0"
                : "mx-auto max-w-300 p-3 sm:p-4 md:p-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-6"
            } animate-fade-in`}
          >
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
        onNavigate={(rawTo) => {
          const [pathPart, queryPart] = rawTo.split("?");
          const tabParam = queryPart ? new URLSearchParams(queryPart).get("tab") : null;
          if (tabParam) {
            void navigate({ to: pathPart, search: { tab: tabParam } as never });
            return;
          }
          void navigate({ to: rawTo });
        }}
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
