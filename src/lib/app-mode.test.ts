import { afterEach, describe, expect, it } from "vitest";
import { isDesktopOrAppMode } from "./app-mode";

describe("isDesktopOrAppMode", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  it("returns false in plain server environment without window", () => {
    globalThis.window = undefined as unknown as Window & typeof globalThis;
    expect(isDesktopOrAppMode()).toBe(false);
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

  it("detects Electron preload bridge", () => {
    globalThis.window = {
      location: { search: "" },
      sessionStorage: { getItem: () => null, setItem: () => {} },
      avtostockDesktop: { isDesktop: true },
    } as unknown as Window & typeof globalThis;
    expect(isDesktopOrAppMode()).toBe(true);
  });
});
