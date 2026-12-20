import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, alerts } = vi.hoisted(() => ({
  mockDb: {
    stores: [],
    app_users: [],
    products: [],
    customers: [],
    suppliers: [],
    sales: [],
    sale_returns: [],
    debt_payments: [],
    expenses: [],
    incoming: [],
    audit_logs: [],
    price_history: [],
    stock_transfers: [],
    stock_checks: [],
    cash_shifts: [],
    store_constants: {},
  },
  alerts: [],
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
  clearCached: async () => {},
}));

vi.mock("../lib/telegram.js", () => ({
  escapeTgHtml: (s) => String(s || ""),
  getRawTelegramConfig: async () => ({ config: { enabled: true } }),
  notifyStoreAlert: async (_sid, kind, text, opts) => {
    alerts.push({ kind, text, opts });
    return { ok: true };
  },
}));

import authRouter from "./auth.js";
import productsRouter from "./products.js";
import customersRouter from "./customers.js";
import salesRouter from "./sales.js";
import shiftsRouter from "./shifts.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";

const headAdminToken = jwt.sign(
  {
    id: "u_head",
    name: "Bosh Admin",
    role: "Admin",
    storeId: "store_sec",
    branch: null,
    permissions: [],
  },
  secret,
);

const branchAdminToken = jwt.sign(
  {
    id: "u_branch",
    name: "Shogirt Admin",
    role: "Admin",
    storeId: "store_sec",
    branch: "Chilonzor",
    permissions: [],
  },
  secret,
);

const sellerToken = jwt.sign(
  {
    id: "u_seller",
    name: "Kassir",
    role: "Sotuvchi",
    storeId: "store_sec",
    branch: null,
    permissions: ["/products", "/sales", "/customers", "/shifts"],
  },
  secret,
);

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/customers", customersRouter);
  app.use("/api/sales", salesRouter);
  app.use("/api/shifts", shiftsRouter);
  return app;
}

describe("Anti-theft security rules (cost masking, below-cost block, shift note, debt lock, login alert)", () => {
  beforeEach(() => {
    alerts.length = 0;
    const passHash = bcrypt.hashSync("secret123", 4);
    Object.assign(mockDb, {
      stores: [
        {
          id: "store_sec",
          name: "AvtoZapchast",
          ownerName: "Owner",
          active: true,
          maxUsers: 10,
          maxBranches: 5,
          plan: "Pro",
          expiresAt: "2099-12-31",
          graceUntil: null,
          allowedModules: null,
        },
      ],
      app_users: [
        {
          id: "u_head",
          storeId: "store_sec",
          name: "Bosh Admin",
          email: "head@shop.uz",
          password: passHash,
          role: "Admin",
          branch: null,
          active: true,
          permissions: [],
        },
        {
          id: "u_branch",
          storeId: "store_sec",
          name: "Shogirt Admin",
          email: "chilonzor@shop.uz",
          password: passHash,
          role: "Admin",
          branch: "Chilonzor",
          active: true,
          permissions: [],
        },
      ],
      products: [
        {
          id: "p_oil",
          storeId: "store_sec",
          name: "Motor moyi 5W-30",
          buyPrice: 200000,
          buyPriceUsd: 16,
          sellPrice: 280000,
          quantity: 20,
          minQty: 2,
          branchStock: { "Asosiy ombor": 10, Chilonzor: 10 },
        },
      ],
      customers: [
        {
          id: "c_1",
          storeId: "store_sec",
          branch: "Chilonzor",
          name: "Ali Valiyev",
          phone: "998901112233",
          debt: 500000,
          totalPurchases: 1200000,
        },
      ],
      sales: [
        {
          id: "sale_1",
          storeId: "store_sec",
          branch: "Chilonzor",
          date: new Date().toISOString(),
          paymentType: "Naqd",
          total: 280000,
          paid: 280000,
          profit: 80000,
          items: [
            {
              productId: "p_oil",
              productName: "Motor moyi 5W-30",
              qty: 1,
              price: 280000,
              buyPrice: 200000,
            },
          ],
        },
      ],
      sale_returns: [],
      debt_payments: [],
      expenses: [],
      incoming: [],
      audit_logs: [],
      price_history: [],
      stock_transfers: [],
      stock_checks: [],
      cash_shifts: [],
      store_constants: {},
    });
  });

  it("1) hides buyPrice & profit in API responses from branch/staff users while showing to Head Admin", async () => {
    const app = createApp();

    const headProds = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${headAdminToken}`);
    expect(headProds.status).toBe(200);
    expect(headProds.body[0].buyPrice).toBe(200000);
    expect(headProds.body[0].buyPriceUsd).toBe(16);

    const branchProds = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${branchAdminToken}`);
    expect(branchProds.status).toBe(200);
    expect(branchProds.body[0].buyPrice).toBe(0);
    expect(branchProds.body[0].buyPriceUsd).toBe(0);

    const sellerProds = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${sellerToken}`);
    expect(sellerProds.status).toBe(200);
    expect(sellerProds.body[0].buyPrice).toBe(0);

    const branchSales = await request(app)
      .get("/api/sales")
      .set("Authorization", `Bearer ${branchAdminToken}`);
    expect(branchSales.status).toBe(200);
    expect(branchSales.body[0].profit).toBe(0);
    expect(branchSales.body[0].items[0].buyPrice).toBe(0);
  });

  it("2) blocks below-cost sales & sale check editing for branch/staff users, while computing real profit on server", async () => {
    const app = createApp();

    const belowCostItem = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({
        paymentType: "Naqd",
        total: 150000,
        paid: 150000,
        items: [
          { productId: "p_oil", productName: "Motor moyi", qty: 1, price: 150000, buyPrice: 0 },
        ],
      });
    expect(belowCostItem.status).toBe(400);

    const belowCostDiscount = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${sellerToken}`)
      .send({
        paymentType: "Naqd",
        discount: 100000,
        total: 180000,
        paid: 180000,
        items: [
          { productId: "p_oil", productName: "Motor moyi", qty: 1, price: 280000, buyPrice: 0 },
        ],
      });
    expect(belowCostDiscount.status).toBe(400);

    const validSale = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({
        id: "sale_valid_1",
        paymentType: "Naqd",
        total: 260000,
        paid: 260000,
        profit: 0,
        items: [
          { productId: "p_oil", productName: "Motor moyi", qty: 1, price: 260000, buyPrice: 0 },
        ],
      });
    expect(validSale.status).toBe(200);
    // Stored record computes authoritative cost & profit even when branch masked client sent 0
    const stored = mockDb.sales.find((s) => s.id === "sale_valid_1");
    expect(stored.profit).toBe(60000);
    expect(stored.items[0].buyPrice).toBe(200000);
    // Response returned to branch still hides profit/buyPrice
    expect(validSale.body.profit).toBe(0);

    // Branch cannot edit existing sale check (403); Head Admin can (200)
    const editDeny = await request(app)
      .put("/api/sales/sale_1")
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({ total: 100000 });
    expect(editDeny.status).toBe(403);

    const editAllow = await request(app)
      .put("/api/sales/sale_1")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .send({ note: "Admin tuzatdi" });
    expect(editAllow.status).toBe(200);
  });

  it("3) requires mandatory reason note on cash shift discrepancy and dispatches Telegram alert", async () => {
    const app = createApp();

    const openRes = await request(app)
      .post("/api/shifts/open")
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({ branch: "Chilonzor", openingCash: 100000 });
    expect(openRes.status).toBe(200);

    // Discrepancy (actual 80000 vs expected 100000) without note -> 400
    const missingNote = await request(app)
      .post(`/api/shifts/${openRes.body.id}/close`)
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({ actualCash: 80000, note: "" });
    expect(missingNote.status).toBe(400);

    const withNote = await request(app)
      .post(`/api/shifts/${openRes.body.id}/close`)
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({ actualCash: 80000, note: "20 000 so'm mayda xato chiqdi" });
    expect(withNote.status).toBe(200);
    expect(withNote.body.diffCash).toBe(-20000);
    expect(
      alerts.some((a) => a.text.includes("KAMOMAD") && a.opts?.forceBranchActivity === true),
    ).toBe(true);
  });

  it("4) blocks manual customer debt edits from branch/staff users", async () => {
    const app = createApp();

    const denyDebt = await request(app)
      .put("/api/customers/c_1")
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({ debt: 0 });
    expect(denyDebt.status).toBe(403);

    const allowProfileEdit = await request(app)
      .put("/api/customers/c_1")
      .set("Authorization", `Bearer ${branchAdminToken}`)
      .send({ name: "Ali Valiyev (VIP)" });
    expect(allowProfileEdit.status).toBe(200);

    const allowHeadDebtEdit = await request(app)
      .put("/api/customers/c_1")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .send({ debt: 100000 });
    expect(allowHeadDebtEdit.status).toBe(200);
    expect(allowHeadDebtEdit.body.debt).toBe(100000);
  });

  it("5) allows store login without blocking and sends Head Admin Telegram notification", async () => {
    const app = createApp();

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "chilonzor@shop.uz", password: "secret123" });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    expect(
      alerts.some(
        (a) =>
          a.text.includes("Shogirt Admin") &&
          a.text.includes("Chilonzor") &&
          a.opts?.forceBranchActivity === true,
      ),
    ).toBe(true);
  });
});
