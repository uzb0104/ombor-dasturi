import type { Product, ProductAttributes } from "@/lib/types";
import { VOLTAGE_OPTIONS, isBattery, isTire } from "./product-attributes";

export type FormState = {
  name: string;
  barcode: string;
  sku: string;
  vehicles: string[];
  vehicle: string;
  category: string;
  buyPrice: number;
  buyPriceUsd: number;
  sellPrice: number;
  sellPriceUsd: number;
  wholesalePrice: number;
  wholesalePriceUsd: number;
  quantity: number;
  minQty: number;
  unit: string;
  unitBrand: string;
  amperage: string;
  voltage: string;
  customVoltage: string;
  tireSize: string;
  tireSeason: string;
  image: string;
};

export function emptyProductForm(firstCategory: string, firstBrand: string): FormState {
  return {
    name: "",
    barcode: "",
    sku: "",
    vehicles: firstBrand ? [firstBrand] : [],
    vehicle: firstBrand || "",
    category: firstCategory || "Dvigatel",
    buyPrice: 0,
    buyPriceUsd: 0,
    sellPrice: 0,
    sellPriceUsd: 0,
    wholesalePrice: 0,
    wholesalePriceUsd: 0,
    quantity: 0,
    minQty: 0,
    unit: "dona",
    unitBrand: "Xitoy",
    amperage: "",
    voltage: "12V",
    customVoltage: "",
    tireSize: "",
    tireSeason: "Universal",
    image: "",
  };
}

export function generateInternalBarcode(): string {
  const rand = Math.floor(100000000 + Math.random() * 900000000);
  return `200${rand}`;
}

export function extractProductVehicles(product: Product, fallbackBrand?: string): string[] {
  const attrVehicles = (product.attributes as { vehicles?: string[] } | undefined)?.vehicles;
  if (Array.isArray(product.vehicles) && product.vehicles.length > 0) return product.vehicles;
  if (Array.isArray(attrVehicles) && attrVehicles.length > 0) return attrVehicles;
  if (product.vehicle) {
    return product.vehicle
      .split(/,\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return fallbackBrand ? [fallbackBrand] : [];
}

export function productToFormState(
  product: Product,
  categories: readonly string[],
  vehicleBrands: readonly string[],
  usdRate: number,
): FormState {
  const a = product.attributes || {};
  const v = a.voltage || "12V";
  const isPreset = VOLTAGE_OPTIONS.includes(v);
  const buyUsd =
    product.buyPriceUsd ??
    (usdRate > 0 && product.buyPrice > 0 ? Number((product.buyPrice / usdRate).toFixed(2)) : 0);
  const sellUsd =
    product.sellPriceUsd ??
    (usdRate > 0 && product.sellPrice > 0 ? Number((product.sellPrice / usdRate).toFixed(2)) : 0);
  const wsPrice = Number(a.wholesalePrice || 0);
  const wsUsd =
    a.wholesalePriceUsd !== undefined && a.wholesalePriceUsd !== null
      ? Number(a.wholesalePriceUsd)
      : usdRate > 0 && wsPrice > 0
        ? Number((wsPrice / usdRate).toFixed(2))
        : 0;
  const initialVehicles = extractProductVehicles(product, vehicleBrands[0]);

  return {
    name: product.name,
    barcode: product.barcode || "",
    sku: product.sku || "",
    vehicles: initialVehicles,
    vehicle: product.vehicle || initialVehicles.join(", "),
    category: product.category || categories[0] || "Dvigatel",
    buyPrice: product.buyPrice,
    buyPriceUsd: buyUsd,
    sellPrice: product.sellPrice || product.buyPrice,
    sellPriceUsd: sellUsd || buyUsd,
    wholesalePrice: wsPrice,
    wholesalePriceUsd: wsUsd,
    quantity: product.quantity,
    minQty: product.minQty,
    unit: a.unit || "dona",
    unitBrand: a.unitBrand || "Xitoy",
    amperage: a.amperage || "",
    voltage: isPreset ? v : "custom",
    customVoltage: isPreset ? "" : v,
    tireSize: a.tireSize || "",
    tireSeason: a.tireSeason || "Universal",
    image: product.image || "",
  };
}

export function buildValidatedAttributes(
  form: FormState,
  category: string,
  t: (key: string) => string,
): { attributes?: ProductAttributes; error?: string } {
  const attributes: ProductAttributes = {};
  if (form.unit && form.unit !== "dona") attributes.unit = form.unit;
  if (form.unitBrand.trim()) attributes.unitBrand = form.unitBrand.trim();
  if (form.wholesalePrice > 0) attributes.wholesalePrice = Math.round(form.wholesalePrice);
  if (form.wholesalePriceUsd > 0) {
    attributes.wholesalePriceUsd = Number(form.wholesalePriceUsd.toFixed(2));
  }
  if (isBattery(category)) {
    if (!form.amperage.trim()) return { error: t("products.batteryRequired") };
    attributes.amperage = form.amperage.trim();
    attributes.voltage =
      form.voltage === "custom"
        ? form.customVoltage.trim() || "Boshqa"
        : form.voltage.trim() || "12V";
  }
  if (isTire(category)) {
    if (!form.tireSize.trim()) return { error: t("products.tireSizeRequired") };
    attributes.tireSize = form.tireSize.trim();
    attributes.tireSeason = form.tireSeason;
  }
  return { attributes: Object.keys(attributes).length ? attributes : undefined };
}
