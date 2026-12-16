import { describe, expect, it } from "vitest";
import {
  buildCustomerPurchaseItems,
  summarizeCustomerPurchases,
} from "./customer-purchase-history";
import type { Customer, Product, Sale } from "@/lib/types";

describe("customer-purchase-history", () => {
  const customers: Customer[] = [
    {
      id: "c1",
      name: "Alisher",
      phone: "+998901112233",
      address: "Sergeli",
      vehicle: "Cobalt",
      totalPurchases: 300000,
      debt: 50000,
    },
  ];

  const products: Product[] = [
    {
      id: "p1",
      name: "Tormoz kolodka",
      vehicle: "Cobalt",
      category: "Tormoz",
      buyPrice: 40000,
      sellPrice: 60000,
      quantity: 10,
      minQty: 2,
    },
    {
      id: "p2",
      name: "Moy filtri",
      vehicle: "Gentra",
      category: "Filtr",
      buyPrice: 20000,
      sellPrice: 30000,
      quantity: 8,
      minQty: 2,
    },
  ];

  const sales: Sale[] = [
    {
      id: "s1",
      date: "2026-12-10T10:00:00.000Z",
      customerId: "c1",
      sellerId: "u1",
      items: [
        { productId: "p1", qty: 2, price: 60000, buyPrice: 40000 },
        { productId: "p2", qty: 1, price: 30000, buyPrice: 20000 },
      ],
      discount: 0,
      paymentType: "Naqd",
      total: 150000,
      profit: 50000,
    },
    {
      id: "s2",
      date: "2026-12-12T12:00:00.000Z",
      customerId: null,
      sellerId: "u1",
      items: [{ productId: "p2", qty: 3, price: 30000, buyPrice: 20000 }],
      discount: 0,
      paymentType: "Karta",
      total: 90000,
      profit: 30000,
    },
  ];

  it("flattens customer and general sales newest-first with product details", () => {
    const rows = buildCustomerPurchaseItems(sales, customers, products);
    expect(rows).toHaveLength(3);
    expect(rows[0].saleId).toBe("s2");
    expect(rows[0].customerId).toBe("general");
    expect(rows[0].customerName).toBe("Umumiy mijoz");
    expect(rows[1].customerName).toBe("Alisher");
    expect(rows[1].lineTotal).toBe(120000);
  });

  it("aggregates total units, orders, debt, and top products per customer", () => {
    const rows = buildCustomerPurchaseItems(sales, customers, products);
    const summary = summarizeCustomerPurchases(rows, customers);
    expect(summary).toHaveLength(2);
    expect(summary[0].customerId).toBe("c1");
    expect(summary[0].ordersCount).toBe(1);
    expect(summary[0].totalUnits).toBe(3);
    expect(summary[0].totalSpent).toBe(150000);
    expect(summary[0].debt).toBe(50000);
    expect(summary[0].topProductsSummary).toBe("Tormoz kolodka (2), Moy filtri (1)");
  });
});
