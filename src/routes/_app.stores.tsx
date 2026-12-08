import { createFileRoute } from "@tanstack/react-router";
import { StoresManagementPage } from "@/components/stores/StoresManagementPage";

export const Route = createFileRoute("/_app/stores")({
  component: StoresManagementPage,
});
