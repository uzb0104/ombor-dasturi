import { afterEach, describe, expect, it, vi } from "vitest";
import { getAuthenticatedRedirectPath, isDesktopOrAppMode, isMobileApp } from "./app-mode";

const { tokenRef } = vi.hoisted(() => ({ tokenRef: { current: null as string | null } }));

vi.mock("./api", () => ({
  getToken: () => tokenRef.current,
}));

describe("app-mode helpers", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    globalThis.window = originalWindow;
    tokenRef.current = null;
  });

  it("returns false in plain server environment without window", () => {
    globalThis.window = undefined as unknown as Window & typeof globalThis;
    expect(isDesktopOrAppMode()).toBe(false);
    expect(getAuthenticatedRedirectPath()).toBeNull();
  });

  it("detects ?app=1 query string and persists flag in sessionStorage", () => {
    const store = new Map<string, string>();
    globalThis.window = {
      location: { search: "?app=1" },
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    } as unknown as Window & typeof globalThis;
    expect(isDesktopOrAppMode()).toBe(true);
    expect(store.get("avtostock-app-shell")).toBe("1");
  });

  it("detects mobile/desktop user agents and preload bridge", () => {
    globalThis.window = {
      location: { search: "" },
      sessionStorage: { getItem: () => null, setItem: () => {} },
      avtostockDesktop: { isDesktop: true },
    } as unknown as Window & typeof globalThis;
    expect(isDesktopOrAppMode()).toBe(true);
  });

  it("detects Capacitor / ?mobile=1 mobile app shell", () => {
    globalThis.window = {
      location: { search: "?mobile=1" },
      sessionStorage: { getItem: () => null, setItem: () => {} },
    } as unknown as Window & typeof globalThis;
    expect(isMobileApp()).toBe(true);

    globalThis.window = {
      location: { search: "" },
      sessionStorage: { getItem: () => null, setItem: () => {} },
      Capacitor: {},
    } as unknown as Window & typeof globalThis;
    expect(isMobileApp()).toBe(true);
  });

  it("redirects signed-in users directly to /dashboard or /stores", () => {
    tokenRef.current = "jwt_abc";
    globalThis.window = {
      localStorage: {
        getItem: () => JSON.stringify({ state: { user: { role: "Admin" } } }),
      },
    } as unknown as Window & typeof globalThis;
    expect(getAuthenticatedRedirectPath()).toBe("/dashboard");

    globalThis.window = {
      localStorage: {
        getItem: () => JSON.stringify({ state: { user: { role: "SuperAdmin" } } }),
      },
    } as unknown as Window & typeof globalThis;
    expect(getAuthenticatedRedirectPath()).toBe("/stores");
  });
});
