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
    saas_plans: [],
    saas_tickets: [],
    stock_transfers: [],
    sale_returns: [],
    telegram_logs: [],
    telegram_configs: {},
    store_constants: {},
    store_settings: {},
    saas_platform_settings: null,
    saas_demo_requests: [],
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

describe("SaaS multi-tenant isolation & SuperAdmin store lifecycle", () => {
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
    mockDb.audit_logs = [];
    mockDb.saas_payments = [];
    mockDb.saas_announcements = [];
    mockDb.saas_audit_logs = [];
    mockDb.saas_plans = [];
    mockDb.saas_tickets = [];
    mockDb.store_constants = {};
    mockDb.store_settings = {};
  });

  it("isolates tenants, enforces maxUsers & block/expiry/grace, records payments, and seeds businessType", async () => {
    const app = createApp();

    // 1. Create Store 1 (maxUsers: 2) and Store 2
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

    const login1 = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "pass1" });
    expect(login1.status).toBe(200);
    const token1 = login1.body.token;

    const login2 = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(login2.status).toBe(200);
    const token2 = login2.body.token;

    expect(
      (await request(app).get("/api/stores").set("Authorization", `Bearer ${token1}`)).status,
    ).toBe(403);

    // 2. Product isolation & maxUsers enforcement
    await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Kalotka S1", buyPrice: 10000, sellPrice: 15000, quantity: 5 })
      .expect(200);

    const list1 = await request(app).get("/api/products").set("Authorization", `Bearer ${token1}`);
    const list2 = await request(app).get("/api/products").set("Authorization", `Bearer ${token2}`);
    expect(list1.body).toHaveLength(1);
    expect(list2.body).toHaveLength(0);

    await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Sotuvchi 1", email: "s1_seller1", password: "pass", role: "Sotuvchi" })
      .expect(200);
    await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Sotuvchi 2", email: "s1_seller2", password: "pass", role: "Sotuvchi" })
      .expect(403);

    // 3. Blocking & expiry enforcement
    await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: false })
      .expect(200);
    await request(app).get("/api/products").set("Authorization", `Bearer ${token2}`).expect(403);
    await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" })
      .expect(403);

    await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: true, expiresAt: "2020-01-01" });
    await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" })
      .expect(403);

    // 4. Store details & user password reset/deactivation
    const detailsRes = await request(app)
      .get(`/api/stores/${store1Id}/details`)
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);
    expect(detailsRes.body.productsCount).toBe(1);
    expect(detailsRes.body.users).toHaveLength(2);
    expect(detailsRes.body.users[0].password).toBeUndefined();

    await request(app)
      .get(`/api/stores/${store1Id}/details`)
      .set("Authorization", `Bearer ${token1}`)
      .expect(403);

    const adminUser = detailsRes.body.users.find((u) => u.email === "sergeli_admin");
    await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ password: "newpass99" })
      .expect(200);
    await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" })
      .expect(200);

    const deact = await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: false })
      .expect(200);
    expect(deact.body.active).toBe(false);
    await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" })
      .expect(400);
    await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${token1}`)
      .send({ active: true })
      .expect(403);

    // 5. SaaS payment auto-extends & re-activates expired Store 2
    const payRes = await request(app)
      .post(`/api/stores/${store2Id}/payments`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        amount: 350000,
        months: 1,
        plan: "Pro",
        paymentMethod: "Karta",
        note: "1 oylik obuna",
        extendSubscription: true,
      })
      .expect(200);
    expect(payRes.body.store.active).toBe(true);
    expect(payRes.body.store.expiresAt > "2020-01-01").toBe(true);
    await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" })
      .expect(200);

    const listPay = await request(app)
      .get("/api/stores/payments")
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);
    expect(listPay.body.summary.totalAmount).toBe(350000);
    await request(app)
      .get("/api/stores/payments")
      .set("Authorization", `Bearer ${token1}`)
      .expect(403);
    await request(app)
      .delete(`/api/stores/payments/${payRes.body.payment.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);

    // 6. Store branches tree details & grace period access
    await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: true });
    const listStores = await request(app)
      .get("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);
    const listed1 = listStores.body.find((x) => x.id === store1Id);
    expect(listed1.branches).toContain("Asosiy ombor");
    expect(listed1.branchDetails.some((b) => b.name === "Asosiy ombor")).toBe(true);

    await request(app)
      .put(`/api/stores/${store1Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ expiresAt: "2020-01-01" });
    await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" })
      .expect(403);

    const graceRes = await request(app)
      .post(`/api/stores/${store1Id}/grace`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ days: 5, graceNote: "25-sanagacha va'da berdi" })
      .expect(200);
    expect(graceRes.body.graceUntil).toBeTruthy();

    const graceLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" })
      .expect(200);
    expect(graceLogin.body.user.storeGraceUntil).toBeTruthy();
    await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${graceLogin.body.token}`)
      .expect(200);

    const pendingPay = await request(app)
      .post(`/api/stores/${store1Id}/payments`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        amount: 350000,
        months: 1,
        plan: "Pro",
        billingMonth: "2026-12",
        status: "Kutilmoqda",
      })
      .expect(200);
    const markPaid = await request(app)
      .put(`/api/stores/payments/${pendingPay.body.payment.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ status: "To'langan", extendSubscription: true })
      .expect(200);
    expect(markPaid.body.store.graceUntil).toBeNull();

    // 7. Construction businessType store creation seeds construction categories
    const constrRes = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Qurilish Baza Pro",
        ownerName: "Jamshid",
        plan: "Pro",
        maxUsers: 15,
        businessType: "construction",
        adminName: "Jamshid Admin",
        adminEmail: "qurilish_admin",
        adminPassword: "pass_qurilish_1",
      })
      .expect(200);
    expect(mockDb.store_settings[constrRes.body.id]?.businessType).toBe("construction");
    expect(mockDb.store_constants[constrRes.body.id]?.categories).toContain("Santexnika");
  });
});
