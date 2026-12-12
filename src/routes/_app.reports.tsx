import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const ReportsCalendarPage = lazy(() =>
  import("@/components/reports/ReportsCalendarPage").then((m) => ({
    default: m.ReportsCalendarPage,
  })),
);

export const Route = createFileRoute("/_app/reports")({
  component: ReportsRouteWrapper,
});

function ReportsRouteWrapper() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <ReportsCalendarPage />
    </Suspense>
  );
}
