import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, useRouter } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { FestiveTickerBanner } from "@/components/common/FestiveTickerBanner";
import { SnowfallOverlay } from "@/components/common/SnowfallOverlay";
import { useLang } from "@/lib/i18n";
import { translate } from "@/lib/i18n/translations";
import { ErrorBoundary } from "@/components/ErrorBoundary";

function useRootT() {
  const rawLang = useLang((s) => s.lang);
  const lang = rawLang === "uz_cyr" ? "uz" : rawLang;
  return (key: string) => translate(lang, key);
}

function NotFoundComponent() {
  const t = useRootT();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold">{t("error.pageNotFound")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("error.pageNotFoundDesc")}</p>
        <a
          href="/dashboard"
          className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          {t("error.goHome")}
        </a>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset?: () => void }) {
  console.error(error);
  const router = useRouter();
  const t = useRootT();
  const errorMessage = error instanceof Error ? error.message : String(error ?? "");
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">{t("error.loadFailed")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{errorMessage}</p>
        <button
          onClick={() => {
            router.invalidate();
            reset?.();
          }}
          className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          {t("error.retry")}
        </button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <FestiveTickerBanner />
        <Outlet />
        <SnowfallOverlay />
        <Toaster position="top-right" richColors />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
