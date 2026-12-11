import { describe, expect, it } from "vitest";
import {
  hasRoutePermission,
  getEffectiveSellPrice,
  getEffectiveBuyPrice,
  daysUntilExpiry,
} from "./constants";

describe("route permissions & USD pricing", () => {
  it("allows Admin to access all routes except SuperAdmin /stores", () => {
    const admin = { role: "Admin", permissions: [] };
    expect(hasRoutePermission(admin, "/dashboard")).toBe(true);
    expect(hasRoutePermission(admin, "/audit")).toBe(true);
    expect(hasRoutePermission(admin, "/settings")).toBe(true);
    expect(hasRoutePermission(admin, "/stores")).toBe(false);

    const superAdmin = { role: "SuperAdmin", permissions: [] };
    expect(hasRoutePermission(superAdmin, "/stores")).toBe(true);
    expect(hasRoutePermission(superAdmin, "/settings")).toBe(true);
    // Pure SuperAdmin mode (activeStoreId = null): store operational routes are hidden
    expect(hasRoutePermission(superAdmin, "/dashboard")).toBe(false);
    expect(hasRoutePermission(superAdmin, "/sales")).toBe(false);
    expect(hasRoutePermission(superAdmin, "/inventory", null)).toBe(false);
    // Inspection mode (activeStoreId set): store operational routes open temporarily
    expect(hasRoutePermission(superAdmin, "/dashboard", "store_1")).toBe(true);
    expect(hasRoutePermission(superAdmin, "/sales", "store_1")).toBe(true);
    expect(hasRoutePermission(superAdmin, "/inventory", "store_1")).toBe(true);
  });

  it("restricts non-Admin users strictly to assigned permissions plus settings", () => {
    const seller = { role: "Sotuvchi", permissions: ["/sales", "/products"] };
    expect(hasRoutePermission(seller, "/sales")).toBe(true);
    expect(hasRoutePermission(seller, "/products")).toBe(true);
    expect(hasRoutePermission(seller, "/barcode")).toBe(true);
    expect(hasRoutePermission(seller, "/settings")).toBe(true);
    expect(hasRoutePermission(seller, "/audit")).toBe(false);
    expect(hasRoutePermission(seller, "/reports")).toBe(false);
    expect(hasRoutePermission(seller, "/report-day/2026-10-29")).toBe(false);
    expect(hasRoutePermission(seller, "/incoming")).toBe(false);
  });

  it("calculates effective UZS price from USD rate when product currency is USD", () => {
    const usdProduct = {
      buyPrice: 100000,
      sellPrice: 120000,
      buyPriceUsd: 10,
      sellPriceUsd: 15,
      currency: "USD",
    };
    expect(getEffectiveBuyPrice(usdProduct, 13000)).toBe(130000);
    expect(getEffectiveSellPrice(usdProduct, 13000)).toBe(195000);
    expect(getEffectiveSellPrice({ sellPrice: 85000, currency: "UZS" }, 13000)).toBe(85000);
  });

  it("computes remaining subscription days accurately", () => {
    expect(daysUntilExpiry(null)).toBeNull();
    const today = new Date();
    const inThreeDays = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
    const iso = `${inThreeDays.getFullYear()}-${String(inThreeDays.getMonth() + 1).padStart(2, "0")}-${String(inThreeDays.getDate()).padStart(2, "0")}`;
    expect(daysUntilExpiry(iso)).toBe(3);

    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const yIso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
    expect(daysUntilExpiry(yIso)).toBe(-1);
  });

  it("enforces storeAllowedModules plan restrictions even for Store Admin", () => {
    const startAdmin = {
      role: "Admin",
      permissions: [],
      storeAllowedModules: ["/dashboard", "/products", "/sales"],
    };
    expect(hasRoutePermission(startAdmin, "/dashboard")).toBe(true);
    expect(hasRoutePermission(startAdmin, "/products")).toBe(true);
    expect(hasRoutePermission(startAdmin, "/barcode")).toBe(true);
    expect(hasRoutePermission(startAdmin, "/settings")).toBe(true);
    expect(hasRoutePermission(startAdmin, "/reports")).toBe(false);
    expect(hasRoutePermission(startAdmin, "/report-day/2026-12-11")).toBe(false);
    expect(hasRoutePermission(startAdmin, "/audit")).toBe(false);
  });
});
