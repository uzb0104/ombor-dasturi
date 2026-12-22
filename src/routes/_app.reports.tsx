import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

export type ReportsTab = "overview" | "products" | "sales" | "calendar";

const VALID_REPORT_TABS = new Set<ReportsTab>(["overview", "products", "sales", "calendar"]);

const ReportsCalendarPage = lazy(() =>
  import("@/components/reports/ReportsCalendarPage").then((m) => ({
    default: m.ReportsCalendarPage,
  })),
);

export const Route = createFileRoute("/_app/reports")({
  validateSearch: (search: Record<string, unknown>): { tab?: ReportsTab } => {
    const raw = typeof search.tab === "string" ? (search.tab as ReportsTab) : undefined;
    return raw && VALID_REPORT_TABS.has(raw) ? { tab: raw } : {};
  },
  component: ReportsRouteWrapper,
});

function ReportsRouteWrapper() {
  const { tab } = Route.useSearch();
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <ReportsCalendarPage tab={tab || "overview"} />
    </Suspense>
  );
}
