import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("autoerp-pro-v2");
        if (raw) {
          const parsed = JSON.parse(raw) as { state?: { user?: { role?: string } } };
          if (parsed?.state?.user?.role === "SuperAdmin") {
            throw redirect({ to: "/stores" });
          }
        }
      } catch (e) {
        if (e && typeof e === "object" && "to" in e) throw e;
      }
    }
    throw redirect({ to: "/dashboard" });
  },
});
