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
    suppliers: [],
    employees: [],
    sales: [],
    expenses: [],
    incoming: [],
    debt_payments: [],
    audit_logs: [],
    price_history: [],
    used_batteries: [],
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
import usersRouter from "./users.js";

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
  app.use("/api/users", usersRouter);
  return app;
}

describe("SaaS multi-tenant isolation & SuperAdmin management", () => {
  beforeEach(() => {
    mockDb.stores = [
      {
        id: "store_default",
        name: "Asosiy do'kon",
        ownerName: "Admin",
        active: true,
        maxUsers: 10,
        expiresAt: null,
        plan: "Pro",
      },
    ];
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
    mockDb.sales = [];
    mockDb.store_constants = {};
    mockDb.store_settings = {};
  });

  it("creates independent stores, isolates products, and enforces maxUsers & block/expiry", async () => {
    const app = createApp();

    // 1. Create Store 1 (maxUsers: 2 => 1 admin + max 1 seller)
    const s1Res = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Sergeli Avto",
        maxUsers: 2,
        expiresAt: "2099-12-31",
        adminName: "Sardor",
        adminEmail: "sergeli_admin",
        adminPassword: "pass1",
      });
    expect(s1Res.status).toBe(200);
    const store1Id = s1Res.body.id;

    // 2. Create Store 2
    const s2Res = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Farhod Avto",
        maxUsers: 5,
        adminName: "Dilshod",
        adminEmail: "farhod_admin",
        adminPassword: "pass2",
      });
    expect(s2Res.status).toBe(200);
    const store2Id = s2Res.body.id;

    // 3. Login as Store 1 Admin and Store 2 Admin
    const login1 = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "pass1" });
    expect(login1.status).toBe(200);
    expect(login1.body.user.storeId).toBe(store1Id);
    const token1 = login1.body.token;

    const login2 = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(login2.status).toBe(200);
    expect(login2.body.user.storeId).toBe(store2Id);
    const token2 = login2.body.token;

    // 4. Store 1 Admin cannot access /api/stores
    const forbiddenStores = await request(app)
      .get("/api/stores")
      .set("Authorization", `Bearer ${token1}`);
    expect(forbiddenStores.status).toBe(403);

    // 5. Store 1 creates a product; Store 2 must NOT see it
    const addProd = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Kalotka S1", buyPrice: 10000, sellPrice: 15000, quantity: 5 });
    expect(addProd.status).toBe(200);

    const list1 = await request(app).get("/api/products").set("Authorization", `Bearer ${token1}`);
    const list2 = await request(app).get("/api/products").set("Authorization", `Bearer ${token2}`);
    expect(list1.body).toHaveLength(1);
    expect(list2.body).toHaveLength(0);

    // 6. Store 1 enforces maxUsers = 2 (1 admin already exists, can add 1 seller, 2nd seller blocked)
    const u1 = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Sotuvchi 1", email: "s1_seller1", password: "pass", role: "Sotuvchi" });
    expect(u1.status).toBe(200);

    const u2 = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Sotuvchi 2", email: "s1_seller2", password: "pass", role: "Sotuvchi" });
    expect(u2.status).toBe(403);

    // 7. SuperAdmin blocks Store 2 -> Store 2 login & API immediately return 403
    const blockRes = await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: false });
    expect(blockRes.status).toBe(200);

    const blockedApi = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${token2}`);
    expect(blockedApi.status).toBe(403);

    const blockedLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(blockedLogin.status).toBe(403);

    // 8. Unblock Store 2 but set past expiry date -> login returns 403
    await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: true, expiresAt: "2020-01-01" });

    const expiredLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(expiredLogin.status).toBe(403);
  });
});
