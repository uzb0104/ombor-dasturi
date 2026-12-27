import { describe, expect, it } from "vitest";
import {
  hasRoutePermission,
  hasSaasPermission,
  getEffectiveSellPrice,
  getEffectiveBuyPrice,
  daysUntilExpiry,
  canAccessCostAndExport,
  getProductUnit,
  getProductUnitsForBusiness,
  getEffectiveWholesalePrice,
  hasSalesTabPermission,
  expandLegacySalesPermissions,
  PERMISSION_MODULES,
  PLAN_MODULES,
  resolveDefaultUserRoute,
  SAAS_PLANS,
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

    const debtsSeller = { role: "Sotuvchi", permissions: ["/sales", "/debts"] };
    expect(hasRoutePermission(debtsSeller, "/debts")).toBe(true);
    expect(hasRoutePermission(debtsSeller, "/suppliers")).toBe(true);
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

  it("supports full and scoped SuperAdmin SaaS permissions", () => {
    expect(hasSaasPermission({ role: "Admin", permissions: [] }, "saas:dashboard")).toBe(false);
    expect(hasSaasPermission({ role: "SuperAdmin", permissions: [] }, "saas:settings")).toBe(true);
    expect(hasSaasPermission({ role: "SuperAdmin", permissions: [] }, "saas:payments")).toBe(true);

    const helperSuper = {
      role: "SuperAdmin",
      permissions: ["saas:dashboard", "saas:stores"],
    };
    expect(hasSaasPermission(helperSuper, "saas:dashboard")).toBe(true);
    expect(hasSaasPermission(helperSuper, "saas:stores")).toBe(true);
    expect(hasSaasPermission(helperSuper, "saas:payments")).toBe(false);
    expect(hasSaasPermission(helperSuper, "saas:settings")).toBe(false);
  });

  it("allows cost price & export only for Head Store Admin and SuperAdmin", () => {
    expect(canAccessCostAndExport(null)).toBe(false);
    expect(canAccessCostAndExport({ role: "Admin", branch: null })).toBe(true);
    expect(canAccessCostAndExport({ role: "SuperAdmin", branch: null })).toBe(true);
    expect(canAccessCostAndExport({ role: "Admin", branch: "Chilonzor" })).toBe(false);
    expect(canAccessCostAndExport({ role: "Sotuvchi", branch: null })).toBe(false);
    expect(canAccessCostAndExport({ role: "Omborchi", branch: "Filial 1" })).toBe(false);
  });

  it("resolves product measurement unit with fallback to dona", () => {
    expect(getProductUnit()).toBe("dona");
    expect(getProductUnit({ attributes: {} })).toBe("dona");
    expect(getProductUnit({ attributes: { unit: "metr" } })).toBe("metr");
    expect(getProductUnit({ attributes: { unit: "  qop  " } })).toBe("qop");
  });

  it("filters construction-only units out of auto and general business modes", () => {
    const autoUnits = getProductUnitsForBusiness("auto");
    expect(autoUnits).toEqual(["dona", "dona/pachka", "komplekt", "litr"]);
    expect(autoUnits).not.toContain("kg");
    expect(autoUnits).not.toContain("metr");
    expect(autoUnits).not.toContain("pachka");
    expect(autoUnits).not.toContain("qop");
    expect(autoUnits).not.toContain("m²");
    expect(autoUnits).not.toContain("rulon");

    const generalUnits = getProductUnitsForBusiness("general");
    expect(generalUnits).not.toContain("qop");
    expect(generalUnits).not.toContain("m²");

    const constructionUnits = getProductUnitsForBusiness("construction");
    expect(constructionUnits).toContain("qop");
    expect(constructionUnits).toContain("m²");
    expect(constructionUnits).toContain("rulon");
  });

  it("computes effective UZS wholesale price cleanly from USD or UZS", () => {
    expect(
      getEffectiveWholesalePrice(
        { currency: "USD", attributes: { wholesalePriceUsd: 12, wholesalePrice: 140000 } },
        13000,
      ),
    ).toBe(156000);
    expect(
      getEffectiveWholesalePrice({ currency: "UZS", attributes: { wholesalePrice: 95000 } }, 13000),
    ).toBe(95000);
    expect(getEffectiveWholesalePrice({ currency: "UZS", attributes: {} }, 13000)).toBe(0);
  });

  it("enforces granular sales sub-permissions while remaining compatible with legacy /sales", () => {
    const legacySeller = { role: "Sotuvchi", permissions: ["/sales"] };
    expect(hasRoutePermission(legacySeller, "/sales")).toBe(true);
    expect(hasSalesTabPermission(legacySeller, "pos")).toBe(true);
    expect(hasSalesTabPermission(legacySeller, "orders")).toBe(true);
    expect(hasSalesTabPermission(legacySeller, "history")).toBe(true);
    expect(expandLegacySalesPermissions(legacySeller.permissions)).toEqual([
      "/sales:pos",
      "/sales:orders",
      "/sales:history",
    ]);

    const cashierOnly = { role: "Sotuvchi", permissions: ["/sales:pos"] };
    expect(hasRoutePermission(cashierOnly, "/sales")).toBe(true);
    expect(hasSalesTabPermission(cashierOnly, "pos")).toBe(true);
    expect(hasSalesTabPermission(cashierOnly, "orders")).toBe(false);
    expect(hasSalesTabPermission(cashierOnly, "history")).toBe(false);

    const storeAdmin = {
      role: "Admin",
      permissions: [],
      storeAllowedModules: ["/dashboard", "/products", "/sales"],
    };
    expect(hasSalesTabPermission(storeAdmin, "pos")).toBe(true);
    expect(hasSalesTabPermission(storeAdmin, "orders")).toBe(true);
    expect(hasSalesTabPermission(storeAdmin, "history")).toBe(true);

    expect(PERMISSION_MODULES.map((m) => m.path)).toEqual(
      expect.arrayContaining(["/sales:pos", "/sales:orders", "/sales:history"]),
    );

    expect(PLAN_MODULES.map((m) => m.path)).toContain("/sales");
    expect(SAAS_PLANS.Pro.modules).toContain("/sales");
    expect(resolveDefaultUserRoute({ role: "Sotuvchi", permissions: ["/sales:pos"] })).toBe(
      "/sales",
    );
    expect(resolveDefaultUserRoute({ role: "Sotuvchi", permissions: [] })).toBe("/settings");
  });
});
