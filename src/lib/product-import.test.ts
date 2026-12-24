import { describe, expect, it } from "vitest";

import { resolveProductImportRows } from "./product-import";

describe("product import resolution", () => {
  it("reads CSV content and resolves rows before import", async () => {
    const file = new File(
      [
        "nom,kod,brend,kategoriya,miqdor,sotib,sotuv,min\n",
        "Tormoz kolodkasi,B7RTC,Chevrolet,Tormoz tizimi,10,50000,75000,5\n",
        "Havo filtri,HF-01,Chevrolet,Filtrlar,4,15000,22000,2\n",
      ],
      "products.csv",
      { type: "text/csv" },
    );

    const rows = await resolveProductImportRows(file, ["Tormoz tizimi", "Filtrlar"], ["Chevrolet"]);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ name: "Tormoz kolodkasi", quantity: 10, sellPrice: 75000 });
    expect(rows[1]).toMatchObject({ name: "Havo filtri", quantity: 4, sellPrice: 22000 });
  });

  it("supports MoySklad Russian headers, units, and wholesale prices", async () => {
    const file = new File(
      [
        "Наименование,Штрихкод,Артикул,Группа,Остаток,Единица измерения,Закупочная цена,Цена продажи,Оптовая цена\n",
        "Kabel VVG 3x2.5,4870002,KB-25,Kabel va Simlar,120.5,metr,8000,12000,10500\n",
      ],
      "moysklad.csv",
      { type: "text/csv" },
    );

    const rows = await resolveProductImportRows(file, ["Kabel va Simlar"], ["Universal"]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: "Kabel VVG 3x2.5",
      barcode: "4870002",
      sku: "KB-25",
      quantity: 120.5,
      buyPrice: 8000,
      sellPrice: 12000,
      attributes: { unit: "metr", wholesalePrice: 10500 },
    });
  });
});
