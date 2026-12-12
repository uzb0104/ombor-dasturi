import { Suspense, lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const TelegramPage = lazy(() =>
  import("@/components/telegram/TelegramPage").then((m) => ({
    default: m.TelegramPage,
  })),
);

export const Route = createFileRoute("/_app/telegram")({
  component: TelegramRouteWrapper,
});

function TelegramRouteWrapper() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">Yuklanmoqda...</div>
      }
    >
      <TelegramPage />
    </Suspense>
  );
}
