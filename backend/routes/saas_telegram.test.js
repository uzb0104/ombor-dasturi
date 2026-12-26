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
    sales: [],
    audit_logs: [],
    saas_audit_logs: [],
    telegram_logs: [],
    telegram_configs: {},
    telegram_support_threads: [],
    telegram_support_messages: [],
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
import salesRouter from "./sales.js";
import telegramRouter from "./telegram.js";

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
  app.use("/api/sales", salesRouter);
  app.use("/api/telegram", telegramRouter);
  return app;
}

describe("SaaS Telegram bot integration & isolation", () => {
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
    mockDb.sales = [];
    mockDb.audit_logs = [];
    mockDb.saas_audit_logs = [];
    mockDb.telegram_logs = [];
    mockDb.telegram_configs = {};
    mockDb.telegram_support_threads = [];
    mockDb.telegram_support_messages = [];
    mockDb.store_constants = {};
    mockDb.store_settings = {};
  });

  it("enforces module gating, shared deep-link binding, unlinked appeal lock & full reports", async () => {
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

    await request(app)
      .get("/api/telegram/config")
      .set("Authorization", `Bearer ${token1}`)
      .expect(403);

    const prod = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token2}`)
      .send({ name: "Generator", buyPrice: 500000, sellPrice: 650000, quantity: 10 })
      .expect(200);
    const sale = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        paymentType: "Naqd",
        total: 650000,
        profit: 150000,
        paid: 650000,
        items: [{ productId: prod.body.id, qty: 1, price: 650000, buyPrice: 500000 }],
      })
      .expect(200);

    const sentBodies = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (url, opts) => {
      if (String(url).endsWith("/getMe")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: { username: "AutoErpSharedBot", first_name: "AutoERP Bot" },
          }),
        };
      }
      if (String(url).endsWith("/sendMessage") && opts?.body) {
        sentBodies.push(JSON.parse(opts.body));
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    });

    try {
      // 1. Per-store bot config, daily report & suspicious sale-delete alert
      const saveTg = await request(app)
        .put("/api/telegram/config")
        .set("Authorization", `Bearer ${token2}`)
        .send({ botToken: "123456:ABCDEF123456789", chatId: "99887766", enabled: true })
        .expect(200);
      expect(saveTg.body.config.botToken).not.toContain("ABCDEF123456789");

      const daily = await request(app)
        .post("/api/telegram/send-daily")
        .set("Authorization", `Bearer ${token2}`)
        .send({})
        .expect(200);
      expect(daily.body.preview).toContain("Farhod Avto");

      await request(app)
        .delete(`/api/sales/${sale.body.id}`)
        .set("Authorization", `Bearer ${token2}`)
        .send({ reason: "Chek xato urilgan" })
        .expect(200);
      await new Promise((r) => setTimeout(r, 20));
      const tgCfg = await request(app)
        .get("/api/telegram/config")
        .set("Authorization", `Bearer ${token2}`)
        .expect(200);
      expect(tgCfg.body.logs.some((l) => l.type === "sale_delete")).toBe(true);

      // 2. Shared platform bot deep-link binding & strict chat isolation
      const platSave = await request(app)
        .put("/api/stores/telegram-platform")
        .set("Authorization", `Bearer ${superToken}`)
        .send({ botToken: "987654:SHARED_BOT_TOKEN_XYZ" })
        .expect(200);
      expect(platSave.body.botUsername).toBe("AutoErpSharedBot");

      await request(app)
        .put(`/api/stores/${s1.body.id}`)
        .set("Authorization", `Bearer ${superToken}`)
        .send({ allowedModules: ["/dashboard", "/products", "/sales", "/telegram"] });

      const link1 = await request(app)
        .post("/api/telegram/connect-link")
        .set("Authorization", `Bearer ${token1}`)
        .expect(200);
      await request(app)
        .post("/api/telegram/webhook")
        .send({ message: { chat: { id: 555001 }, text: `/start ${link1.body.connectCode}` } })
        .expect(200);

      sentBodies.length = 0;
      await request(app)
        .post("/api/telegram/webhook")
        .send({ message: { chat: { id: 555001 }, text: "/hisobot" } })
        .expect(200);
      expect(
        sentBodies.some((b) => String(b.chat_id) === "555001" && b.text.includes("Sergeli Avto")),
      ).toBe(true);
      expect(sentBodies.some((b) => b.text.includes("Farhod Avto"))).toBe(false);

      // 3. Unlinked /start shows AvtoStock info & restricts to Adminga murojaat until deep-link connect
      sentBodies.length = 0;
      await request(app)
        .post("/api/telegram/webhook")
        .send({ message: { chat: { id: 777002 }, text: "/start" } })
        .expect(200);
      expect(
        sentBodies.some(
          (b) =>
            String(b.chat_id) === "777002" &&
            b.text.includes("AvtoStock") &&
            b.text.includes("Tezkor Kassa") &&
            b.text.includes("murojaat") &&
            b.reply_markup?.keyboard?.[0]?.[0]?.text === "💬 Adminga murojaat",
        ),
      ).toBe(true);

      sentBodies.length = 0;
      await request(app)
        .post("/api/telegram/webhook")
        .send({ message: { chat: { id: 777002 }, text: "💰 Kassa va Foyda" } })
        .expect(200);
      expect(sentBodies.some((b) => b.text.includes("Bugungi kassa va foyda"))).toBe(false);

      const link2 = await request(app)
        .post("/api/telegram/connect-link")
        .set("Authorization", `Bearer ${token1}`)
        .expect(200);
      await request(app)
        .post("/api/telegram/webhook")
        .send({ message: { chat: { id: 777002 }, text: `/start ${link2.body.connectCode}` } })
        .expect(200);

      for (let i = 1; i <= 18; i++) {
        await request(app)
          .post("/api/products")
          .set("Authorization", `Bearer ${token1}`)
          .send({
            name: `Detal ${i}`,
            vehicle: "Cobalt",
            buyPrice: 10000,
            sellPrice: 15000,
            quantity: 1,
            minQty: 5,
          });
      }
      sentBodies.length = 0;
      await request(app)
        .post("/api/telegram/webhook")
        .send({ message: { chat: { id: 777002 }, text: "📦 Kam qolgan tovarlar" } })
        .expect(200);
      const lowText = sentBodies
        .filter((b) => String(b.chat_id) === "777002")
        .map((b) => b.text)
        .join("\n");
      expect(lowText).toContain("Detal 18");
      expect(lowText).toContain("🚗 Cobalt");
      expect(lowText).not.toContain("va yana");
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
