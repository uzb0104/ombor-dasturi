import { createFileRoute } from "@tanstack/react-router";
import { SalesPage } from "@/components/sales/SalesPage";

export type SalesTab = "pos" | "orders" | "history";

const VALID_SALES_TABS = new Set<SalesTab>(["pos", "orders", "history"]);

export const Route = createFileRoute("/_app/sales")({
  validateSearch: (search: Record<string, unknown>): { tab?: SalesTab } => {
    const raw = typeof search.tab === "string" ? (search.tab as SalesTab) : undefined;
    return raw && VALID_SALES_TABS.has(raw) ? { tab: raw } : {};
  },
  component: SalesRouteWrapper,
});

function SalesRouteWrapper() {
  const { tab } = Route.useSearch();
  return <SalesPage tab={tab || "pos"} />;
}
