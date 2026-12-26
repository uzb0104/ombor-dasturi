import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    stores: [],
    app_users: [],
    products: [],
    customers: [],
    sales: [],
    stock_transfers: [],
    sale_returns: [],
    audit_logs: [],
    saas_audit_logs: [],
    store_constants: {},
    store_settings: {},
  },
}));

vi.mock("../lib/db.js", () => ({
  isSupabaseConfigured: false,
  supabaseClient: null,
  readLocalDb: () => structuredClone(mockDb),
  writeLocalDb: (next) => {
    Object.assign(mockDb, next);
  },
  getCached: async () => null,
  setCached: async () => {},
  clearCached: async () => {},
}));

import authRouter from "./auth.js";
import storesRouter from "./stores.js";
import productsRouter from "./products.js";
import transfersRouter from "./transfers.js";
import salesRouter from "./sales.js";
import customersRouter from "./customers.js";
import returnsRouter from "./returns.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const superToken = jwt.sign(
  { id: "u_super", name: "Super", role: "SuperAdmin", permissions: [] },
  secret,
);

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRouter);
  app.use("/api/stores", storesRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/transfers", transfersRouter);
  app.use("/api/sales", salesRouter);
  app.use("/api/customers", customersRouter);
  app.use("/api/returns", returnsRouter);
  return app;
}

describe("SaaS inter-branch transfers & sale returns isolation", () => {
  beforeEach(() => {
    mockDb.stores = [];
    mockDb.app_users = [
      {
        id: "u_super",
        name: "Super Admin",
        email: "superadmin@autoerp.uz",
        password: bcrypt.hashSync("super123", 10),
        role: "SuperAdmin",
        permissions: [],
        active: true,
        storeId: null,
      },
    ];
    mockDb.products = [];
    mockDb.customers = [];
    mockDb.sales = [];
    mockDb.stock_transfers = [];
    mockDb.sale_returns = [];
    mockDb.audit_logs = [];
    mockDb.saas_audit_logs = [];
    mockDb.store_constants = {};
    mockDb.store_settings = {};
  });

  it("handles branch transfers, store gating, and partial returns accurately", async () => {
    const app = createApp();

    const s1 = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Sergeli Avto",
        allowedModules: ["/dashboard", "/products", "/sales"],
        adminName: "Sardor",
        adminEmail: "sergeli_admin",
        adminPassword: "pass1",
      });
    const s2 = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Farhod Avto",
        adminName: "Dilshod",
        adminEmail: "farhod_admin",
        adminPassword: "pass2",
      });

    const token1 = (
      await request(app).post("/api/auth/login").send({ email: "sergeli_admin", password: "pass1" })
    ).body.token;
    const token2 = (
      await request(app).post("/api/auth/login").send({ email: "farhod_admin", password: "pass2" })
    ).body.token;

    await request(app).get("/api/transfers").set("Authorization", `Bearer ${token1}`).expect(403);
    await request(app).get("/api/returns").set("Authorization", `Bearer ${token1}`).expect(403);

    const prod = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token2}`)
      .send({ name: "Generator 90A", buyPrice: 500000, sellPrice: 650000, quantity: 20 })
      .expect(200);
    const prodId = prod.body.id;

    // Immediate confirmed transfer Asosiy ombor -> Filial 1 (8 units)
    const tr1 = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        fromBranch: "Asosiy ombor",
        toBranch: "Filial 1",
        status: "Tasdiqlangan",
        items: [{ productId: prodId, qty: 8 }],
      })
      .expect(200);
    expect(tr1.body.updatedProducts[0].branchStock).toEqual({
      "Asosiy ombor": 12,
      "Filial 1": 8,
    });

    // Over-transfer rejected
    await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        fromBranch: "Asosiy ombor",
        toBranch: "Filial 2",
        status: "Tasdiqlangan",
        items: [{ productId: prodId, qty: 15 }],
      })
      .expect(400);

    // Pending transfer then confirm, and cancel first transfer
    const tr2 = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        fromBranch: "Asosiy ombor",
        toBranch: "Filial 2",
        status: "Kutilmoqda",
        items: [{ productId: prodId, qty: 4 }],
      })
      .expect(200);
    await request(app)
      .post(`/api/transfers/${tr2.body.transfer.id}/confirm`)
      .set("Authorization", `Bearer ${token2}`)
      .expect(200);
    const cancelTr1 = await request(app)
      .post(`/api/transfers/${tr1.body.transfer.id}/cancel`)
      .set("Authorization", `Bearer ${token2}`)
      .expect(200);
    expect(cancelTr1.body.updatedProducts[0].branchStock).toEqual({
      "Asosiy ombor": 16,
      "Filial 2": 4,
    });

    // Store 1 enabled for /transfers sees 0 transfers
    await request(app)
      .put(`/api/stores/${s1.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ allowedModules: ["/dashboard", "/products", "/sales", "/transfers"] });
    const s1Transfers = await request(app)
      .get("/api/transfers")
      .set("Authorization", `Bearer ${token1}`)
      .expect(200);
    expect(s1Transfers.body.transfers).toHaveLength(0);

    // Credit sale + partial return to Filial 1
    const cust = await request(app)
      .post("/api/customers")
      .set("Authorization", `Bearer ${token2}`)
      .send({ name: "Alisher", phone: "901234567", address: "Toshkent", vehicle: "Cobalt" })
      .expect(200);
    const sale = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        customerId: cust.body.id,
        paymentType: "Qarz",
        total: 1950000,
        profit: 450000,
        paid: 450000,
        items: [
          {
            productId: prodId,
            productName: "Generator 90A",
            qty: 3,
            price: 650000,
            buyPrice: 500000,
          },
        ],
      })
      .expect(200);

    const ret1 = await request(app)
      .post("/api/returns")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        saleId: sale.body.id,
        branch: "Filial 1",
        paymentMethod: "Qarzdan chegirish",
        reason: "Mijoz fikridan qaytdi",
        items: [{ productId: prodId, qty: 1 }],
      })
      .expect(200);
    expect(ret1.body.updatedSale.total).toBe(1300000);
    expect(ret1.body.updatedCustomer.debt).toBe(850000);
    expect(ret1.body.updatedProducts[0].branchStock["Filial 1"]).toBe(1);

    await request(app)
      .post("/api/returns")
      .set("Authorization", `Bearer ${token2}`)
      .send({ saleId: sale.body.id, branch: "Filial 1", items: [{ productId: prodId, qty: 3 }] })
      .expect(400);
  });
});
