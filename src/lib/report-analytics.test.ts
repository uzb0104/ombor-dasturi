import { describe, expect, it } from "vitest";
import {
  buildBranchBreakdown,
  buildDailyTrendPoints,
  buildPaymentBreakdown,
  buildProductBreakdown,
  buildSellerBreakdown,
  buildStaleProductsReport,
  computeFinancialSummary,
  filterRecordsByPeriodAndBranch,
} from "./report-analytics";
import type { Employee, Expense, Product, Sale, SaleReturn } from "./types";

const SAMPLE_SALES: Sale[] = [
  {
    id: "s1",
    date: "2026-12-20T10:15:00.000Z",
    customerId: null,
    sellerId: "e1",
    items: [
      { productId: "p1", productName: "Castrol 5W-30", qty: 2, price: 200000, buyPrice: 150000 },
    ],
    discount: 10000,
    paymentType: "Naqd",
    total: 390000,
    profit: 90000,
    paid: 390000,
    branch: "Asosiy filial",
  },
  {
    id: "s2",
    date: "2026-12-21T14:20:00.000Z",
    customerId: null,
    sellerId: "e2",
    items: [{ productId: "p2", productName: "Filtr", qty: 1, price: 100000, buyPrice: 60000 }],
    discount: 0,
    paymentType: "Karta",
    total: 100000,
    profit: 40000,
    paid: 100000,
    branch: "Jizzax-2",
  },
];

const SAMPLE_EXPENSES: Expense[] = [
  {
    id: "x1",
    date: "2026-12-21T08:00:00.000Z",
    category: "Arenda",
    amount: 50000,
    note: "",
    branch: "Asosiy filial",
  },
];

const SAMPLE_RETURNS: SaleReturn[] = [
  {
    id: "r1",
    storeId: "st1",
    saleId: "s1",
    customerId: null,
    customerName: "Mijoz",
    branch: "Asosiy filial",
    date: "2026-12-21T16:00:00.000Z",
    items: [],
    totalRefund: 25000,
    profitReduction: 5000,
    debtReduction: 0,
    paymentMethod: "Naqd",
    reason: "Test",
    createdById: "e1",
    createdByName: "Ali",
    createdAt: "2026-12-21T16:00:00.000Z",
  },
];

const EMPLOYEES: Employee[] = [
  {
    id: "e1",
    name: "Ali",
    phone: "",
    role: "Sotuvchi",
    salary: 0,
    advance: 0,
    hireDate: "2026-01-01",
    status: "Faol",
  },
  {
    id: "e2",
    name: "Vali",
    phone: "",
    role: "Sotuvchi",
    salary: 0,
    advance: 0,
    hireDate: "2026-01-01",
    status: "Faol",
  },
];

const PRODUCTS: Product[] = [
  {
    id: "p1",
    name: "Castrol 5W-30",
    vehicle: "Cobalt",
    category: "Moy",
    buyPrice: 150000,
    sellPrice: 200000,
    quantity: 10,
    minQty: 2,
  },
  {
    id: "p2",
    name: "Filtr",
    vehicle: "Nexia",
    category: "Filtr",
    buyPrice: 60000,
    sellPrice: 100000,
    quantity: 5,
    minQty: 1,
  },
];

describe("report analytics helpers", () => {
  it("filters sales by custom date range and branch", () => {
    const branchFiltered = filterRecordsByPeriodAndBranch(SAMPLE_SALES, {
      period: "custom",
      customFrom: "2026-12-20",
      customTo: "2026-12-21",
      branch: "Jizzax-2",
    });
    expect(branchFiltered).toHaveLength(1);
    expect(branchFiltered[0].id).toBe("s2");
  });

  it("computes P&L summary, daily chart points, branch, seller, payment & product breakdowns", () => {
    const summary = computeFinancialSummary(SAMPLE_SALES, SAMPLE_EXPENSES, SAMPLE_RETURNS);
    expect(summary.totalSales).toBe(490000);
    expect(summary.totalProfit).toBe(130000);
    expect(summary.totalExpense).toBe(50000);
    expect(summary.totalReturnsRefund).toBe(25000);
    expect(summary.netOperatingProfit).toBe(75000);
    expect(summary.itemsSold).toBe(3);

    const chart = buildDailyTrendPoints(SAMPLE_SALES);
    expect(chart).toHaveLength(2);

    const branches = buildBranchBreakdown(SAMPLE_SALES);
    expect(branches[0].branch).toBe("Asosiy filial");
    expect(Math.round(branches[0].sharePct)).toBe(80);

    const sellers = buildSellerBreakdown(SAMPLE_SALES, EMPLOYEES, { e1: 2.5 });
    expect(sellers[0].name).toBe("Ali");
    expect(sellers[0].commissionPct).toBe(2.5);
    expect(sellers[0].bonusAmount).toBe(9750);
    expect(sellers[1].name).toBe("Vali");
    expect(sellers[1].bonusAmount).toBe(0);

    const payments = buildPaymentBreakdown(SAMPLE_SALES);
    expect(payments[0].type).toBe("Naqd");

    const prodItems = buildProductBreakdown(SAMPLE_SALES, PRODUCTS);
    expect(prodItems[0].totalRevenue).toBe(400000);
    expect(prodItems[0].marginPct).toBe(25);
  });

  it("identifies stale (nelikvid) stock and computes frozen capital accurately", () => {
    const stale = buildStaleProductsReport(
      [
        ...PRODUCTS,
        {
          id: "p3",
          name: "Sement M400",
          vehicle: "",
          category: "Quruq aralashmalar",
          buyPrice: 40000,
          sellPrice: 48000,
          quantity: 15,
          minQty: 5,
          attributes: { unit: "qop" },
        },
      ],
      SAMPLE_SALES,
      {
        staleDays: 30,
        now: new Date("2027-01-25T10:00:00.000Z"),
      },
    );

    expect(stale.map((x) => x.productId)).toEqual(["p1", "p3", "p2"]);
    expect(stale.find((x) => x.productId === "p3")).toMatchObject({
      unit: "qop",
      frozenCapital: 600000,
      daysSinceLastSale: null,
    });
    expect(stale.find((x) => x.productId === "p1")?.daysSinceLastSale).toBeGreaterThanOrEqual(30);
  });
});
