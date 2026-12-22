import { describe, expect, it } from "vitest";
import { buildStockMovementEntries, summarizeProductOstatka } from "./inventory-movements";
import type { IncomingStock, Product, Sale, SaleReturn, StockTransfer } from "./types";

const products: Product[] = [
  {
    id: "p1",
    name: "Cobalt Kolodka",
    vehicle: "Cobalt",
    category: "Tormoz",
    buyPrice: 100000,
    sellPrice: 150000,
    quantity: 12,
    minQty: 3,
    branchStock: { "Asosiy ombor": 8, "Filial 1": 4 },
  },
];

const incoming: IncomingStock[] = [
  {
    id: "i1",
    date: "2026-12-20T09:00:00.000Z",
    supplierId: null,
    productId: "p1",
    qty: 10,
    buyPrice: 100000,
    invoice: "INV-1",
    status: "applied",
    branch: "Asosiy ombor",
  },
  {
    id: "i2_pending",
    date: "2026-12-20T10:00:00.000Z",
    supplierId: null,
    productId: "p1",
    qty: 50,
    buyPrice: 100000,
    invoice: "INV-2",
    status: "pending",
    branch: "Asosiy ombor",
  },
];

const sales: Sale[] = [
  {
    id: "s1",
    date: "2026-12-21T10:00:00.000Z",
    customerId: null,
    sellerId: null,
    items: [{ productId: "p1", qty: 2, price: 150000, buyPrice: 100000 }],
    discount: 0,
    paymentType: "Naqd",
    total: 300000,
    profit: 100000,
    branch: "Filial 1",
  },
];

const returns: SaleReturn[] = [
  {
    id: "r1",
    storeId: "store_1",
    saleId: "s1",
    customerId: null,
    customerName: "Umumiy mijoz",
    date: "2026-12-21T12:00:00.000Z",
    items: [
      {
        productId: "p1",
        productName: "Cobalt Kolodka",
        qty: 1,
        unitPrice: 150000,
        buyPrice: 100000,
        refundAmount: 150000,
      },
    ],
    totalRefund: 150000,
    profitReduction: 50000,
    debtReduction: 0,
    paymentMethod: "Naqd",
    reason: "Mos kelmadi",
    branch: "Filial 1",
    createdById: "u1",
    createdByName: "Admin",
    createdAt: "2026-12-21T12:00:00.000Z",
  },
];

const transfers: StockTransfer[] = [
  {
    id: "t1",
    storeId: "store_1",
    date: "2026-12-20",
    fromBranch: "Asosiy ombor",
    toBranch: "Filial 1",
    status: "Tasdiqlangan",
    items: [{ productId: "p1", productName: "Cobalt Kolodka", qty: 5 }],
    note: "",
    createdById: "u1",
    createdByName: "Admin",
    confirmedByName: "Admin",
    confirmedAt: "2026-12-20T11:00:00.000Z",
    createdAt: "2026-12-20T11:00:00.000Z",
  },
];

describe("inventory movements and ostatka summaries", () => {
  it("computes company-wide in/out without double-counting internal transfers", () => {
    const rows = summarizeProductOstatka({
      products,
      incoming,
      sales,
      returns,
      transfers,
      activeBranch: "all",
      branches: ["Asosiy ombor", "Filial 1"],
    });

    expect(rows[0].qty).toBe(12);
    expect(rows[0].inQty).toBe(11); // 10 incoming + 1 return (pending ignored)
    expect(rows[0].outQty).toBe(2); // 2 sold
    expect(rows[0].buyValue).toBe(1200000);
    expect(rows[0].sellValue).toBe(1800000);
  });

  it("attributes transfers as branch-specific in/out when viewing a single branch", () => {
    const rows = summarizeProductOstatka({
      products,
      incoming,
      sales,
      returns,
      transfers,
      activeBranch: "Filial 1",
      branches: ["Asosiy ombor", "Filial 1"],
    });

    expect(rows[0].qty).toBe(4);
    expect(rows[0].inQty).toBe(6); // 5 transfer in + 1 return
    expect(rows[0].outQty).toBe(2); // 2 sold in Filial 1

    const movements = buildStockMovementEntries({
      products,
      incoming,
      sales,
      returns,
      transfers,
      activeBranch: "Filial 1",
      branches: ["Asosiy ombor", "Filial 1"],
    });
    expect(
      movements.some((m) => m.source === "transfer" && m.direction === "in" && m.qty === 5),
    ).toBe(true);
  });
});
