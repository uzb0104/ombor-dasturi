import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const ReturnsPage = lazy(() =>
  import("@/components/returns/ReturnsPage").then((m) => ({
    default: m.ReturnsPage,
  })),
);

type ReturnsSearch = {
  saleId?: string;
};

export const Route = createFileRoute("/_app/returns")({
  validateSearch: (search: Record<string, unknown>): ReturnsSearch => ({
    saleId: typeof search.saleId === "string" ? search.saleId : undefined,
  }),
  component: ReturnsRouteWrapper,
});

function ReturnsRouteWrapper() {
  const { saleId } = Route.useSearch();
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <ReturnsPage initialSaleId={saleId} />
    </Suspense>
  );
}
