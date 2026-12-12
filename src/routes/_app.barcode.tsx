import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const BarcodePrintPage = lazy(() =>
  import("@/components/barcode/BarcodePrintPage").then((m) => ({
    default: m.BarcodePrintPage,
  })),
);

export const Route = createFileRoute("/_app/barcode")({
  component: BarcodeRouteWrapper,
});

function BarcodeRouteWrapper() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <BarcodePrintPage />
    </Suspense>
  );
}
