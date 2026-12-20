import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, clearedKeys, branchAlerts } = vi.hoisted(() => ({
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
  clearedKeys: [],
  branchAlerts: [],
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
  getRawTelegramConfig: async () => ({ config: { enabled: false } }),
  notifyStoreAlert: async (_sid, kind, text, opts) => {
    branchAlerts.push({ kind, text, opts });
    return { ok: true };
  },
}));

import branchesRouter from "./branches.js";
import usersRouter from "./users.js";
import productsRouter from "./products.js";
import customersRouter from "./customers.js";
import salesRouter from "./sales.js";
import expensesRouter from "./expenses.js";
import shiftsRouter from "./shifts.js";
import transfersRouter from "./transfers.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";

const headAdminToken = jwt.sign(
  {
    id: "u_head",
    name: "Bosh Admin",
    role: "Admin",
    storeId: "store_1",
    branch: null,
    permissions: [],
  },
  secret,
);

const sergeliAdminToken = jwt.sign(
  {
    id: "u_sergeli_admin",
    name: "Sergeli Admin",
    role: "Admin",
    storeId: "store_1",
    branch: "Sergeli",
    permissions: [],
  },
  secret,
);

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/branches", branchesRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/customers", customersRouter);
  app.use("/api/sales", salesRouter);
  app.use("/api/expenses", expensesRouter);
  app.use("/api/shifts", shiftsRouter);
  app.use("/api/transfers", transfersRouter);
  return app;
}

describe("multi-branch store isolation, shared catalog, and SuperAdmin maxBranches", () => {
  beforeEach(() => {
    mockDb.stores = [
      {
        id: "store_1",
        name: "Avto Tarmoq",
        active: true,
        maxUsers: 10,
        maxBranches: 2,
        plan: "Pro",
      },
    ];
    mockDb.app_users = [
      {
        id: "u_head",
        name: "Bosh Admin",
        email: "head",
        role: "Admin",
        storeId: "store_1",
        branch: null,
        active: true,
      },
      {
        id: "u_sergeli_admin",
        name: "Sergeli Admin",
        email: "sergeli",
        role: "Admin",
        storeId: "store_1",
        branch: "Sergeli",
        active: true,
      },
      {
        id: "u_sergeli_seller",
        name: "Sergeli Sotuvchi",
        email: "sergeli_s",
        role: "Sotuvchi",
        storeId: "store_1",
        branch: "Sergeli",
        active: true,
      },
    ];
    mockDb.products = [
      {
        id: "p1",
        storeId: "store_1",
        name: "Moy filtr",
        buyPrice: 20000,
        sellPrice: 35000,
        quantity: 10,
        branchStock: { "Asosiy ombor": 10 },
      },
    ];
    mockDb.customers = [
      {
        id: "c_hq",
        storeId: "store_1",
        name: "Asosiy Mijoz",
        phone: "111",
        address: "",
        vehicle: "",
        totalPurchases: 0,
        debt: 0,
        branch: "Asosiy ombor",
      },
    ];
    mockDb.sales = [];
    mockDb.expenses = [];
    mockDb.cash_shifts = [];
    mockDb.stock_transfers = [];
    mockDb.store_constants = {
      store_1: {
        branches: ["Asosiy ombor"],
      },
    };
    clearedKeys.length = 0;
    branchAlerts.length = 0;
  });

  it("enforces maxBranches, locks branch admin away from catalog edits, and isolates branch accounting", async () => {
    const app = createApp();

    // 1. Filial admini filial yarata olmaydi; Bosh admin maxBranches=2 gacha custom nomli filial yaratadi
    const brFail = await request(app)
      .post("/api/branches")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ name: "Chilonzor" });
    expect(brFail.status).toBe(403);

    const brOk = await request(app)
      .post("/api/branches")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .send({ name: "Sergeli" });
    expect(brOk.status).toBe(200);

    const brLimit = await request(app)
      .post("/api/branches")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .send({ name: "Chilonzor" });
    expect(brLimit.status).toBe(403);

    // 2. Filial admini mahsulot narxini/katalogini o'zgartira olmaydi
    const prodDeny = await request(app)
      .put("/api/products/p1")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ sellPrice: 99000 });
    expect(prodDeny.status).toBe(403);

    // 3. Bosh admin Asosiy ombordan Sergeli ga 4 ta tovar o'tkazadi
    const trRes = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .send({
        fromBranch: "Asosiy ombor",
        toBranch: "Sergeli",
        items: [{ productId: "p1", qty: 4 }],
      });
    expect(trRes.status).toBe(200);

    // 4. Har ikkala filial bir vaqtda alohida kassa smenasi ocha oladi
    const hqShift = await request(app)
      .post("/api/shifts/open")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .send({ branch: "Asosiy ombor", openingCash: 100000 });
    expect(hqShift.status).toBe(200);

    const sergeliShift = await request(app)
      .post("/api/shifts/open")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ branch: "Chilonzor", openingCash: 50000 }); // chalg'itishga urinsa ham backend Sergeli ga majburlaydi
    expect(sergeliShift.status).toBe(200);
    expect(sergeliShift.body.branch).toBe("Sergeli");

    await new Promise((r) => setTimeout(r, 15));

    // 5. Sergeli admini mijoz, sotuv va xarajat kiritadi -> faqat Sergeli qoldig'idan ayiriladi
    const cRes = await request(app)
      .post("/api/customers")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ name: "Sergeli Mijoz", phone: "222" });
    expect(cRes.status).toBe(200);
    expect(cRes.body.branch).toBe("Sergeli");

    const saleRes = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({
        customerId: cRes.body.id,
        paymentType: "Naqd",
        total: 70000,
        paid: 70000,
        profit: 30000,
        items: [{ productId: "p1", qty: 2, price: 35000, buyPrice: 20000 }],
      });
    expect(saleRes.status).toBe(200);
    expect(saleRes.body.branch).toBe("Sergeli");
    expect(mockDb.products[0].quantity).toBe(8);
    expect(mockDb.products[0].branchStock["Asosiy ombor"]).toBe(6);
    expect(mockDb.products[0].branchStock["Sergeli"]).toBe(2);

    const expRes = await request(app)
      .post("/api/expenses")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ category: "Transport", amount: 15000 });
    expect(expRes.status).toBe(200);
    expect(expRes.body.branch).toBe("Sergeli");

    await new Promise((r) => setTimeout(r, 10));

    // 6. Izolyatsiya tekshiruvi: Sergeli faqat o'z mijoz/sotuv/xarajat/xodim/smenasini ko'radi
    const sergeliCusts = await request(app)
      .get("/api/customers")
      .set("Authorization", `Bearer ${sergeliAdminToken}`);
    expect(sergeliCusts.body.map((c) => c.id)).toEqual([cRes.body.id]);

    const sergeliDenyEdit = await request(app)
      .put("/api/customers/c_hq")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ name: "Hack" });
    expect(sergeliDenyEdit.status).toBe(403);

    const sergeliUsers = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${sergeliAdminToken}`);
    expect(sergeliUsers.body.every((u) => u.branch === "Sergeli")).toBe(true);

    // 7. Sergeli smenasi faqat Sergeli pulini hisoblaydi (50000 + 70000 - 15000 = 105000)
    const sergeliShiftList = await request(app)
      .get("/api/shifts")
      .set("Authorization", `Bearer ${sergeliAdminToken}`);
    expect(sergeliShiftList.body.livePreview.expectedCash).toBe(105000);

    // Asosiy ombor smenasi esa Sergeli savdosini qo'shmaydi (100000)
    const hqShiftList = await request(app)
      .get("/api/shifts")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .set("X-Branch", "Asosiy ombor");
    expect(hqShiftList.body.livePreview.expectedCash).toBe(100000);

    // 8. Bosh do'kon admini hammasini ("all") va filial kesimida ("Sergeli") ko'ra oladi
    const allCusts = await request(app)
      .get("/api/customers")
      .set("Authorization", `Bearer ${headAdminToken}`);
    expect(allCusts.body.length).toBe(2);

    const onlySergeliCusts = await request(app)
      .get("/api/customers")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .set("X-Branch", "Sergeli");
    expect(onlySergeliCusts.body.length).toBe(1);

    // 9. Filial (shogirt) o'z parolini/loginini o'zgartira olmaydi (403); Bosh do'kon Admini o'zgartira oladi
    const branchSelfPass = await request(app)
      .put("/api/users/u_sergeli_admin")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ password: "hacked99" });
    expect(branchSelfPass.status).toBe(403);

    const branchSelfEmail = await request(app)
      .put("/api/users/u_sergeli_admin")
      .set("Authorization", `Bearer ${sergeliAdminToken}`)
      .send({ email: "new_login" });
    expect(branchSelfEmail.status).toBe(403);

    const headUpdatesBranchPass = await request(app)
      .put("/api/users/u_sergeli_admin")
      .set("Authorization", `Bearer ${headAdminToken}`)
      .send({ password: "approved99" });
    expect(headUpdatesBranchPass.status).toBe(200);

    // 10. Filial amallari Bosh do'kon Telegram botiga forceBranchActivity: true bilan boradi
    expect(
      branchAlerts.some(
        (a) => a.opts?.forceBranchActivity === true && a.text.includes("Filial (Sergeli)"),
      ),
    ).toBe(true);
  });
});
