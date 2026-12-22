import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/barcode")({
  component: BarcodeRedirectPage,
});

function BarcodeRedirectPage() {
  return <Navigate to="/settings" search={{ tab: "barcode" }} replace />;
}
