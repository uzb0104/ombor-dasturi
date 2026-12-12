import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const TransfersPage = lazy(() =>
  import("@/components/transfers/TransfersPage").then((m) => ({
    default: m.TransfersPage,
  })),
);

export const Route = createFileRoute("/_app/transfers")({
  component: TransfersRouteWrapper,
});

function TransfersRouteWrapper() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <TransfersPage />
    </Suspense>
  );
}
