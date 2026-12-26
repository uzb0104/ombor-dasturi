import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    stores: [],
    telegram_configs: {},
    telegram_logs: [],
    telegram_support_threads: [],
    telegram_support_messages: [],
    saas_audit_logs: [],
  },
}));

vi.mock("../db.js", () => ({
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

import { isPublicHttpsUrl, resolvePublicWebhookBaseUrl } from "./config.js";
import { normalizeButtonToCommand } from "./chatBinding.js";
import telegramRouter from "../../routes/telegram.js";
import commsPlatformRouter from "../../routes/stores/commsPlatform.js";
import supportChatRouter from "../../routes/stores/supportChat.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const superToken = jwt.sign({ id: "u_super", name: "SuperAdmin", role: "SuperAdmin" }, secret);
const storeAdminToken = jwt.sign(
  { id: "u_admin", name: "Admin", role: "Admin", storeId: "store_default" },
  secret,
);

describe("Telegram 24/7 webhook and cron", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockDb.stores = [];
    mockDb.telegram_configs = {};
    mockDb.telegram_logs = [];
    mockDb.telegram_support_threads = [];
    mockDb.telegram_support_messages = [];
    mockDb.saas_audit_logs = [];
  });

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
    expect(normalizeButtonToCommand("💬 Adminga murojaat")).toBe("/murojaat");
    expect(normalizeButtonToCommand("⬅️ Asosiy menyu")).toBe("/menyu");
  });

  it("handles two-way Telegram support chat from bot appeal to SuperAdmin reply", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/telegram", telegramRouter);
    app.use("/api/stores", supportChatRouter);

    // 1. User taps "Adminga murojaat"
    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 998877 },
          from: { first_name: "Bekzod", username: "bekzod_shop" },
          text: "💬 Adminga murojaat",
        },
      })
      .expect(200);

    // 2. User sends a support question while in support mode
    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 998877 },
          from: { first_name: "Bekzod", username: "bekzod_shop" },
          text: "80mm Xprinter chek chiqarmayapti",
        },
      })
      .expect(200);

    // 3. Regular Admin cannot read SuperAdmin support chat
    await request(app)
      .get("/api/stores/support-chat/threads")
      .set("Authorization", `Bearer ${storeAdminToken}`)
      .expect(403);

    // 4. SuperAdmin lists threads and sees unread=1
    const listRes = await request(app)
      .get("/api/stores/support-chat/threads")
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);
    expect(listRes.body.totalUnread).toBe(1);
    expect(listRes.body.threads).toHaveLength(1);
    expect(listRes.body.threads[0].chatId).toBe("998877");
    expect(listRes.body.threads[0].lastMessage).toContain("Xprinter");

    // 5. Opening the thread returns messages and clears unreadCount
    const msgRes = await request(app)
      .get("/api/stores/support-chat/threads/998877")
      .set("Authorization", `Bearer ${superToken}`)
      .expect(200);
    expect(msgRes.body.messages).toHaveLength(1);
    expect(msgRes.body.thread.unreadCount).toBe(0);

    // 6. SuperAdmin sends a reply
    const replyRes = await request(app)
      .post("/api/stores/support-chat/threads/998877/reply")
      .set("Authorization", `Bearer ${superToken}`)
      .send({ text: "Sozlamalardan 80mm ni tanlab qayta urinib ko'ring" })
      .expect(200);
    expect(replyRes.body.message.senderType).toBe("admin");
    expect(replyRes.body.thread.lastSender).toBe("admin");

    // 7. User sends a sticker in support mode & Admin sends a sticker back
    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 998877 },
          from: { first_name: "Bekzod", username: "bekzod_shop" },
          sticker: { file_id: "stk_123", emoji: "🙏", is_animated: false, is_video: false },
        },
      })
      .expect(200);

    const stickerReply = await request(app)
      .post("/api/stores/support-chat/threads/998877/reply")
      .set("Authorization", `Bearer ${superToken}`)
      .send({ text: "👍" })
      .expect(200);
    expect(stickerReply.body.message.text).toBe("👍");
  });

  it("restricts unlinked users to Adminga murojaat only until store owner connects via deep link", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/telegram", telegramRouter);

    // 1. Unlinked /start sets appeal-only mode (step:support), not step:login
    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 554433 },
          from: { first_name: "Yangi Mijoz" },
          text: "/start",
        },
      })
      .expect(200);
    expect(mockDb.telegram_configs["__chat_554433"]?.connectCode).toBe("step:support");

    // 2. Commands like /hisobot or /ulash remain in support-only mode while unlinked
    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 554433 },
          from: { first_name: "Yangi Mijoz" },
          text: "/hisobot",
        },
      })
      .expect(200);
    expect(mockDb.telegram_configs["__chat_554433"]?.connectCode).toBe("step:support");

    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 554433 },
          from: { first_name: "Yangi Mijoz" },
          text: "/ulash",
        },
      })
      .expect(200);
    expect(mockDb.telegram_configs["__chat_554433"]?.connectCode).toBe("step:support");

    // 3. Plain message from unlinked user goes straight to Admin support chat
    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 554433 },
          from: { first_name: "Yangi Mijoz" },
          text: "Do'kon ochmoqchi edim",
        },
      })
      .expect(200);
    expect(mockDb.telegram_support_threads.some((t) => t.chatId === "554433")).toBe(true);

    // 4. Once Admin creates an active store & Store Owner generates connectCode, /start <code> unlocks it
    mockDb.stores = [
      { id: "store_test_1", name: "Test Zapchast", active: true, allowedModules: ["/telegram"] },
    ];
    mockDb.telegram_configs["store_test_1"] = { connectCode: "c_secret_123", enabled: false };

    await request(app)
      .post("/api/telegram/webhook")
      .send({
        message: {
          chat: { id: 554433 },
          from: { first_name: "Yangi Mijoz" },
          text: "/start c_secret_123",
        },
      })
      .expect(200);
    expect(mockDb.telegram_configs["store_test_1"]?.enabled).toBe(true);
    expect(mockDb.telegram_configs["store_test_1"]?.chatId).toBe("554433");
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
