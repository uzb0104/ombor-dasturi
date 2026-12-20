import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, clearedKeys } = vi.hoisted(() => ({
  mockDb: {
    products: [{ id: "p1", name: "Kalotka", buyPrice: 50000, sellPrice: 80000, quantity: 10 }],
    customers: [{ id: "c1", name: "Ali", debt: 0, totalPurchases: 0 }],
    sales: [],
    incoming: [],
    price_history: [],
    audit_logs: [],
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
  return app;
}

describe("sales & incoming lifecycle in local DB mode", () => {
  beforeEach(() => {
    mockDb.products = [
      { id: "p1", name: "Kalotka", buyPrice: 50000, sellPrice: 80000, quantity: 10 },
    ];
    mockDb.customers = [{ id: "c1", name: "Ali", debt: 0, totalPurchases: 0 }];
    mockDb.sales = [];
    mockDb.incoming = [];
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
});
