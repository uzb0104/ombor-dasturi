import bcrypt from "bcryptjs";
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
        sellPrice: 60000,
      },
      {
        id: "p3",
        storeId: "store_test",
        name: "Damas Akkumulyator 45Ah",
        sku: "AK-45",
        vehicle: "Damas",
        quantity: 12,
        minQty: 2,
        buyPrice: 350000,
        sellPrice: 480000,
        branchStock: { "Asosiy ombor": 8, "Sergeli filiali": 4 },
      },
    ],
    app_users: [],
    cash_shifts: [
      {
        id: "sh_open",
        storeId: "store_test",
        branch: "Asosiy ombor",
        status: "Ochiq",
        openedByName: "Kassir Ali",
        openingCash: 150000,
      },
      {
        id: "sh_closed",
        storeId: "store_test",
        branch: "Sergeli filiali",
        status: "Yopiq",
        expectedCash: 500000,
        actualCash: 470000,
        note: "Mayda pul xatosi",
      },
    ],
    audit_logs: [
      {
        id: "aud_1",
        storeId: "store_test",
        ts: "2026-12-17T10:00:00.000Z",
        userName: "Sergeli Shogirt",
        action: "delete",
        entity: "sale",
        summary: "Chek #12 o'chirildi — Sabab: Xato urilgan",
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
  buildControlSummaryMessage,
  buildDailyReportMessage,
  buildLowStockMessages,
  buildPeriodReportMessage,
  buildProductSearchMessages,
} from "./reports.js";
import { summarizePeriod } from "./reportData.js";
import { authenticateBotStoreUser } from "./chatBinding.js";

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

    const monthly = await buildPeriodReportMessage("store_test", 30);
    expect(monthly).toContain("Oxirgi 30 kunlik hisobot");
  });

  it("searches products with price and branch breakdown", async () => {
    const msgs = await buildProductSearchMessages("store_test", "Damas");
    expect(msgs[0]).toContain("Damas Akkumulyator 45Ah");
    expect(msgs[0]).toContain("480");
    expect(msgs[0]).toContain("Asosiy ombor: 8");
    expect(msgs[0]).toContain("Sergeli filiali: 4");
  });

  it("builds control summary with open shifts, discrepancy alerts, and delete audit logs", async () => {
    const msg = await buildControlSummaryMessage("store_test");
    expect(msg).toContain("Ochiq smenalar (1 ta)");
    expect(msg).toContain("Kassir Ali");
    expect(msg).toContain("Smena tafovutlari");
    expect(msg).toContain("-30");
    expect(msg).toContain("Mayda pul xatosi");
    expect(msg).toContain("Chek #12 o'chirildi");
  });

  it("restricts Telegram bot authentication strictly to Head Store Admin (no branch user)", async () => {
    const hash = bcrypt.hashSync("pass123", 4);
    mockDb.app_users = [
      {
        id: "u_head",
        storeId: "store_test",
        name: "Bosh Admin",
        email: "boss@avtostock.uz",
        password: hash,
        role: "Admin",
        branch: null,
        active: true,
      },
      {
        id: "u_branch",
        storeId: "store_test",
        name: "Sergeli Shogirt",
        email: "sergeli@avtostock.uz",
        password: hash,
        role: "Admin",
        branch: "Sergeli filiali",
        active: true,
      },
    ];

    const denyBranch = await authenticateBotStoreUser("sergeli@avtostock.uz", "pass123");
    expect(denyBranch.ok).toBe(false);

    const allowHead = await authenticateBotStoreUser("boss@avtostock.uz", "pass123");
    expect(allowHead.ok).toBe(true);
    expect(allowHead.store.id).toBe("store_test");
  });

  it("splits mixed (Aralash / sale_mix_) payments accurately into cashSales and cardSales", () => {
    const summary = summarizePeriod(
      {
        products: [],
        sales: [
          {
            id: "sale_mix_1",
            date: "2026-12-18T10:00:00.000Z",
            paymentType: "Naqd",
            total: 500000,
            paid: 200000,
            profit: 120000,
            items: [],
          },
        ],
        expenses: [],
        returns: [],
        debtPayments: [],
      },
      (d) => d === "2026-12-18",
    );
    expect(summary.cashSales).toBe(200000);
    expect(summary.cardSales).toBe(300000);
    expect(summary.salesTotal).toBe(500000);
  });
});
