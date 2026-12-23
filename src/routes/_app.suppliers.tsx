import { createFileRoute } from "@tanstack/react-router";
import { SupplierDebtsPage } from "@/components/suppliers/SupplierDebtsPage";

export const Route = createFileRoute("/_app/suppliers")({
  component: SupplierDebtsPage,
});
