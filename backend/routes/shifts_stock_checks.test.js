import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, clearedKeys } = vi.hoisted(() => ({
  mockDb: {
    stores: [],
    products: [],
    sales: [],
    sale_returns: [],
    debt_payments: [],
    expenses: [],
    audit_logs: [],
    stock_checks: [],
    cash_shifts: [],
    store_constants: {},
  },
  clearedKeys: [],
}));

vi.mock("../lib/db.js", () => ({
  isSupabaseConfigured: false,
  supabaseClient: null,
  fetchAllSupabaseRows: vi.fn(),
  readLocalDb: () => structuredClone(mockDb),
  writeLocalDb: (next) => {
    Object.assign(mockDb, next);
  },
  getCached: async () => null,
  setCached: async () => {},
  clearCached: async (key) => {
    clearedKeys.push(key);
  },
}));

vi.mock("../lib/telegram.js", () => ({
  escapeTgHtml: (s) => String(s || ""),
  notifyStoreAlert: async () => ({ ok: true }),
}));

import stockChecksRouter from "./stockChecks.js";
import shiftsRouter from "./shifts.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const adminToken = jwt.sign(
  {
    id: "u_admin",
    name: "Bosh admin",
    role: "Admin",
    storeId: "store_default",
    permissions: [],
  },
  secret,
);

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/stock-checks", stockChecksRouter);
  app.use("/api/shifts", shiftsRouter);
  return app;
}

describe("stock checks & cash shifts lifecycle", () => {
  beforeEach(() => {
    mockDb.stores = [];
    mockDb.products = [
      {
        id: "p1",
        storeId: "store_default",
        name: "Kalotka T-30",
        sku: "KL-30",
        buyPrice: 40000,
        sellPrice: 65000,
        quantity: 15,
        branchStock: { "Asosiy ombor": 10, "Filial 1": 5 },
      },
    ];
    mockDb.sales = [];
    mockDb.sale_returns = [];
    mockDb.debt_payments = [];
    mockDb.expenses = [];
    mockDb.audit_logs = [];
    mockDb.stock_checks = [];
    mockDb.cash_shifts = [];
    mockDb.store_constants = {};
    clearedKeys.length = 0;
  });

  it("creates draft stock check without mutating stock, then updates branch & total qty on confirm", async () => {
    const app = createApp();

    const draftRes = await request(app)
      .post("/api/stock-checks")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        branch: "Filial 1",
        status: "Qoralama",
        note: "Tekshiruv",
        items: [{ productId: "p1", countedQty: 8 }],
      });

    expect(draftRes.status).toBe(200);
    expect(draftRes.body.status).toBe("Qoralama");
    expect(draftRes.body.totalDiffQty).toBe(3); // 8 - 5
    expect(draftRes.body.totalDiffAmount).toBe(120000); // 3 * 40000
    expect(mockDb.products[0].quantity).toBe(15); // draft hali o'zgartirmaydi

    const confirmRes = await request(app)
      .post(`/api/stock-checks/${draftRes.body.id}/confirm`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.status).toBe("Tasdiqlangan");
    expect(mockDb.products[0].branchStock["Filial 1"]).toBe(8);
    expect(mockDb.products[0].branchStock["Asosiy ombor"]).toBe(10);
    expect(mockDb.products[0].quantity).toBe(18);
    expect(mockDb.audit_logs.length).toBe(1);
  });

  it("opens cash shift, aggregates live cash/card/debt/returns/expenses, and closes Z-report", async () => {
    const app = createApp();

    const openRes = await request(app)
      .post("/api/shifts/open")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branch: "Asosiy ombor", openingCash: 100000 });

    expect(openRes.status).toBe(200);
    expect(openRes.body.status).toBe("Ochiq");

    // Shu filialda ikkinchi ochiq smenaga ruxsat berilmasligi kerak
    const dupRes = await request(app)
      .post("/api/shifts/open")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branch: "Asosiy ombor", openingCash: 50000 });
    expect(dupRes.status).toBe(400);

    await new Promise((r) => setTimeout(r, 10));
    const insideTs = new Date().toISOString();
    await new Promise((r) => setTimeout(r, 10));
    mockDb.sales.push(
      {
        id: "s1",
        storeId: "store_default",
        date: insideTs,
        createdAt: insideTs,
        paymentType: "Naqd",
        total: 250000,
        paid: 250000,
      },
      {
        id: "s2",
        storeId: "store_default",
        date: insideTs,
        createdAt: insideTs,
        paymentType: "Karta",
        total: 80000,
        paid: 80000,
      },
    );
    mockDb.debt_payments.push({
      id: "dp1",
      storeId: "store_default",
      type: "customer",
      date: insideTs,
      createdAt: insideTs,
      amount: 50000,
      paymentMethod: "Naqd",
    });
    mockDb.sale_returns.push({
      id: "ret1",
      storeId: "store_default",
      date: insideTs,
      createdAt: insideTs,
      totalRefund: 30000,
      paymentMethod: "Naqd",
    });
    mockDb.expenses.push({
      id: "exp1",
      storeId: "store_default",
      date: insideTs,
      createdAt: insideTs,
      amount: 20000,
    });

    // Kutilgan naqd = 100000 + 250000 + 50000 - 30000 - 20000 = 350000
    const listRes = await request(app)
      .get("/api/shifts")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.activeShift.id).toBe(openRes.body.id);
    expect(listRes.body.livePreview.expectedCash).toBe(350000);
    expect(listRes.body.livePreview.cardSales).toBe(80000);

    const closeRes = await request(app)
      .post(`/api/shifts/${openRes.body.id}/close`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ actualCash: 345000, note: "Smena yopildi" });

    expect(closeRes.status).toBe(200);
    expect(closeRes.body.status).toBe("Yopiq");
    expect(closeRes.body.expectedCash).toBe(350000);
    expect(closeRes.body.actualCash).toBe(345000);
    expect(closeRes.body.diffCash).toBe(-5000);
    expect(closeRes.body.salesCount).toBe(2);
  });
});
