import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/audit")({
  component: AuditRedirectPage,
});

function AuditRedirectPage() {
  return <Navigate to="/settings" search={{ tab: "audit" }} replace />;
}
