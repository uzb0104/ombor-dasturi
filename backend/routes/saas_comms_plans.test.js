import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    stores: [],
    app_users: [],
    audit_logs: [],
    saas_plans: [],
    saas_tickets: [],
    saas_announcements: [],
    saas_audit_logs: [],
    saas_platform_settings: null,
    saas_demo_requests: [],
    telegram_logs: [],
    telegram_configs: {},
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
import usersRouter from "./users.js";
import auditRouter from "./audit.js";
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
  app.use("/api/users", usersRouter);
  app.use("/api/audit", auditRouter);
  app.use("/api/telegram", telegramRouter);
  return app;
}

describe("SaaS comms, plans, tickets, public landing & team permissions", () => {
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
    mockDb.audit_logs = [];
    mockDb.saas_plans = [];
    mockDb.saas_tickets = [];
    mockDb.saas_announcements = [];
    mockDb.saas_audit_logs = [];
    mockDb.saas_platform_settings = null;
    mockDb.saas_demo_requests = [];
    mockDb.telegram_logs = [];
    mockDb.telegram_configs = {};
    mockDb.store_constants = {};
    mockDb.store_settings = {};
  });

  it("handles announcements, isolated audit logs, dynamic plans, tickets, demo requests & expiry reminders", async () => {
    const app = createApp();

    const s1 = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Sergeli Avto",
        maxUsers: 5,
        adminName: "Sardor",
        adminEmail: "sergeli_admin",
        adminPassword: "pass1",
      });
    const s2 = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Farhod Avto",
        maxUsers: 5,
        adminName: "Dilshod",
        adminEmail: "farhod_admin",
        adminPassword: "pass2",
      });
    const store1Id = s1.body.id;
    const store2Id = s2.body.id;

    const token1 = (
      await request(app).post("/api/auth/login").send({ email: "sergeli_admin", password: "pass1" })
    ).body.token;
    const token2 = (
      await request(app).post("/api/auth/login").send({ email: "farhod_admin", password: "pass2" })
    ).body.token;

    // 1. Broadcast announcements (global vs store-targeted)
    const globalAnn = await request(app)
      .post("/api/stores/announcements")
      .set("Authorization", `Bearer ${superToken}`)
      .send({ title: "Texnik ishlar", message: "02:00 da", severity: "info", targetStoreId: null })
      .expect(200);
    const s1Ann = await request(app)
      .post("/api/stores/announcements")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        title: "Sergeli xabari",
        message: "Faqat Sergeli",
        severity: "warning",
        targetStoreId: store1Id,
      })
      .expect(200);

    expect(
      (await request(app).get("/api/auth/announcements").set("Authorization", `Bearer ${token1}`))
        .body,
    ).toHaveLength(2);
    const s2Anns = await request(app)
      .get("/api/auth/announcements")
      .set("Authorization", `Bearer ${token2}`);
    expect(s2Anns.body).toHaveLength(1);
    expect(s2Anns.body[0].title).toBe("Texnik ishlar");

    await request(app)
      .put(`/api/stores/announcements/${globalAnn.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: false });
    expect(
      (await request(app).get("/api/auth/announcements").set("Authorization", `Bearer ${token2}`))
        .body,
    ).toHaveLength(0);

    const editAnn = await request(app)
      .put(`/api/stores/announcements/${s1Ann.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        title: "Yangilangan",
        message: "Barcha uchun",
        severity: "urgent",
        targetStoreId: null,
      })
      .expect(200);
    expect(editAnn.body.targetStoreName).toBe("Barcha do'konlar");
    await request(app)
      .get("/api/stores/announcements")
      .set("Authorization", `Bearer ${token1}`)
      .expect(403);
    await request(app)
      .delete(`/api/stores/announcements/${s1Ann.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);

    // 2. Audit log isolation & allowedModules gating
    await request(app).post("/api/audit").set("Authorization", `Bearer ${token1}`).send({
      id: "aud_s1",
      ts: "2026-12-11T10:00:00Z",
      action: "create",
      entity: "sale",
      summary: "Store 1 savdo",
    });
    await request(app).post("/api/audit").set("Authorization", `Bearer ${token2}`).send({
      id: "aud_s2",
      ts: "2026-12-11T10:05:00Z",
      action: "create",
      entity: "sale",
      summary: "Store 2 savdo",
    });
    expect(
      (await request(app).get("/api/audit").set("Authorization", `Bearer ${token1}`)).body[0]
        .summary,
    ).toBe("Store 1 savdo");
    expect(
      (await request(app).get("/api/audit").set("Authorization", `Bearer ${token2}`)).body[0]
        .summary,
    ).toBe("Store 2 savdo");
    expect(
      (await request(app).get("/api/audit").set("Authorization", `Bearer ${superToken}`)).body,
    ).toEqual([]);

    await request(app)
      .put(`/api/stores/${store1Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ allowedModules: ["/dashboard", "/products", "/sales"] })
      .expect(200);
    await request(app).get("/api/audit").set("Authorization", `Bearer ${token1}`).expect(403);

    // 3. Dynamic SaaS plans & Support tickets
    await request(app)
      .put("/api/stores/plans/Start")
      .set("Authorization", `Bearer ${token1}`)
      .send({ label: "Start", monthlyPrice: 1, maxUsers: 99, modules: ["/dashboard"] })
      .expect(403);
    await request(app)
      .put("/api/stores/plans/Start")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        label: "Start Plus",
        monthlyPrice: 250000,
        maxUsers: 8,
        modules: ["/dashboard", "/products", "/sales"],
      })
      .expect(200);
    const storePlans = await request(app)
      .get("/api/auth/plans")
      .set("Authorization", `Bearer ${token1}`)
      .expect(200);
    expect(storePlans.body.find((p) => p.id === "Start").monthlyPrice).toBe(250000);

    const tk1 = await request(app)
      .post("/api/auth/tickets")
      .set("Authorization", `Bearer ${token1}`)
      .send({ category: "Tarifni oshirish", subject: "Pro kerak", message: "Yangi xodim uchun" })
      .expect(200);
    const tk2 = await request(app)
      .post("/api/auth/tickets")
      .set("Authorization", `Bearer ${token2}`)
      .send({ category: "Savol", subject: "Printer", message: "Qanday ulanadi?" })
      .expect(200);
    expect(
      (await request(app).get("/api/auth/tickets").set("Authorization", `Bearer ${token1}`)).body,
    ).toHaveLength(1);
    await request(app)
      .put(`/api/stores/tickets/${tk1.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ status: "Hal qilindi", adminReply: "O'tkazildi!" })
      .expect(200);
    await request(app)
      .delete(`/api/stores/tickets/${tk2.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);

    // 4. Platform contact & public demo requests
    await request(app)
      .put("/api/stores/platform-contact")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        supportPhone: "+998 90 555 44 33",
        supportTelegram: "@zapzap_support",
        paymentCardNumber: "8600 1234 5678 9012",
      })
      .expect(200);
    const pubPlat = await request(app).get("/api/auth/platform-contact").expect(200);
    expect(pubPlat.body.supportTelegram).toBe("@zapzap_support");
    expect(pubPlat.body.holidayConfig?.effect).toBe("snow");
    expect(pubPlat.body.holidayConfig?.tickerEnabled).toBe(false);

    // 4b. Holiday ticker & sticker effects configured by SuperAdmin + XSS link sanitization
    await request(app)
      .put("/api/stores/platform-contact")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        holidayConfig: {
          tickerEnabled: true,
          tickerBadge: "NAVRO'Z",
          tickerSticker: "🌸",
          tickerTextUz: "Navro'z bayramingiz muborak!",
          tickerTextRu: "С праздником Навруз!",
          tickerLink: "javascript:alert(1)",
          tickerTone: "emerald",
          tickerSpeed: "slow",
          effect: "petals",
          effectDensity: "medium",
          scope: "public",
        },
      })
      .expect(200);
    const pubHoliday = await request(app).get("/api/auth/platform-contact").expect(200);
    expect(pubHoliday.body.holidayConfig?.tickerEnabled).toBe(true);
    expect(pubHoliday.body.holidayConfig?.effect).toBe("petals");
    expect(pubHoliday.body.holidayConfig?.tickerLink).toBe("");
    expect(pubHoliday.body.supportTelegram).toBe("@zapzap_support");

    const demoRes = await request(app)
      .post("/api/auth/demo-request")
      .send({ name: "Jasur", phone: "+998 91 777 88 99", storeName: "Chilonzor", plan: "Pro" })
      .expect(200);
    await request(app)
      .put(`/api/stores/demo-requests/${demoRes.body.request.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ status: "Bog'lanildi" })
      .expect(200);

    // 5. SuperAdmin team permissions & 3-day expiry Telegram reminders
    await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Sardor Helper",
        email: "sardor_super",
        password: "pass1234",
        role: "SuperAdmin",
        permissions: ["saas:dashboard", "saas:stores"],
        active: true,
      })
      .expect(200);
    const helperToken = (
      await request(app)
        .post("/api/auth/login")
        .send({ email: "sardor_super", password: "pass1234" })
    ).body.token;
    await request(app)
      .get("/api/users/superadmins")
      .set("Authorization", `Bearer ${helperToken}`)
      .expect(403);

    const inThreeDays = new Date(Date.now() + 5 * 3600000 + 3 * 86400000)
      .toISOString()
      .slice(0, 10);
    await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ expiresAt: inThreeDays });
    await request(app)
      .put("/api/telegram/config")
      .set("Authorization", `Bearer ${token2}`)
      .send({ botToken: "123:ABC", chatId: "99887766", enabled: true });

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (url) => {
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
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    });
    try {
      await request(app)
        .put("/api/stores/telegram-platform")
        .set("Authorization", `Bearer ${superToken}`)
        .send({ botToken: "987654:SHARED_BOT_TOKEN_XYZ" })
        .expect(200);
      await request(app)
        .put("/api/stores/expiry-reminders")
        .set("Authorization", `Bearer ${superToken}`)
        .send({ enabled: true, days: 3 })
        .expect(200);
      const remRes = await request(app)
        .post("/api/stores/expiry-reminders/send")
        .set("Authorization", `Bearer ${superToken}`)
        .send({})
        .expect(200);
      expect(remRes.body.sent.some((s) => s.storeId === store2Id)).toBe(true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
