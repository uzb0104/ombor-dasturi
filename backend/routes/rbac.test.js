import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

const mockDb = {
  app_users: [
    { id: "u_admin", name: "Admin", email: "admin", role: "Admin", permissions: [], active: true },
    {
      id: "u_seller",
      name: "Seller",
      email: "seller",
      role: "Sotuvchi",
      permissions: ["/products"],
      active: true,
    },
  ],
  audit_logs: [
    {
      id: "a1",
      ts: "2026-01-01",
      userId: "u_admin",
      userName: "Admin",
      action: "login",
      entity: "session",
      summary: "ok",
    },
  ],
  sales: [],
  products: [],
  customers: [],
  settings: { usdRate: 12835, usdRateMode: "manual", cbuRate: null },
};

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

import auditRouter from "./audit.js";
import usersRouter from "./users.js";
import settingsRouter from "./settings.js";
import salesRouter from "./sales.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const adminToken = jwt.sign({ id: "u_admin", role: "Admin", permissions: [] }, secret);
const sellerToken = jwt.sign(
  { id: "u_seller", role: "Sotuvchi", permissions: ["/products"] },
  secret,
);

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/audit-logs", auditRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/sales", salesRouter);
  return app;
}

describe("backend RBAC enforcement", () => {
  it("blocks non-Admin from reading or clearing audit logs", async () => {
    const app = createApp();
    const getSeller = await request(app)
      .get("/api/audit-logs")
      .set("Authorization", `Bearer ${sellerToken}`);
    expect(getSeller.status).toBe(403);

    const delSeller = await request(app)
      .delete("/api/audit-logs")
      .set("Authorization", `Bearer ${sellerToken}`);
    expect(delSeller.status).toBe(403);

    const getAdmin = await request(app)
      .get("/api/audit-logs")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(getAdmin.status).toBe(200);
  });

  it("blocks non-Admin from listing users or changing global settings", async () => {
    const app = createApp();
    const usersSeller = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${sellerToken}`);
    expect(usersSeller.status).toBe(403);

    const settingsPutSeller = await request(app)
      .put("/api/settings")
      .set("Authorization", `Bearer ${sellerToken}`)
      .send({ usdRate: 13000, usdRateMode: "manual" });
    expect(settingsPutSeller.status).toBe(403);

    const settingsPutAdmin = await request(app)
      .put("/api/settings")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        usdRate: 13000,
        usdRateMode: "manual",
        simpleMode: true,
        businessType: "construction",
        receiptTemplate: {
          headerTitle: "AvtoStock Jizzax",
          bodyFontSize: 14,
          numberFontSize: 16,
          numbersBold: true,
          showQrCode: true,
          qrText: "https://t.me/avtostock_bot",
          paperWidth: 58,
        },
      });
    expect(settingsPutAdmin.status).toBe(200);
    expect(settingsPutAdmin.body.usdRate).toBe(13000);
    expect(settingsPutAdmin.body.simpleMode).toBe(true);
    expect(settingsPutAdmin.body.receiptTemplate.headerTitle).toBe("AvtoStock Jizzax");
    expect(settingsPutAdmin.body.receiptTemplate.bodyFontSize).toBe(14);
    expect(settingsPutAdmin.body.receiptTemplate.numberFontSize).toBe(16);
    expect(settingsPutAdmin.body.receiptTemplate.showQrCode).toBe(true);
    expect(settingsPutAdmin.body.receiptTemplate.paperWidth).toBe(58);

    const sellerReadSettings = await request(app)
      .get("/api/settings")
      .set("Authorization", `Bearer ${sellerToken}`);
    expect(sellerReadSettings.status).toBe(200);
    expect(sellerReadSettings.body.simpleMode).toBe(true);
    expect(sellerReadSettings.body.businessType).toBe("construction");
    expect(sellerReadSettings.body.receiptTemplate.headerTitle).toBe("AvtoStock Jizzax");
    expect(sellerReadSettings.body.receiptTemplate.qrText).toBe("https://t.me/avtostock_bot");
  });

  it("blocks users without /sales permission from editing or deleting sales", async () => {
    const app = createApp();
    const putSeller = await request(app)
      .put("/api/sales/s1")
      .set("Authorization", `Bearer ${sellerToken}`)
      .send({ discount: 0 });
    expect(putSeller.status).toBe(403);

    const delSeller = await request(app)
      .delete("/api/sales/s1")
      .set("Authorization", `Bearer ${sellerToken}`);
    expect(delSeller.status).toBe(403);
  });
});
