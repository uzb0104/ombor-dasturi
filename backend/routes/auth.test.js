import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockState } = vi.hoisted(() => ({
  mockState: {
    stores: [],
    app_users: [],
    products: [{ id: "p1" }, { id: "p2" }],
    customers: [{ id: "c1" }],
    suppliers: [],
    employees: [],
    sales: [],
    expenses: [],
    incoming: [],
    debt_payments: [],
    sale_returns: [],
    stock_transfers: [],
    stock_checks: [],
    cash_shifts: [],
    store_constants: {},
    vehicle_brands: ["Chevrolet", "Toyota"],
  },
}));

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

import authRouter from "./auth.js";
import usersRouter from "./users.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const adminToken = jwt.sign({ id: "u_admin", role: "Admin", permissions: [] }, secret);

describe("auth & user login normalization", () => {
  beforeEach(() => {
    mockState.stores = [];
    mockState.products = [{ id: "p1" }, { id: "p2" }];
    mockState.customers = [{ id: "c1" }];
    mockState.suppliers = [];
    mockState.employees = [];
    mockState.sales = [];
    mockState.expenses = [];
    mockState.store_constants = {};
    mockState.vehicle_brands = ["Chevrolet", "Toyota"];
    mockState.app_users = [
      {
        id: "u1",
        name: "Ali",
        email: "ali_seller",
        password: bcrypt.hashSync("pass1234", 10),
        role: "Sotuvchi",
        permissions: ["/sales"],
        active: true,
      },
    ];
  });

  it("logs in case-insensitively and trims whitespace from login", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRouter);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "  ALI_SELLER ", password: "pass1234" });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("ali_seller");
  });

  it("normalizes login on user creation and rejects duplicates with 409", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/users", usersRouter);

    const createRes = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Vali",
        email: " Vali_Kassa ",
        password: "secret12",
        role: "Sotuvchi",
        permissions: ["/sales"],
      });

    expect(createRes.status).toBe(200);
    expect(createRes.body.email).toBe("vali_kassa");

    const dupRes = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Vali 2",
        email: "VALI_KASSA",
        password: "secret12",
        role: "Sotuvchi",
        permissions: ["/sales"],
      });

    expect(dupRes.status).toBe(409);
  });

  it("returns public stats from local DB", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRouter);

    const res = await request(app).get("/api/auth/public-stats");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      products: 2,
      customers: 1,
      vehicleBrands: 2,
    });
  });

  it("seeds Demo Avto Zapchast via demo-login and protects demo admin credentials", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRouter);
    app.use("/api/users", usersRouter);

    const demoRes = await request(app).post("/api/auth/demo-login");
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.token).toBeTruthy();
    expect(demoRes.body.user.email).toBe("demo123");
    expect(demoRes.body.user.storeId).toBe("store_demo_zapzap");

    const manualDemoLoginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo123", password: "demo123" });
    expect(manualDemoLoginRes.status).toBe(200);
    expect(manualDemoLoginRes.body.user.email).toBe("demo123");
    expect(manualDemoLoginRes.body.user.storeId).toBe("store_demo_zapzap");
    expect(
      mockState.products.filter((p) => p.storeId === "store_demo_zapzap").length,
    ).toBeGreaterThanOrEqual(8);
    expect(
      mockState.incoming.filter((i) => i.storeId === "store_demo_zapzap").length,
    ).toBeGreaterThanOrEqual(3);
    expect(mockState.store_settings?.store_demo_zapzap?.receiptTemplate?.headerTitle).toBe(
      "Demo Avto Zapchast",
    );
    expect(mockState.store_settings?.store_demo_zapzap?.receiptTemplate?.showQrCode).toBe(true);

    const passChangeAttempt = await request(app)
      .put("/api/users/u_demo_admin")
      .set("Authorization", `Bearer ${demoRes.body.token}`)
      .send({ password: "hacked_password" });
    expect(passChangeAttempt.status).toBe(403);
  });
});
