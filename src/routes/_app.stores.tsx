import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const StoresManagementPage = lazy(() =>
  import("@/components/stores/StoresManagementPage").then((m) => ({
    default: m.StoresManagementPage,
  })),
);

export const Route = createFileRoute("/_app/stores")({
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
