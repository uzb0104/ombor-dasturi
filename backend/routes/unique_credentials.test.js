import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

const { mockState } = vi.hoisted(() => ({
  mockState: {
    stores: [],
    app_users: [
      {
        id: "u_superadmin",
        name: "Super Admin",
        email: "super",
        password: "",
        role: "SuperAdmin",
        permissions: [],
        active: true,
      },
    ],
    used_credentials: [],
    store_constants: {},
    store_settings: {},
    saas_audit_logs: [],
    categories: [],
    branches: [],
    vehicle_brands: [],
    products: [],
    sales: [],
    expenses: [],
    incoming: [],
    debt_payments: [],
    sale_returns: [],
    stock_transfers: [],
    stock_checks: [],
    cash_shifts: [],
  },
}));

mockState.app_users[0].password = bcrypt.hashSync("SuperPass#2026", 10);

vi.mock("../lib/db.js", () => ({
  isSupabaseConfigured: false,
  supabaseClient: null,
  readLocalDb: () => structuredClone(mockState),
  writeLocalDb: (next) => {
    for (const [k, v] of Object.entries(next)) {
      mockState[k] = v;
    }
  },
  getCached: async () => null,
  setCached: async () => {},
  clearCached: async () => {},
}));

import productsRouter from "./products.js";
import storesRouter from "./stores.js";
import usersRouter from "./users.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const superToken = jwt.sign(
  { id: "u_superadmin", name: "Super Admin", role: "SuperAdmin", permissions: [] },
  secret,
);

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/products", productsRouter);
  app.use("/api/stores", storesRouter);
  app.use("/api/users", usersRouter);
  return app;
}

describe("global login & password uniqueness across all accounts", () => {
  it("blocks duplicate or retired logins and passwords regardless of who creates or updates an account", async () => {
    const app = createApp();

    // 1. SuperAdmin creates Store A with login "store_a" and password "Pass_Alpha_1"
    const s1 = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Avto A",
        plan: "Pro",
        adminName: "Ali",
        adminEmail: "store_a",
        adminPassword: "Pass_Alpha_1",
      });
    expect(s1.status).toBe(200);

    const adminA = mockState.app_users.find((u) => u.email === "store_a");
    expect(adminA).toBeTruthy();
    const adminAToken = jwt.sign(
      {
        id: adminA.id,
        name: adminA.name,
        email: adminA.email,
        role: "Admin",
        permissions: [],
        storeId: s1.body.id,
      },
      secret,
    );

    // 2. SuperAdmin cannot reuse Pass_Alpha_1 for another store
    const s2DupPass = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Avto B",
        plan: "Start",
        adminName: "Vali",
        adminEmail: "store_b",
        adminPassword: "Pass_Alpha_1",
      });
    expect(s2DupPass.status).toBe(409);

    // 3. Store A Admin cannot create an employee using Pass_Alpha_1
    const empDupPass = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        name: "Kassir A",
        email: "emp_a",
        password: "Pass_Alpha_1",
        role: "Sotuvchi",
        permissions: ["/sales"],
      });
    expect(empDupPass.status).toBe(409);

    // 4. Store A Admin creates employee with unique password Pass_Emp_1
    const empOk = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        name: "Kassir A",
        email: "emp_a",
        password: "Pass_Emp_1",
        role: "Sotuvchi",
        permissions: ["/sales"],
      });
    expect(empOk.status).toBe(200);

    // 5. SuperAdmin cannot create a SuperAdmin team member using Pass_Emp_1
    const saDup = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Helper SA",
        email: "helper_sa",
        password: "Pass_Emp_1",
        role: "SuperAdmin",
        permissions: ["saas:stores"],
      });
    expect(saDup.status).toBe(409);

    // 6. Store A Admin cannot change own password without valid oldPassword or to Pass_Emp_1
    const wrongOld = await request(app)
      .put(`/api/users/${adminA.id}`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ oldPassword: "wrong_password", password: "Pass_Alpha_2" });
    expect(wrongOld.status).toBe(400);

    const collideOwn = await request(app)
      .put(`/api/users/${adminA.id}`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ oldPassword: "Pass_Alpha_1", password: "Pass_Emp_1" });
    expect(collideOwn.status).toBe(409);

    // 7. Store A Admin CAN freely change own password to new unique Pass_Alpha_2
    const changeOk = await request(app)
      .put(`/api/users/${adminA.id}`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ oldPassword: "Pass_Alpha_1", password: "Pass_Alpha_2" });
    expect(changeOk.status).toBe(200);

    // 8. Retired password Pass_Alpha_1 STILL cannot be issued to another store/user
    const s3RetiredPass = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Avto C",
        plan: "Start",
        adminName: "Gani",
        adminEmail: "store_c",
        adminPassword: "Pass_Alpha_1",
      });
    expect(s3RetiredPass.status).toBe(409);

    // 9. SuperAdmin resetting employee password also cannot reuse Pass_Alpha_1 or Pass_Alpha_2
    const resetDup = await request(app)
      .put(`/api/stores/${s1.body.id}/users/${empOk.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ password: "Pass_Alpha_1" });
    expect(resetDup.status).toBe(409);
  }, 20000);

  it("isolates products and bulk import ID collisions across stores", async () => {
    const app = createApp();
    const adminA = mockState.app_users.find((u) => u.email === "store_a");
    expect(adminA).toBeTruthy();

    const sB = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Avto B2",
        plan: "Start",
        adminName: "Jasur",
        adminEmail: "store_b2",
        adminPassword: "Pass_Beta_22",
      });
    expect(sB.status).toBe(200);
    const adminB = mockState.app_users.find((u) => u.email === "store_b2");
    expect(adminB).toBeTruthy();

    const tokenA = jwt.sign(
      {
        id: adminA.id,
        name: adminA.name,
        role: "Admin",
        storeId: adminA.storeId,
        permissions: ["*"],
      },
      secret,
    );
    const tokenB = jwt.sign(
      {
        id: adminB.id,
        name: adminB.name,
        role: "Admin",
        storeId: adminB.storeId,
        permissions: ["*"],
      },
      secret,
    );

    const impA = await request(app)
      .post("/api/products/import")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-store-id", adminB.storeId) // non-SuperAdmin header spoofing must be ignored
      .send({
        items: [
          { id: "prd_shared_99", name: "Cobalt Moy A", sku: "SKU-A1", qty: 5, sellPrice: 120000 },
        ],
      });
    expect(impA.status).toBe(200);

    const impB = await request(app)
      .post("/api/products/import")
      .set("Authorization", `Bearer ${tokenB}`)
      .send({
        items: [
          { id: "prd_shared_99", name: "Nexia Shina B", sku: "SKU-B1", qty: 8, sellPrice: 450000 },
        ],
      });
    expect(impB.status).toBe(200);

    const listA = await request(app).get("/api/products").set("Authorization", `Bearer ${tokenA}`);
    const listB = await request(app).get("/api/products").set("Authorization", `Bearer ${tokenB}`);
    expect(listA.status).toBe(200);
    expect(listB.status).toBe(200);
    expect(listA.body.map((p) => p.name)).toEqual(["Cobalt Moy A"]);
    expect(listB.body.map((p) => p.name)).toEqual(["Nexia Shina B"]);
  });
});
