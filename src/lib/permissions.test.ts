import { describe, expect, it } from "vitest";
import { hasRoutePermission, getEffectiveSellPrice, getEffectiveBuyPrice } from "./constants";

describe("route permissions & USD pricing", () => {
  it("allows Admin to access all routes except SuperAdmin /stores", () => {
    const admin = { role: "Admin", permissions: [] };
    expect(hasRoutePermission(admin, "/dashboard")).toBe(true);
    expect(hasRoutePermission(admin, "/audit")).toBe(true);
    expect(hasRoutePermission(admin, "/settings")).toBe(true);
    expect(hasRoutePermission(admin, "/stores")).toBe(false);

    const superAdmin = { role: "SuperAdmin", permissions: [] };
    expect(hasRoutePermission(superAdmin, "/stores")).toBe(true);
    expect(hasRoutePermission(superAdmin, "/dashboard")).toBe(true);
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
});
