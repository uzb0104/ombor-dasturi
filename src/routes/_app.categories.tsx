import { createFileRoute } from "@tanstack/react-router";
import { CategoriesPage } from "@/components/categories/CategoriesPage";

export const Route = createFileRoute("/_app/categories")({
  validateSearch: (search: Record<string, unknown>): { tab?: "brands" } =>
    search.tab === "brands" ? { tab: "brands" } : {},
  component: CategoriesRouteWrapper,
});

function CategoriesRouteWrapper() {
  const { tab } = Route.useSearch();
  return <CategoriesPage initialTab={tab === "brands" ? "brands" : "categories"} />;
}
