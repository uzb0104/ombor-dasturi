import type { StoreBusinessType } from "./constants";
import { isRuLang } from "./i18n";
import type { Product } from "./types";

export type ImportRow = Partial<Product> & { name: string };

const HEADER_MAP: Record<
  string,
  keyof ImportRow | "buyPrice" | "sellPrice" | "wholesalePrice" | "unit"
> = {
  nom: "name",
  name: "name",
  nomi: "name",
  tovar: "name",
  наименование: "name",
  товар: "name",
  kod: "barcode",
  barcode: "barcode",
  штрихкод: "barcode",
  sku: "sku",
  артикул: "sku",
  brend: "vehicle",
  vehicle: "vehicle",
  avtomobil: "vehicle",
  kategoriya: "category",
  category: "category",
  группа: "category",
  категория: "category",
  miqdor: "quantity",
  quantity: "quantity",
  qty: "quantity",
  остаток: "quantity",
  количество: "quantity",
  birlik: "unit",
  unit: "unit",
  "o'lchovbirligi": "unit",
  olchovbirligi: "unit",
  единица: "unit",
  единицаизмерения: "unit",
  ед: "unit",
  min: "minQty",
  minqty: "minQty",
  sotib: "buyPrice",
  buy: "buyPrice",
  buyprice: "buyPrice",
  закупочнаяцена: "buyPrice",
  себестоимость: "buyPrice",
  sotuv: "sellPrice",
  sell: "sellPrice",
  sellprice: "sellPrice",
  narx: "sellPrice",
  ценапродажи: "sellPrice",
  розничнаяцена: "sellPrice",
  optom: "wholesalePrice",
  ulgurji: "wholesalePrice",
  wholesale: "wholesalePrice",
  wholesaleprice: "wholesalePrice",
  оптоваяцена: "wholesalePrice",
};

function normHeader(h: string): string {
  return String(h || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/['']/g, "'");
}

function rowToProduct(
  row: Record<string, unknown>,
  categories: string[],
  brands: string[],
): ImportRow | null {
  const mapped: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(row)) {
    const field = HEADER_MAP[normHeader(key)];
    if (field) mapped[field] = val;
  }
  const name = String(mapped.name || "").trim();
  if (!name) return null;

  const category = String(mapped.category || categories[0] || "").trim();
  const vehicle = String(mapped.vehicle || brands[0] || "").trim();
  const cat = categories.includes(category) ? category : categories[0] || category;
  const veh = brands.includes(vehicle) ? vehicle : brands[0] || vehicle;
  const rawUnit = String(mapped.unit || "").trim();
  const wholesalePrice = Math.max(0, Number(mapped.wholesalePrice) || 0);
  const attributes =
    (rawUnit && rawUnit !== "dona") || wholesalePrice > 0
      ? {
          ...(rawUnit && rawUnit !== "dona" ? { unit: rawUnit } : {}),
          ...(wholesalePrice > 0 ? { wholesalePrice: Math.round(wholesalePrice) } : {}),
        }
      : undefined;

  return {
    id: `prd_${Math.random().toString(36).slice(2, 9)}`,
    name,
    sku: String(mapped.sku || ""),
    barcode: String(mapped.barcode || "").trim(),
    vehicle: veh as Product["vehicle"],
    category: cat as Product["category"],
    supplierId: "",
    buyPrice: Number(mapped.buyPrice) || 0,
    sellPrice: Number(mapped.sellPrice) || 0,
    quantity: Number(mapped.quantity) || 0,
    minQty: Number(mapped.minQty) || 5,
    ...(attributes ? { attributes } : {}),
  };
}

export async function resolveProductImportRows(
  file: File,
  categories: string[],
  brands: string[],
): Promise<ImportRow[]> {
  const isCsv = file.name.endsWith(".csv") || file.name.endsWith(".txt");

  if (isCsv) {
    return parseProductCsv(await file.text(), categories, brands);
  }

  return parseProductSpreadsheet(await file.arrayBuffer(), categories, brands);
}

export function parseProductSpreadsheet(
  buffer: ArrayBuffer,
  categories: string[],
  brands: string[],
): Promise<ImportRow[]> {
  return import("xlsx").then((XLSX) => {
    const wb = XLSX.read(buffer, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    return rows.map((r) => rowToProduct(r, categories, brands)).filter((x): x is ImportRow => !!x);
  });
}

export function parseProductCsv(
  text: string,
  categories: string[],
  brands: string[],
): Promise<ImportRow[]> {
  return import("xlsx").then((XLSX) => {
    const wb = XLSX.read(text, { type: "string" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    return rows.map((r) => rowToProduct(r, categories, brands)).filter((x): x is ImportRow => !!x);
  });
}

export async function downloadImportTemplate(businessType: StoreBusinessType = "auto") {
  const XLSX = await import("xlsx");
  const isRu = isRuLang();
  const rows = isRu
    ? businessType === "construction"
      ? [
          [
            "наименование",
            "штрихкод",
            "категория",
            "количество",
            "единица",
            "закупочная цена",
            "цена продажи",
            "оптовая цена",
            "min",
          ],
          ["Цемент М400 (50 кг)", "4870001", "Сухие смеси", 50, "qop", 38000, 46000, 43000, 10],
        ]
      : businessType === "general"
        ? [
            [
              "наименование",
              "штрихкод",
              "категория",
              "количество",
              "единица",
              "закупочная цена",
              "цена продажи",
              "оптовая цена",
              "min",
            ],
            ["Пример товара", "4870001", "Основные товары", 20, "dona", 50000, 75000, 65000, 5],
          ]
        : [
            [
              "наименование",
              "штрихкод",
              "brend",
              "категория",
              "количество",
              "единица",
              "закупочная цена",
              "цена продажи",
              "оптовая цена",
              "min",
            ],
            [
              "Тормозные колодки",
              "4870001",
              "Chevrolet",
              "Тормозная система",
              10,
              "dona",
              50000,
              75000,
              65000,
              5,
            ],
          ]
    : businessType === "construction"
      ? [
          ["nom", "kod", "kategoriya", "miqdor", "birlik", "sotib", "sotuv", "optom", "min"],
          [
            "Sement M400 (50 kg)",
            "4870001",
            "Quruq aralashmalar",
            50,
            "qop",
            38000,
            46000,
            43000,
            10,
          ],
        ]
      : businessType === "general"
        ? [
            ["nom", "kod", "kategoriya", "miqdor", "birlik", "sotib", "sotuv", "optom", "min"],
            ["Namuna mahsulot", "4870001", "Asosiy tovarlar", 20, "dona", 50000, 75000, 65000, 5],
          ]
        : [
            [
              "nom",
              "kod",
              "brend",
              "kategoriya",
              "miqdor",
              "birlik",
              "sotib",
              "sotuv",
              "optom",
              "min",
            ],
            [
              "Tormoz kolodkasi",
              "4870001",
              "Chevrolet",
              "Tormoz tizimi",
              10,
              "dona",
              50000,
              75000,
              65000,
              5,
            ],
          ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, isRu ? "Товары" : "Tovarlar");
  XLSX.writeFile(wb, isRu ? "shablon_importa_tovarov.xlsx" : "tovarlar_import_shablon.xlsx");
}
