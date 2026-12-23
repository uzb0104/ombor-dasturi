const APP_MODE_SESSION_KEY = "avtostock-app-shell";

/**
 * Returns true when running inside the dedicated Desktop (.exe) or standalone app shell,
 * so marketing landing pages and public links are bypassed cleanly.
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
  if (ua.includes("AvtoStockDesktop") || ua.includes("Electron")) {
    return true;
  }

  const win = window as unknown as { avtostockDesktop?: { isDesktop?: boolean } };
  if (win.avtostockDesktop?.isDesktop) {
    return true;
  }

  return false;
}
