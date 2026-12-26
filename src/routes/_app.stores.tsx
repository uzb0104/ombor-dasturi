import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

export type StoresTab =
  | "dashboard"
  | "stores"
  | "payments"
  | "announcements"
  | "audit"
  | "tickets"
  | "chat"
  | "plans";

const VALID_TABS = new Set<StoresTab>([
  "dashboard",
  "stores",
  "payments",
  "announcements",
  "audit",
  "tickets",
  "chat",
  "plans",
]);

const StoresManagementPage = lazy(() =>
  import("@/components/stores/StoresManagementPage").then((m) => ({
    default: m.StoresManagementPage,
  })),
);

export const Route = createFileRoute("/_app/stores")({
  validateSearch: (search: Record<string, unknown>): { tab?: StoresTab } => {
    const raw = typeof search.tab === "string" ? (search.tab as StoresTab) : undefined;
    return raw && VALID_TABS.has(raw) ? { tab: raw } : {};
  },
  component: StoresRouteWrapper,
});

function StoresRouteWrapper() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <StoresManagementPage />
    </Suspense>
  );
}
