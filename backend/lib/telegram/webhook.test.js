import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../db.js", () => ({
  isSupabaseConfigured: false,
  supabaseClient: null,
  readLocalDb: () => ({
    stores: [],
    telegram_configs: {},
    telegram_logs: [],
  }),
  writeLocalDb: () => {},
}));

import { isPublicHttpsUrl, resolvePublicWebhookBaseUrl } from "./config.js";
import { normalizeButtonToCommand } from "./chatBinding.js";
import telegramRouter from "../../routes/telegram.js";
import commsPlatformRouter from "../../routes/stores/commsPlatform.js";

describe("Telegram 24/7 webhook and cron", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("validates public HTTPS URLs and rejects localhost/http", () => {
    expect(isPublicHttpsUrl("https://zapzap.vercel.app")).toBe(true);
    expect(isPublicHttpsUrl("http://zapzap.vercel.app")).toBe(false);
    expect(isPublicHttpsUrl("https://localhost:5001")).toBe(false);
    expect(isPublicHttpsUrl("https://127.0.0.1:5001")).toBe(false);
  });

  it("resolves webhook base URL from forwarded headers or Vercel env", () => {
    delete process.env.TELEGRAM_WEBHOOK_BASE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;
    delete process.env.FRONTEND_URL;

    const req = {
      headers: {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "zapzap-app.vercel.app",
      },
    };
    expect(resolvePublicWebhookBaseUrl(req)).toBe("https://zapzap-app.vercel.app");

    process.env.VERCEL_PROJECT_PRODUCTION_URL = "zapzap.uz";
    expect(resolvePublicWebhookBaseUrl({ headers: {} })).toBe("https://zapzap.uz");

    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    expect(
      resolvePublicWebhookBaseUrl({
        headers: { "x-forwarded-proto": "http", "x-forwarded-host": "localhost:5001" },
      }),
    ).toBe("");

    process.env.VERCEL_ENV = "preview";
    expect(
      resolvePublicWebhookBaseUrl({
        headers: { "x-forwarded-proto": "https", "x-forwarded-host": "preview-123.vercel.app" },
      }),
    ).toBe("");
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "zapzap.uz";
    expect(resolvePublicWebhookBaseUrl({ headers: {} })).toBe("https://zapzap.uz");
  });

  it("normalizes reply buttons, slash commands, and plain text aliases", () => {
    expect(normalizeButtonToCommand("📊 Bugungi hisobot")).toBe("/hisobot");
    expect(normalizeButtonToCommand("kassa va foyda")).toBe("/kassa");
    expect(normalizeButtonToCommand("Qarzlar")).toBe("/qarzlar");
    expect(normalizeButtonToCommand("/ombor@avtostock_bot")).toBe("/ombor");
    expect(normalizeButtonToCommand("🔍 Tovar qidirish")).toBe("/qidir");
    expect(normalizeButtonToCommand("/qidir Cobalt")).toBe("/qidir");
    expect(normalizeButtonToCommand("🛡 Nazorat / Smena")).toBe("/nazorat");
    expect(normalizeButtonToCommand("/oylik")).toBe("/oylik");
    expect(normalizeButtonToCommand("❓ Yordam")).toBe("/yordam");
  });

  it("handles GET and POST on /cron and GET on /webhook", async () => {
    delete process.env.CRON_SECRET;
    const app = express();
    app.use(express.json());
    app.use("/api/telegram", telegramRouter);

    const wh = await request(app).get("/api/telegram/webhook");
    expect(wh.status).toBe(200);
    expect(wh.body.ok).toBe(true);
    expect(wh.body.mode).toBe("webhook");

    const getCron = await request(app).get("/api/telegram/cron");
    expect(getCron.status).toBe(200);
    expect(getCron.body.ok).toBe(true);
    expect(Array.isArray(getCron.body.sentStores)).toBe(true);

    const postCron = await request(app).post("/api/telegram/cron");
    expect(postCron.status).toBe(200);
    expect(postCron.body.ok).toBe(true);
    expect(typeof commsPlatformRouter).toBe("function");

    const postWhEmpty = await request(app).post("/api/telegram/webhook").send({});
    expect(postWhEmpty.status).toBe(200);
    expect(postWhEmpty.body.ok).toBe(true);
  });
});
