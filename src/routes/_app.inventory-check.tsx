import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const StockChecksPage = lazy(() =>
  import("@/components/stock-checks/StockChecksPage").then((m) => ({
    default: m.StockChecksPage,
  })),
);

export const Route = createFileRoute("/_app/inventory-check")({
  component: StockChecksRouteWrapper,
});

function StockChecksRouteWrapper() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <StockChecksPage />
    </Suspense>
  );
}
