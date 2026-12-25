import { getToken } from "./api";

const APP_MODE_SESSION_KEY = "avtostock-app-shell";
const MOBILE_APP_SESSION_KEY = "avtostock-mobile-shell";

/**
 * Returns true when running inside the dedicated Android APK (`AvtoStockMobile` / Capacitor)
 * or explicit `?mobile=1` mode.
 */
export function isMobileApp(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mobile") === "1") {
      window.sessionStorage.setItem(MOBILE_APP_SESSION_KEY, "1");
      return true;
    }
    if (window.sessionStorage.getItem(MOBILE_APP_SESSION_KEY) === "1") {
      return true;
    }
  } catch {
    // Ignore storage access errors
  }

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (ua.includes("AvtoStockMobile")) return true;

  const win = window as unknown as { Capacitor?: unknown };
  return Boolean(win.Capacitor);
}

/**
 * Returns true when running inside the dedicated Desktop (.exe), Android (.apk),
 * or standalone app shell, so marketing landing pages and public links are bypassed cleanly.
 */
export function isDesktopOrAppMode(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("app") === "1" || params.get("desktop") === "1") {
      window.sessionStorage.setItem(APP_MODE_SESSION_KEY, "1");
      return true;
    }
    if (window.sessionStorage.getItem(APP_MODE_SESSION_KEY) === "1") {
      return true;
    }
  } catch {
    // Ignore storage access errors
  }

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (
    ua.includes("AvtoStockDesktop") ||
    ua.includes("AvtoStockMobile") ||
    ua.includes("Electron")
  ) {
    return true;
  }

  const win = window as unknown as {
    avtostockDesktop?: { isDesktop?: boolean };
    Capacitor?: unknown;
  };
  if (win.avtostockDesktop?.isDesktop || win.Capacitor) {
    return true;
  }

  return false;
}

/**
 * Returns the initial authenticated home route ("/stores" or "/dashboard") if a stored
 * token + session user exist, otherwise null.
 */
export function getAuthenticatedRedirectPath(): "/stores" | "/dashboard" | null {
  if (typeof window === "undefined") return null;
  const token = getToken();
  const raw = window.localStorage.getItem("autoerp-pro-v2");
  if (!token || !raw) return null;

  try {
    const parsed = JSON.parse(raw) as { state?: { user?: { role?: string } } };
    const user = parsed?.state?.user;
    if (!user) return null;
    return user.role === "SuperAdmin" ? "/stores" : "/dashboard";
  } catch {
    return null;
  }
}
