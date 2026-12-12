import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const ShiftsPage = lazy(() =>
  import("@/components/shifts/ShiftsPage").then((m) => ({
    default: m.ShiftsPage,
  })),
);

export const Route = createFileRoute("/_app/shifts")({
  component: ShiftsRouteWrapper,
});

function ShiftsRouteWrapper() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <ShiftsPage />
    </Suspense>
  );
}
