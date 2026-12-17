import { describe, expect, it, vi } from "vitest";

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    stores: [
      {
        id: "store_test",
        name: "Test Avto",
        active: true,
        plan: "Business",
      },
    ],
    store_constants: {
      store_test: {
        branches: ["Asosiy ombor", "Sergeli filiali"],
      },
    },
    products: [
      {
        id: "p1",
        storeId: "store_test",
        name: "Cobalt Kolodka",
        vehicle: "Cobalt",
        quantity: 0,
        minQty: 5,
        buyPrice: 100000,
      },
      {
        id: "p2",
        storeId: "store_test",
        name: "Gentra Filtr",
        vehicle: "Gentra",
        quantity: 2,
        minQty: 5,
        buyPrice: 30000,
      },
    ],
    customers: [
      { id: "c1", storeId: "store_test", name: "Alisher", phone: "+998901112233", debt: 450000 },
    ],
    sales: [
      // 2026-12-16 20:30 UTC = 2026-12-17 01:30 Toshkent (UTC+5)!
      {
        id: "s_today",
        storeId: "store_test",
        date: "2026-12-16T20:30:00.000Z",
        paymentType: "Naqd",
        total: 600000,
        profit: 200000,
        discount: 20000,
        paid: 600000,
        branch: "Asosiy ombor",
        items: [{ productId: "p1", productName: "Cobalt Kolodka", qty: 3, price: 200000 }],
      },
      {
        id: "s_today_br2",
        storeId: "store_test",
        date: "2026-12-17T06:00:00.000Z",
        paymentType: "Karta",
        total: 300000,
        profit: 100000,
        paid: 300000,
        branch: "Sergeli filiali",
        items: [{ productId: "p2", productName: "Gentra Filtr", qty: 5, price: 60000 }],
      },
      // Kecha (2026-12-16 10:00 Toshkent)
      {
        id: "s_yesterday",
        storeId: "store_test",
        date: "2026-12-16T05:00:00.000Z",
        paymentType: "Naqd",
        total: 600000,
        profit: 150000,
        paid: 600000,
        branch: "Asosiy ombor",
        items: [{ productId: "p1", productName: "Cobalt Kolodka", qty: 3, price: 200000 }],
      },
    ],
    expenses: [
      {
        id: "e1",
        storeId: "store_test",
        date: "2026-12-17",
        category: "Tushlik",
        amount: 50000,
      },
    ],
    sale_returns: [],
    debt_payments: [],
  },
}));

vi.mock("../db.js", () => ({
  isSupabaseConfigured: false,
  supabaseClient: null,
  readLocalDb: () => structuredClone(mockDb),
  writeLocalDb: () => {},
  getCached: async () => null,
  setCached: async () => {},
  clearCached: async () => {},
  fetchAllSupabaseRows: async () => ({ data: [] }),
}));

import {
  buildDailyReportMessage,
  buildLowStockMessages,
  buildPeriodReportMessage,
} from "./reports.js";

describe("telegram reports (Tashkent timezone, breakdown & top products)", () => {
  it("groups Tashkent midnight-05:00 sales under Tashkent date and shows branches, comparison & top products", async () => {
    const msg = await buildDailyReportMessage("store_test", "2026-12-17");

    expect(msg).toContain("Test Avto — Kunlik hisobot");
    expect(msg).toContain("17.12.2026");
    expect(msg).toContain("2 ta chek");
    expect(msg).toContain("+50%");
    expect(msg).toContain("Asosiy ombor");
    expect(msg).toContain("Sergeli filiali");
    expect(msg).toContain("Bugungi TOP tovarlar");
    expect(msg).toContain("Cobalt Kolodka");
    expect(msg).toContain("450");
    expect(msg).toContain("Kassadagi naqd qoldiq");
  });

  it("formats low-stock report with out-of-stock and low-stock counters", async () => {
    const msgs = await buildLowStockMessages("store_test");
    expect(msgs[0]).toContain("🔴 Tugagan: <b>1 ta</b>");
    expect(msgs[0]).toContain("🟡 Kam qolgan: <b>1 ta</b>");
  });

  it("builds multi-day period summary", async () => {
    const msg = await buildPeriodReportMessage("store_test", 7);
    expect(msg).toContain("Oxirgi 7 kunlik hisobot");
  });
});
