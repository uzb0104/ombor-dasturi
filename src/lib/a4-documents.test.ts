import { describe, expect, it } from "vitest";
import { buildCustomerAktSverka, buildSupplierAktSverka } from "./a4-documents";
import type { Customer, DebtPayment, IncomingStock, Product, Sale, Supplier } from "./types";

describe("Akt Sverka ledger builders", () => {
  it("reconciles customer credit sales, upfront downpayment, and subsequent debt payments without double counting", () => {
    const customer: Customer = {
      id: "c1",
      name: "Azizbek",
      phone: "+998901112233",
      address: "Sergeli",
      vehicle: "Cobalt",
      totalPurchases: 1000000,
      debt: 500000,
    };
    const sales: Sale[] = [
      {
        id: "sale_1",
        date: "2026-12-01T10:00:00.000Z",
        customerId: "c1",
        sellerId: "e1",
        items: [
          {
            productId: "p1",
            productName: "Akkumulyator",
            qty: 1,
            price: 1000000,
            buyPrice: 800000,
          },
        ],
        discount: 0,
        paymentType: "Qarz",
        total: 1000000,
        profit: 200000,
        // Paid 200k upfront + 300k later = 500k paid, 500k remaining
        paid: 500000,
      },
    ];
    const debtPayments: DebtPayment[] = [
      {
        id: "dp_1",
        date: "2026-12-10T12:00:00.000Z",
        type: "customer",
        targetId: "c1",
        targetName: "Azizbek",
        amount: 300000,
        paymentMethod: "Naqd",
      },
    ];

    const res = buildCustomerAktSverka({ customer, sales, debtPayments });
    expect(res.openingBalance).toBe(0);
    expect(res.closingBalance).toBe(500000);
    expect(res.totalDebit).toBe(1000000);
    expect(res.totalCredit).toBe(500000);
  });

  it("reconciles supplier credit deliveries and debt payments accurately", () => {
    const supplier: Supplier = {
      id: "sup_1",
      name: "Sergeli Optom",
      phone: "",
      address: "",
      debt: 700000,
      deliveredProduct: "Sement va Bo'yoq",
    };
    const incoming: IncomingStock[] = [
      {
        id: "inc_1",
        date: "2026-12-02T09:00:00.000Z",
        productId: "p1",
        qty: 10,
        buyPrice: 100000,
        supplierId: "sup_1",
        invoice: "INV-01",
      },
    ];
    const products: Product[] = [
      {
        id: "p1",
        name: "Bo'yoq 5L",
        vehicle: "",
        category: "Bo'yoq va Laklar",
        buyPrice: 100000,
        sellPrice: 120000,
        quantity: 10,
        minQty: 2,
      },
    ];
    const debtPayments: DebtPayment[] = [
      {
        id: "dp_s1",
        date: "2026-12-05T15:00:00.000Z",
        type: "supplier",
        targetId: "sup_1",
        targetName: "Sergeli Optom",
        amount: 300000,
        paymentMethod: "Naqd",
      },
    ];

    const res = buildSupplierAktSverka({ supplier, incoming, products, debtPayments });
    expect(res.closingBalance).toBe(700000);
    expect(res.totalDebit).toBe(300000);
    expect(res.totalCredit).toBe(1000000);
  });
});
