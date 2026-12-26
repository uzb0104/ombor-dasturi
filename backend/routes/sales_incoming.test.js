import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, clearedKeys } = vi.hoisted(() => ({
  mockDb: {
    products: [{ id: "p1", name: "Kalotka", buyPrice: 50000, sellPrice: 80000, quantity: 10 }],
    customers: [{ id: "c1", name: "Ali", debt: 0, totalPurchases: 0 }],
    suppliers: [{ id: "sup1", name: "AvtoZapchast Optom", phone: "+998901234567", debt: 0 }],
    sales: [],
    incoming: [],
    debt_payments: [],
    price_history: [],
    audit_logs: [],
    store_settings: {},
    telegram_configs: {},
    telegram_logs: [],
  },
  clearedKeys: [],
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
  clearCached: async (key) => {
    clearedKeys.push(key);
  },
}));

import salesRouter from "./sales.js";
import incomingRouter from "./incoming.js";
import debtsRouter from "./debts.js";
import suppliersRouter from "./suppliers.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const adminToken = jwt.sign(
  { id: "u_admin", name: "Admin", role: "Admin", permissions: [] },
  secret,
);

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/sales", salesRouter);
  app.use("/api/incoming", incomingRouter);
  app.use("/api/debts", debtsRouter);
  app.use("/api/suppliers", suppliersRouter);
  return app;
}

describe("sales & incoming lifecycle in local DB mode", () => {
  beforeEach(() => {
    mockDb.products = [
      { id: "p1", name: "Kalotka", buyPrice: 50000, sellPrice: 80000, quantity: 10 },
    ];
    mockDb.customers = [{ id: "c1", name: "Ali", debt: 0, totalPurchases: 0 }];
    mockDb.suppliers = [
      { id: "sup1", name: "AvtoZapchast Optom", phone: "+998901234567", debt: 0 },
    ];
    mockDb.sales = [];
    mockDb.incoming = [];
    mockDb.debt_payments = [];
    mockDb.price_history = [];
    clearedKeys.length = 0;
  });

  it("handles partial credit sale creation, edit, and deletion accurately", async () => {
    const app = createApp();

    // 1. Create partial credit sale (total 160000, paid 60000 => debt +100000, qty 10 -> 8)
    const createRes = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        id: "s_1",
        customerId: "c1",
        paymentType: "Qarz",
        total: 160000,
        paid: 60000,
        profit: 60000,
        items: [{ productId: "p1", productName: "Kalotka", qty: 2, price: 80000, buyPrice: 50000 }],
      });

    expect(createRes.status).toBe(200);
    expect(createRes.body.items[0].productName).toBe("Kalotka");
    expect(mockDb.products[0].quantity).toBe(8);
    expect(mockDb.customers[0].debt).toBe(100000);
    expect(mockDb.customers[0].totalPurchases).toBe(160000);
    expect(clearedKeys).toContain("cache:store_default:sales");
    expect(clearedKeys).toContain("cache:store_default:products");
    expect(clearedKeys).toContain("cache:store_default:customers");

    // 2. Edit sale (paid increased to 100000 => debt 60000, qty 3 => stock 7)
    const updateRes = await request(app)
      .put("/api/sales/s_1")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        total: 240000,
        paid: 100000,
        items: [{ productId: "p1", productName: "Kalotka", qty: 3, price: 80000, buyPrice: 50000 }],
      });

    expect(updateRes.status).toBe(200);
    expect(mockDb.products[0].quantity).toBe(7);
    expect(mockDb.customers[0].debt).toBe(140000);

    // 3. Delete without reason is rejected (400), delete with reason reverts stock and logs audit
    const noReasonRes = await request(app)
      .delete("/api/sales/s_1")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(noReasonRes.status).toBe(400);

    const deleteRes = await request(app)
      .delete("/api/sales/s_1")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Mijoz tovarni almashtirdi" });

    expect(deleteRes.status).toBe(200);
    expect(mockDb.products[0].quantity).toBe(10);
    expect(mockDb.customers[0].debt).toBe(0);
    expect(mockDb.customers[0].totalPurchases).toBe(0);
    expect(mockDb.audit_logs.some((a) => a.summary.includes("Mijoz tovarni almashtirdi"))).toBe(
      true,
    );
  });

  it("supports server-side pagination, filtering, and summary totals on GET /api/sales", async () => {
    const app = createApp();
    mockDb.sales = [
      {
        id: "s_naqd_1",
        date: new Date().toISOString(),
        paymentType: "Naqd",
        total: 100000,
        profit: 30000,
        paid: 100000,
        items: [
          { productId: "p1", productName: "Kalotka", qty: 1, price: 100000, buyPrice: 70000 },
        ],
      },
      {
        id: "s_karta_1",
        date: new Date().toISOString(),
        paymentType: "Karta",
        total: 250000,
        profit: 80000,
        paid: 250000,
        items: [{ productId: "p1", productName: "Filtr", qty: 2, price: 125000, buyPrice: 85000 }],
      },
      {
        id: "s_naqd_2",
        date: new Date().toISOString(),
        paymentType: "Naqd",
        total: 150000,
        profit: 45000,
        paid: 150000,
        items: [
          { productId: "p1", productName: "Kalotka", qty: 1, price: 150000, buyPrice: 105000 },
        ],
      },
    ];

    const page1Res = await request(app)
      .get("/api/sales?page=1&limit=1&paymentType=Naqd&search=Kalotka")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(page1Res.status).toBe(200);
    expect(page1Res.body.page).toBe(1);
    expect(page1Res.body.limit).toBe(1);
    expect(page1Res.body.total).toBe(2);
    expect(page1Res.body.pages).toBe(2);
    expect(page1Res.body.items).toHaveLength(1);
    expect(page1Res.body.summary).toEqual({ totalAmount: 250000, totalProfit: 75000 });

    const page2Res = await request(app)
      .get("/api/sales?page=2&limit=1&paymentType=Naqd&search=Kalotka")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(page2Res.status).toBe(200);
    expect(page2Res.body.items).toHaveLength(1);
    expect(page2Res.body.items[0].id).toBe("s_naqd_2");
  });

  it("applies pending incoming batch, updates stock/price, records price history, and clears caches", async () => {
    const app = createApp();

    const incRes = await request(app)
      .post("/api/incoming")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        id: "inc_1",
        productId: "p1",
        qty: 5,
        buyPrice: 55000,
        status: "pending",
      });

    expect(incRes.status).toBe(200);
    expect(mockDb.products[0].quantity).toBe(10);

    clearedKeys.length = 0;
    const applyRes = await request(app)
      .post("/api/incoming/apply-batch")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ids: ["inc_1"] });

    expect(applyRes.status).toBe(200);
    expect(applyRes.body.count).toBe(1);
    expect(mockDb.products[0].quantity).toBe(15);
    expect(mockDb.products[0].buyPrice).toBe(55000);
    expect(mockDb.incoming[0].status).toBe("applied");
    expect(mockDb.price_history.length).toBe(1);
    expect(mockDb.price_history[0].new_value).toBe(55000);
    expect(clearedKeys).toContain("cache:store_default:incoming");
    expect(clearedKeys).toContain("cache:store_default:products");
  });

  it("creates supplier debt, adds credit batches, and repays debt via /api/debts", async () => {
    const app = createApp();

    // 1. Add more credit debt to existing supplier (+300,000)
    const addDebtRes = await request(app)
      .post("/api/suppliers/sup1/add-debt")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        amount: 300000,
        product: "Cobalt tormoz kolodka",
        quantity: 6,
      });

    expect(addDebtRes.status).toBe(200);
    expect(mockDb.suppliers[0].debt).toBe(300000);
    expect(mockDb.suppliers[0].deliveredProduct).toBe("Cobalt tormoz kolodka");
    expect(mockDb.suppliers[0].deliveredQuantity).toBe(6);
    expect(clearedKeys).toContain("cache:store_default:suppliers");

    // 2. Create a new supplier with initial debt 500,000
    const createSupRes = await request(app)
      .post("/api/suppliers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        id: "sup_new",
        name: "GM Optom",
        phone: "+998909998877",
        address: "Toshkent",
        debt: 500000,
        deliveredProduct: "Moy filtr partiyasi",
        deliveredQuantity: 20,
      });

    expect(createSupRes.status).toBe(200);
    expect(mockDb.suppliers.find((s) => s.id === "sup_new")?.debt).toBe(500000);

    // 3. Pay supplier sup1 150,000 via POST /api/debts => remaining debt 150,000
    const payRes = await request(app)
      .post("/api/debts")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        type: "supplier",
        targetId: "sup1",
        targetName: "AvtoZapchast Optom",
        amount: 150000,
        paymentMethod: "Naqd",
        note: "Birinchi bo'lib to'lov",
      });

    expect(payRes.status).toBe(200);
    expect(mockDb.suppliers.find((s) => s.id === "sup1")?.debt).toBe(150000);
    expect(mockDb.debt_payments).toHaveLength(1);
  });

  it("handles Aralash (Naqd+Karta) sales and Customer Orders (Zakaz) lifecycle", async () => {
    const app = createApp();

    // 1. Mixed sale (Naqd 100,000 + Karta 60,000 = 160,000)
    const mixRes = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: "c1",
        paymentType: "Aralash",
        total: 160000,
        profit: 60000,
        paid: 160000,
        cashPaid: 100000,
        cardPaid: 60000,
        items: [{ productId: "p1", productName: "Kalotka", qty: 2, price: 80000, buyPrice: 50000 }],
      });

    expect(mixRes.status).toBe(200);
    expect(mixRes.body.id).toMatch(/^sale_mix_/);
    expect(mixRes.body.paymentType).toBe("Aralash");
    expect(mixRes.body.cashPaid).toBe(100000);
    expect(mixRes.body.cardPaid).toBe(60000);
    expect(mockDb.customers[0].debt).toBe(0);

    // 2. Customer Orders (/api/sales/orders)
    const ordRes = await request(app)
      .post("/api/sales/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: "c1",
        customerName: "Ali",
        customerPhone: "+998901112233",
        dueDate: "2026-12-26",
        total: 160000,
        prepaid: 50000,
        note: "Ertaga olib ketadi",
        items: [
          {
            productId: "p1",
            productName: "Kalotka",
            unit: "dona",
            qty: 2,
            price: 80000,
            buyPrice: 50000,
          },
        ],
      });

    expect(ordRes.status).toBe(200);
    expect(ordRes.body.status).toBe("Band qilingan");

    const listOrdRes = await request(app)
      .get("/api/sales/orders")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listOrdRes.status).toBe(200);
    expect(listOrdRes.body).toHaveLength(1);

    const updOrdRes = await request(app)
      .put(`/api/sales/orders/${ordRes.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "Yakunlangan" });
    expect(updOrdRes.status).toBe(200);
    expect(updOrdRes.body.status).toBe("Yakunlangan");
  });
});
