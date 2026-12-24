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
    customers: [],
    suppliers: [],
    employees: [],
    sales: [],
    expenses: [],
    incoming: [],
    debt_payments: [],
    audit_logs: [],
    price_history: [],
    used_batteries: [],
    saas_plans: [],
    saas_tickets: [],
    stock_transfers: [],
    sale_returns: [],
    telegram_logs: [],
    telegram_configs: {},
    store_constants: {},
    store_settings: {},
    saas_platform_settings: null,
    saas_demo_requests: [],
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
import usersRouter from "./users.js";
import auditRouter from "./audit.js";
import transfersRouter from "./transfers.js";
import salesRouter from "./sales.js";
import customersRouter from "./customers.js";
import returnsRouter from "./returns.js";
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
  app.use("/api/users", usersRouter);
  app.use("/api/audit", auditRouter);
  app.use("/api/transfers", transfersRouter);
  app.use("/api/sales", salesRouter);
  app.use("/api/customers", customersRouter);
  app.use("/api/returns", returnsRouter);
  app.use("/api/telegram", telegramRouter);
  return app;
}

describe("SaaS multi-tenant isolation & SuperAdmin management", () => {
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
    mockDb.products = [];
    mockDb.sales = [];
    mockDb.audit_logs = [];
    mockDb.saas_payments = [];
    mockDb.saas_announcements = [];
    mockDb.saas_audit_logs = [];
    mockDb.saas_plans = [];
    mockDb.saas_tickets = [];
    mockDb.stock_transfers = [];
    mockDb.sale_returns = [];
    mockDb.telegram_logs = [];
    mockDb.telegram_configs = {};
    mockDb.store_constants = {};
    mockDb.store_settings = {};
  });

  it("creates independent stores, isolates products, and enforces maxUsers & block/expiry", async () => {
    const app = createApp();

    // 1. Create Store 1 (maxUsers: 2 => 1 admin + max 1 seller)
    const s1Res = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Sergeli Avto",
        maxUsers: 2,
        expiresAt: "2099-12-31",
        adminName: "Sardor",
        adminEmail: "sergeli_admin",
        adminPassword: "pass1",
      });
    expect(s1Res.status).toBe(200);
    const store1Id = s1Res.body.id;

    // 2. Create Store 2
    const s2Res = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Farhod Avto",
        maxUsers: 5,
        adminName: "Dilshod",
        adminEmail: "farhod_admin",
        adminPassword: "pass2",
      });
    expect(s2Res.status).toBe(200);
    const store2Id = s2Res.body.id;

    // 3. Login as Store 1 Admin and Store 2 Admin
    const login1 = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "pass1" });
    expect(login1.status).toBe(200);
    expect(login1.body.user.storeId).toBe(store1Id);
    const token1 = login1.body.token;

    const login2 = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(login2.status).toBe(200);
    expect(login2.body.user.storeId).toBe(store2Id);
    const token2 = login2.body.token;

    // 4. Store 1 Admin cannot access /api/stores
    const forbiddenStores = await request(app)
      .get("/api/stores")
      .set("Authorization", `Bearer ${token1}`);
    expect(forbiddenStores.status).toBe(403);

    // 5. Store 1 creates a product; Store 2 must NOT see it
    const addProd = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Kalotka S1", buyPrice: 10000, sellPrice: 15000, quantity: 5 });
    expect(addProd.status).toBe(200);

    const list1 = await request(app).get("/api/products").set("Authorization", `Bearer ${token1}`);
    const list2 = await request(app).get("/api/products").set("Authorization", `Bearer ${token2}`);
    expect(list1.body).toHaveLength(1);
    expect(list2.body).toHaveLength(0);

    // 6. Store 1 enforces maxUsers = 2 (1 admin already exists, can add 1 seller, 2nd seller blocked)
    const u1 = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Sotuvchi 1", email: "s1_seller1", password: "pass", role: "Sotuvchi" });
    expect(u1.status).toBe(200);

    const u2 = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${token1}`)
      .send({ name: "Sotuvchi 2", email: "s1_seller2", password: "pass", role: "Sotuvchi" });
    expect(u2.status).toBe(403);

    // 7. SuperAdmin blocks Store 2 -> Store 2 login & API immediately return 403
    const blockRes = await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: false });
    expect(blockRes.status).toBe(200);

    const blockedApi = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${token2}`);
    expect(blockedApi.status).toBe(403);

    const blockedLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(blockedLogin.status).toBe(403);

    // 8. Unblock Store 2 but set past expiry date -> login returns 403
    await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: true, expiresAt: "2020-01-01" });

    const expiredLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(expiredLogin.status).toBe(403);

    // 9. SuperAdmin can fetch store details (including employee list without password hashes)
    const detailsRes = await request(app)
      .get(`/api/stores/${store1Id}/details`)
      .set("Authorization", `Bearer ${superToken}`);
    expect(detailsRes.status).toBe(200);
    expect(detailsRes.body.id).toBe(store1Id);
    expect(detailsRes.body.productsCount).toBe(1);
    expect(detailsRes.body.usersCount).toBe(2);
    expect(detailsRes.body.users).toHaveLength(2);
    expect(detailsRes.body.users[0].password).toBeUndefined();

    // Non-SuperAdmin cannot fetch store details
    const forbiddenDetails = await request(app)
      .get(`/api/stores/${store1Id}/details`)
      .set("Authorization", `Bearer ${token1}`);
    expect(forbiddenDetails.status).toBe(403);

    // 10. SuperAdmin can reset Store 1 Admin password and deactivate/reactivate user
    const adminUser = detailsRes.body.users.find((u) => u.email === "sergeli_admin");
    expect(adminUser).toBeDefined();

    const resetRes = await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ password: "newpass99" });
    expect(resetRes.status).toBe(200);

    const loginNewPass = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" });
    expect(loginNewPass.status).toBe(200);

    const deactivateRes = await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: false });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.active).toBe(false);

    const deactivatedLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" });
    expect(deactivatedLogin.status).toBe(400);

    // Non-SuperAdmin cannot call store user management endpoint
    const forbiddenUserUpd = await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${token1}`)
      .send({ active: true });
    expect(forbiddenUserUpd.status).toBe(403);

    // 11. SuperAdmin can record SaaS payment, auto-extend & re-activate expired Store 2, and view summary
    const payRes = await request(app)
      .post(`/api/stores/${store2Id}/payments`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        amount: 350000,
        months: 1,
        plan: "Pro",
        paymentMethod: "Karta",
        note: "1 oylik obuna",
        extendSubscription: true,
      });
    expect(payRes.status).toBe(200);
    expect(payRes.body.payment.amount).toBe(350000);
    expect(payRes.body.store.active).toBe(true);
    expect(payRes.body.store.plan).toBe("Pro");
    expect(payRes.body.store.expiresAt > "2020-01-01").toBe(true);

    // Store 2 Admin can now log in again after payment extended subscription
    const reactivatedLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "farhod_admin", password: "pass2" });
    expect(reactivatedLogin.status).toBe(200);

    const listPayRes = await request(app)
      .get("/api/stores/payments")
      .set("Authorization", `Bearer ${superToken}`);
    expect(listPayRes.status).toBe(200);
    expect(listPayRes.body.payments).toHaveLength(1);
    expect(listPayRes.body.summary.totalAmount).toBe(350000);

    // Non-SuperAdmin cannot access billing endpoints
    const forbiddenPay = await request(app)
      .get("/api/stores/payments")
      .set("Authorization", `Bearer ${token1}`);
    expect(forbiddenPay.status).toBe(403);

    const delPayRes = await request(app)
      .delete(`/api/stores/payments/${payRes.body.payment.id}`)
      .set("Authorization", `Bearer ${superToken}`);
    expect(delPayRes.status).toBe(200);

    // 12. SuperAdmin broadcast announcements (global vs store-targeted)
    const globalAnnRes = await request(app)
      .post("/api/stores/announcements")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        title: "Texnik ishlar",
        message: "Ertaga 02:00 da yangilanish",
        severity: "info",
        targetStoreId: null,
      });
    expect(globalAnnRes.status).toBe(200);

    const store1AnnRes = await request(app)
      .post("/api/stores/announcements")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        title: "Sergeli xabari",
        message: "Faqat Sergeli uchun",
        severity: "warning",
        targetStoreId: store1Id,
      });
    expect(store1AnnRes.status).toBe(200);

    // Reactivate Store 1 Admin so we can test /api/auth/announcements with fresh token
    await request(app)
      .put(`/api/stores/${store1Id}/users/${adminUser.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: true });

    const s1Anns = await request(app)
      .get("/api/auth/announcements")
      .set("Authorization", `Bearer ${token1}`);
    expect(s1Anns.status).toBe(200);
    expect(s1Anns.body).toHaveLength(2);

    const s2Anns = await request(app)
      .get("/api/auth/announcements")
      .set("Authorization", `Bearer ${token2}`);
    expect(s2Anns.status).toBe(200);
    expect(s2Anns.body).toHaveLength(1);
    expect(s2Anns.body[0].title).toBe("Texnik ishlar");

    // Deactivating hides announcement from store users
    await request(app)
      .put(`/api/stores/announcements/${globalAnnRes.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ active: false });

    const s2AnnsAfter = await request(app)
      .get("/api/auth/announcements")
      .set("Authorization", `Bearer ${token2}`);
    expect(s2AnnsAfter.body).toHaveLength(0);

    // Editing announcement updates fields and resolves targetStoreName
    const editAnnRes = await request(app)
      .put(`/api/stores/announcements/${store1AnnRes.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        title: "Yangilangan xabar",
        message: "Endi barcha do'konlar uchun",
        severity: "urgent",
        targetStoreId: null,
      });
    expect(editAnnRes.status).toBe(200);
    expect(editAnnRes.body.title).toBe("Yangilangan xabar");
    expect(editAnnRes.body.severity).toBe("urgent");
    expect(editAnnRes.body.targetStoreId).toBeNull();
    expect(editAnnRes.body.targetStoreName).toBe("Barcha do'konlar");

    // Non-SuperAdmin cannot manage announcements
    const forbiddenAnn = await request(app)
      .get("/api/stores/announcements")
      .set("Authorization", `Bearer ${token1}`);
    expect(forbiddenAnn.status).toBe(403);

    const delAnnRes = await request(app)
      .delete(`/api/stores/announcements/${store1AnnRes.body.id}`)
      .set("Authorization", `Bearer ${superToken}`);
    expect(delAnnRes.status).toBe(200);

    // 13. Strict Audit Log isolation & allowedModules enforcement
    // Store 1 logs a store audit entry; Store 2 logs its own; SuperAdmin SaaS audit is completely separate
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

    const s1Audit = await request(app).get("/api/audit").set("Authorization", `Bearer ${token1}`);
    const s2Audit = await request(app).get("/api/audit").set("Authorization", `Bearer ${token2}`);
    expect(s1Audit.body).toHaveLength(1);
    expect(s1Audit.body[0].summary).toBe("Store 1 savdo");
    expect(s2Audit.body).toHaveLength(1);
    expect(s2Audit.body[0].summary).toBe("Store 2 savdo");

    // SuperAdmin SaaS audit logs cannot be accessed by stores (403) and never mix with store audit_logs
    const saasAuditRes = await request(app)
      .get("/api/stores/audit-logs")
      .set("Authorization", `Bearer ${superToken}`);
    expect(saasAuditRes.status).toBe(200);
    expect(saasAuditRes.body.logs.length).toBeGreaterThan(0);
    expect(saasAuditRes.body.logs.some((l) => l.summary === "Store 1 savdo")).toBe(false);

    const forbiddenSaasAudit = await request(app)
      .get("/api/stores/audit-logs")
      .set("Authorization", `Bearer ${token1}`);
    expect(forbiddenSaasAudit.status).toBe(403);

    // Pure SuperAdmin without X-Store-Id gets [] from /api/audit (never leaks store_default audit_logs)
    const pureSuperStoreAudit = await request(app)
      .get("/api/audit")
      .set("Authorization", `Bearer ${superToken}`);
    expect(pureSuperStoreAudit.status).toBe(200);
    expect(pureSuperStoreAudit.body).toEqual([]);

    // Restricting Store 1 modules to exclude /audit blocks /api/audit GET (403) and updates auth/me
    const updModRes = await request(app)
      .put(`/api/stores/${store1Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ allowedModules: ["/dashboard", "/products", "/sales"] });
    expect(updModRes.status).toBe(200);
    expect(updModRes.body.allowedModules).toEqual(["/dashboard", "/products", "/sales"]);

    const blockedStoreAudit = await request(app)
      .get("/api/audit")
      .set("Authorization", `Bearer ${token1}`);
    expect(blockedStoreAudit.status).toBe(403);

    const meRes = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token1}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.storeAllowedModules).toEqual(["/dashboard", "/products", "/sales"]);

    // 14. Dynamic SaaS plans: SuperAdmin edits Start plan price & limit, visible via /api/auth/plans
    const plansInitRes = await request(app)
      .get("/api/stores/plans")
      .set("Authorization", `Bearer ${superToken}`);
    expect(plansInitRes.status).toBe(200);
    expect(plansInitRes.body.plans.find((p) => p.id === "Mini")?.monthlyPrice).toBe(75000);
    expect(plansInitRes.body.plans.find((p) => p.id === "Start").monthlyPrice).toBe(200000);

    const forbiddenPlanUpdate = await request(app)
      .put("/api/stores/plans/Start")
      .set("Authorization", `Bearer ${token1}`)
      .send({ label: "Start", monthlyPrice: 1, maxUsers: 99, modules: ["/dashboard"] });
    expect(forbiddenPlanUpdate.status).toBe(403);

    const updatePlanRes = await request(app)
      .put("/api/stores/plans/Start")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        label: "Start Plus",
        monthlyPrice: 250000,
        maxUsers: 8,
        description: "Yangilangan Start tarif",
        modules: ["/dashboard", "/products", "/sales"],
      });
    expect(updatePlanRes.status).toBe(200);
    expect(updatePlanRes.body.monthlyPrice).toBe(250000);
    expect(updatePlanRes.body.maxUsers).toBe(8);

    const storePlansRes = await request(app)
      .get("/api/auth/plans")
      .set("Authorization", `Bearer ${token1}`);
    expect(storePlansRes.status).toBe(200);
    expect(storePlansRes.body.find((p) => p.id === "Start").label).toBe("Start Plus");
    expect(storePlansRes.body.find((p) => p.id === "Start").monthlyPrice).toBe(250000);

    // 15. Support tickets: isolated per store, SuperAdmin manages & replies
    const tk1Res = await request(app)
      .post("/api/auth/tickets")
      .set("Authorization", `Bearer ${token1}`)
      .send({
        category: "Tarifni oshirish",
        subject: "Pro tarifga o'tmoqchimiz",
        message: "Yangi xodim qo'shish uchun Pro tarif kerak",
      });
    expect(tk1Res.status).toBe(200);
    expect(tk1Res.body.storeId).toBe(store1Id);
    expect(tk1Res.body.status).toBe("Kutilmoqda");

    const tk2Res = await request(app)
      .post("/api/auth/tickets")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        category: "Savol",
        subject: "Printer sozlash",
        message: "Chek printer qanday ulanadi?",
      });
    expect(tk2Res.status).toBe(200);
    expect(tk2Res.body.storeId).toBe(store2Id);

    const s1Tickets = await request(app)
      .get("/api/auth/tickets")
      .set("Authorization", `Bearer ${token1}`);
    expect(s1Tickets.status).toBe(200);
    expect(s1Tickets.body).toHaveLength(1);
    expect(s1Tickets.body[0].subject).toBe("Pro tarifga o'tmoqchimiz");

    const forbiddenAdminTickets = await request(app)
      .get("/api/stores/tickets")
      .set("Authorization", `Bearer ${token1}`);
    expect(forbiddenAdminTickets.status).toBe(403);

    const allTicketsRes = await request(app)
      .get("/api/stores/tickets")
      .set("Authorization", `Bearer ${superToken}`);
    expect(allTicketsRes.status).toBe(200);
    expect(allTicketsRes.body.tickets).toHaveLength(2);

    const replyRes = await request(app)
      .put(`/api/stores/tickets/${tk1Res.body.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ status: "Hal qilindi", adminReply: "Pro tarifga o'tkazildi!" });
    expect(replyRes.status).toBe(200);
    expect(replyRes.body.status).toBe("Hal qilindi");
    expect(replyRes.body.adminReply).toBe("Pro tarifga o'tkazildi!");

    const s1TicketsAfter = await request(app)
      .get("/api/auth/tickets")
      .set("Authorization", `Bearer ${token1}`);
    expect(s1TicketsAfter.body[0].status).toBe("Hal qilindi");
    expect(s1TicketsAfter.body[0].adminReply).toBe("Pro tarifga o'tkazildi!");

    const delTicketRes = await request(app)
      .delete(`/api/stores/tickets/${tk2Res.body.id}`)
      .set("Authorization", `Bearer ${superToken}`);
    expect(delTicketRes.status).toBe(200);

    // 16. Inter-branch transfers (/api/transfers) + strict store isolation & module gating
    // Store 1 currently has allowedModules without "/transfers" -> blocked with 403
    const blockedTransfer = await request(app)
      .get("/api/transfers")
      .set("Authorization", `Bearer ${token1}`);
    expect(blockedTransfer.status).toBe(403);

    // Store 2 creates a product (20 units, initially all in primary "Asosiy ombor")
    const s2ProdRes = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token2}`)
      .send({ name: "Generator 90A", buyPrice: 500000, sellPrice: 650000, quantity: 20 });
    expect(s2ProdRes.status).toBe(200);
    const s2ProdId = s2ProdRes.body.id;

    // Immediate confirmed transfer: Asosiy ombor -> Filial 1 (8 units)
    const tr1Res = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        fromBranch: "Asosiy ombor",
        toBranch: "Filial 1",
        status: "Tasdiqlangan",
        items: [{ productId: s2ProdId, qty: 8 }],
      });
    expect(tr1Res.status).toBe(200);
    expect(tr1Res.body.transfer.status).toBe("Tasdiqlangan");
    expect(tr1Res.body.updatedProducts[0].branchStock).toEqual({
      "Asosiy ombor": 12,
      "Filial 1": 8,
    });
    expect(tr1Res.body.updatedProducts[0].quantity).toBe(20);

    // Trying to transfer 15 from Asosiy ombor now fails (only 12 available)
    const overTrRes = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        fromBranch: "Asosiy ombor",
        toBranch: "Filial 2",
        status: "Tasdiqlangan",
        items: [{ productId: s2ProdId, qty: 15 }],
      });
    expect(overTrRes.status).toBe(400);

    // Pending transfer (Kutilmoqda) then confirm
    const tr2Res = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        fromBranch: "Asosiy ombor",
        toBranch: "Filial 2",
        status: "Kutilmoqda",
        items: [{ productId: s2ProdId, qty: 4 }],
      });
    expect(tr2Res.status).toBe(200);
    expect(tr2Res.body.transfer.status).toBe("Kutilmoqda");

    const confirmTr2 = await request(app)
      .post(`/api/transfers/${tr2Res.body.transfer.id}/confirm`)
      .set("Authorization", `Bearer ${token2}`);
    expect(confirmTr2.status).toBe(200);
    expect(confirmTr2.body.transfer.status).toBe("Tasdiqlangan");
    expect(confirmTr2.body.updatedProducts[0].branchStock).toEqual({
      "Asosiy ombor": 8,
      "Filial 1": 8,
      "Filial 2": 4,
    });

    // Cancel first transfer -> reverts 8 units from Filial 1 back to Asosiy ombor
    const cancelTr1 = await request(app)
      .post(`/api/transfers/${tr1Res.body.transfer.id}/cancel`)
      .set("Authorization", `Bearer ${token2}`);
    expect(cancelTr1.status).toBe(200);
    expect(cancelTr1.body.transfer.status).toBe("Bekor qilingan");
    expect(cancelTr1.body.updatedProducts[0].branchStock).toEqual({
      "Asosiy ombor": 16,
      "Filial 2": 4,
    });

    // Enable /transfers for Store 1 and verify Store 1 sees 0 transfers from Store 2
    await request(app)
      .put(`/api/stores/${store1Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ allowedModules: ["/dashboard", "/products", "/sales", "/transfers"] });
    const s1Transfers = await request(app)
      .get("/api/transfers")
      .set("Authorization", `Bearer ${token1}`);
    expect(s1Transfers.status).toBe(200);
    expect(s1Transfers.body.transfers).toHaveLength(0);

    // 17. Sale returns (/api/returns): partial return restores branch stock, adjusts sale & customer debt
    const custRes = await request(app)
      .post("/api/customers")
      .set("Authorization", `Bearer ${token2}`)
      .send({ name: "Alisher", phone: "901234567", address: "Toshkent", vehicle: "Cobalt" });
    expect(custRes.status).toBe(200);
    const custId = custRes.body.id;

    const saleRes = await request(app)
      .post("/api/sales")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        customerId: custId,
        paymentType: "Qarz",
        discount: 0,
        total: 1950000,
        profit: 450000,
        paid: 450000,
        items: [
          {
            productId: s2ProdId,
            productName: "Generator 90A",
            qty: 3,
            price: 650000,
            buyPrice: 500000,
          },
        ],
      });
    expect(saleRes.status).toBe(200);
    const saleId = saleRes.body.id;

    // Return 1 unit back to Filial 1
    const ret1Res = await request(app)
      .post("/api/returns")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        saleId,
        branch: "Filial 1",
        paymentMethod: "Qarzdan chegirish",
        reason: "Mijoz fikridan qaytdi",
        items: [{ productId: s2ProdId, qty: 1 }],
      });
    expect(ret1Res.status).toBe(200);
    expect(ret1Res.body.ret.totalRefund).toBe(650000);
    expect(ret1Res.body.ret.profitReduction).toBe(150000);
    expect(ret1Res.body.ret.debtReduction).toBe(650000);
    expect(ret1Res.body.updatedSale.total).toBe(1300000);
    expect(ret1Res.body.updatedSale.profit).toBe(300000);
    expect(ret1Res.body.updatedCustomer.debt).toBe(850000);
    expect(ret1Res.body.updatedProducts[0].quantity).toBe(18);
    expect(ret1Res.body.updatedProducts[0].branchStock["Filial 1"]).toBe(1);

    // Cannot return more than remaining 2 units
    const overRetRes = await request(app)
      .post("/api/returns")
      .set("Authorization", `Bearer ${token2}`)
      .send({
        saleId,
        branch: "Filial 1",
        items: [{ productId: s2ProdId, qty: 3 }],
      });
    expect(overRetRes.status).toBe(400);

    // Store 1 without "/returns" gets 403
    const blockedRetRes = await request(app)
      .get("/api/returns")
      .set("Authorization", `Bearer ${token1}`);
    expect(blockedRetRes.status).toBe(403);

    // 18. Telegram Bot config, daily report & suspicious sale-delete alert (Business module)
    const blockedTgRes = await request(app)
      .get("/api/telegram/config")
      .set("Authorization", `Bearer ${token1}`);
    expect(blockedTgRes.status).toBe(403);

    const origFetch = globalThis.fetch;
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    }));
    globalThis.fetch = fetchMock;
    try {
      const saveTgRes = await request(app)
        .put("/api/telegram/config")
        .set("Authorization", `Bearer ${token2}`)
        .send({
          botToken: "123456:ABCDEF123456789",
          chatId: "99887766",
          enabled: true,
          dailyReportEnabled: true,
          dailyReportHour: 21,
          alertOnSaleDelete: true,
          alertOnReturn: true,
        });
      expect(saveTgRes.status).toBe(200);
      expect(saveTgRes.body.config.hasBotToken).toBe(true);
      expect(saveTgRes.body.config.botToken).not.toContain("ABCDEF123456789");

      const dailyRes = await request(app)
        .post("/api/telegram/send-daily")
        .set("Authorization", `Bearer ${token2}`)
        .send({});
      expect(dailyRes.status).toBe(200);
      expect(dailyRes.body.preview).toContain("Farhod Avto");

      // Delete sale requires mandatory reason, then triggers sale_delete alert with reason
      const delNoReasonRes = await request(app)
        .delete(`/api/sales/${saleId}`)
        .set("Authorization", `Bearer ${token2}`);
      expect(delNoReasonRes.status).toBe(400);

      const delSaleRes = await request(app)
        .delete(`/api/sales/${saleId}`)
        .set("Authorization", `Bearer ${token2}`)
        .send({ reason: "Chek xato urilgan" });
      expect(delSaleRes.status).toBe(200);

      // Give fire-and-forget notification microtask a tick
      await new Promise((r) => setTimeout(r, 20));
      const tgCfgRes = await request(app)
        .get("/api/telegram/config")
        .set("Authorization", `Bearer ${token2}`);
      expect(tgCfgRes.status).toBe(200);
      expect(tgCfgRes.body.logs.some((l) => l.type === "daily")).toBe(true);
      expect(
        tgCfgRes.body.logs.some(
          (l) => l.type === "sale_delete" && l.message.includes("Chek xato urilgan"),
        ),
      ).toBe(true);

      // 19. Shared single platform Telegram bot + 1-click deep-link connect + strict chat isolation
      const sentBodies = [];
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

      const platSave = await request(app)
        .put("/api/stores/telegram-platform")
        .set("Authorization", `Bearer ${superToken}`)
        .send({ botToken: "987654:SHARED_BOT_TOKEN_XYZ" });
      expect(platSave.status).toBe(200);
      expect(platSave.body.botUsername).toBe("AutoErpSharedBot");

      // Enable /telegram for Store 1
      await request(app)
        .put(`/api/stores/${store1Id}`)
        .set("Authorization", `Bearer ${superToken}`)
        .send({
          allowedModules: ["/dashboard", "/products", "/sales", "/transfers", "/telegram"],
        });

      const linkRes = await request(app)
        .post("/api/telegram/connect-link")
        .set("Authorization", `Bearer ${token1}`);
      expect(linkRes.status).toBe(200);
      expect(linkRes.body.deepLink).toBe(
        `https://t.me/AutoErpSharedBot?start=${linkRes.body.connectCode}`,
      );

      // Simulate Telegram webhook /start <connectCode> from Store 1 owner
      const whStartRes = await request(app)
        .post("/api/telegram/webhook")
        .send({
          message: {
            chat: { id: 555001 },
            from: { first_name: "Sardor", username: "sergeli_owner" },
            text: `/start ${linkRes.body.connectCode}`,
          },
        });
      expect(whStartRes.status).toBe(200);

      const s1TgAfter = await request(app)
        .get("/api/telegram/config")
        .set("Authorization", `Bearer ${token1}`);
      expect(s1TgAfter.status).toBe(200);
      expect(s1TgAfter.body.config.chatId).toBe("555001");
      expect(s1TgAfter.body.config.enabled).toBe(true);
      expect(s1TgAfter.body.platformBot.botUsername).toBe("AutoErpSharedBot");

      // /hisobot command from chat 555001 returns ONLY Store 1 report, never Store 2
      sentBodies.length = 0;
      const whCmdRes = await request(app)
        .post("/api/telegram/webhook")
        .send({
          message: {
            chat: { id: 555001 },
            from: { first_name: "Sardor", username: "sergeli_owner" },
            text: "/hisobot",
          },
        });
      expect(whCmdRes.status).toBe(200);
      expect(
        sentBodies.some((b) => String(b.chat_id) === "555001" && b.text.includes("Sergeli Avto")),
      ).toBe(true);
      expect(sentBodies.some((b) => b.text.includes("Farhod Avto"))).toBe(false);

      // Disconnect Store 1 does not touch Store 2
      await request(app).post("/api/telegram/disconnect").set("Authorization", `Bearer ${token1}`);
      const s2Check = await request(app)
        .get("/api/telegram/config")
        .set("Authorization", `Bearer ${token2}`);
      expect(s2Check.body.config.chatId).toBe("99887766");

      // 20. Direct in-bot /start login (without opening web app) + interactive keyboard buttons
      sentBodies.length = 0;
      await request(app)
        .post("/api/telegram/webhook")
        .send({
          message: {
            chat: { id: 777002 },
            from: { first_name: "Sardor", username: "sardor_direct" },
            text: "/start",
          },
        });
      expect(
        sentBodies.some((b) => String(b.chat_id) === "777002" && b.text.includes("Login")),
      ).toBe(true);

      // User types store Admin login & password directly in Telegram
      await request(app)
        .post("/api/telegram/webhook")
        .send({
          message: {
            chat: { id: 777002 },
            from: { first_name: "Sardor", username: "sardor_direct" },
            text: "sergeli_admin",
          },
        });
      sentBodies.length = 0;
      await request(app)
        .post("/api/telegram/webhook")
        .send({
          message: {
            message_id: 42,
            chat: { id: 777002 },
            from: { first_name: "Sardor", username: "sardor_direct" },
            text: "newpass99",
          },
        });
      expect(
        sentBodies.some(
          (b) =>
            String(b.chat_id) === "777002" &&
            b.text.includes("Sergeli Avto") &&
            Boolean(b.reply_markup?.keyboard),
        ),
      ).toBe(true);

      // Tapping Reply Keyboard buttons directly in Telegram works cleanly
      sentBodies.length = 0;
      await request(app)
        .post("/api/telegram/webhook")
        .send({
          message: {
            chat: { id: 777002 },
            from: { first_name: "Sardor", username: "sardor_direct" },
            text: "💰 Kassa va Foyda",
          },
        });
      expect(
        sentBodies.some(
          (b) => String(b.chat_id) === "777002" && b.text.includes("Bugungi kassa va foyda"),
        ),
      ).toBe(true);

      // Low-stock report includes vehicle model and sends all items without "... va yana" truncation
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
        .send({
          message: {
            chat: { id: 777002 },
            from: { first_name: "Sardor", username: "sardor_direct" },
            text: "📦 Kam qolgan tovarlar",
          },
        });
      const combinedLowText = sentBodies
        .filter((b) => String(b.chat_id) === "777002")
        .map((b) => b.text)
        .join("\n");
      expect(combinedLowText).toContain("Detal 18");
      expect(combinedLowText).toContain("🚗 Cobalt");
      expect(combinedLowText).not.toContain("va yana");
    } finally {
      globalThis.fetch = origFetch;
    }

    // 20. SuperAdmin updates platform contact & payment requisites, and stores + public endpoint receive them
    const storeForbidden = await request(app)
      .put("/api/stores/platform-contact")
      .set("Authorization", `Bearer ${token1}`)
      .send({ supportPhone: "+998901112233" });
    expect(storeForbidden.status).toBe(403);

    const savePlatRes = await request(app)
      .put("/api/stores/platform-contact")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        supportPhone: "+998 90 555 44 33",
        supportTelegram: "@zapzap_support",
        workingHours: "Dushanba-Shanba 09:00-20:00",
        paymentCardNumber: "8600 1234 5678 9012",
        paymentCardHolder: "ABBOSOV A.",
        paymentBankName: "Uzcard · Click",
        paymentNote: "Chekni Telegram orqali yuboring.",
      });
    expect(savePlatRes.status).toBe(200);
    expect(savePlatRes.body.contact.supportPhone).toBe("+998 90 555 44 33");
    expect(savePlatRes.body.contact.paymentCardNumber).toBe("8600 1234 5678 9012");

    const publicPlatRes = await request(app).get("/api/auth/platform-contact");
    expect(publicPlatRes.status).toBe(200);
    expect(publicPlatRes.body.supportTelegram).toBe("@zapzap_support");
    expect(publicPlatRes.body.paymentCardHolder).toBe("ABBOSOV A.");

    // 21. Public landing endpoints: plans + demo request submission & SuperAdmin management
    const publicPlansRes = await request(app).get("/api/auth/plans");
    expect(publicPlansRes.status).toBe(200);
    expect(Array.isArray(publicPlansRes.body)).toBe(true);
    expect(publicPlansRes.body.length).toBeGreaterThanOrEqual(3);

    const demoSubmitRes = await request(app).post("/api/auth/demo-request").send({
      name: "Jasur",
      phone: "+998 91 777 88 99",
      storeName: "Chilonzor Zapchast",
      branchesCount: 2,
      plan: "Pro",
      note: "Sinab ko'rmoqchimiz",
    });
    expect(demoSubmitRes.status).toBe(200);
    expect(demoSubmitRes.body.success).toBe(true);
    const demoId = demoSubmitRes.body.request.id;

    const storeDemoForbidden = await request(app)
      .get("/api/stores/demo-requests")
      .set("Authorization", `Bearer ${token1}`);
    expect(storeDemoForbidden.status).toBe(403);

    const superDemoList = await request(app)
      .get("/api/stores/demo-requests")
      .set("Authorization", `Bearer ${superToken}`);
    expect(superDemoList.status).toBe(200);
    expect(superDemoList.body.requests.some((r) => r.id === demoId && r.status === "Yangi")).toBe(
      true,
    );

    const demoUpdate = await request(app)
      .put(`/api/stores/demo-requests/${demoId}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ status: "Bog'lanildi" });
    expect(demoUpdate.status).toBe(200);
    expect(demoUpdate.body.status).toBe("Bog'lanildi");

    // 22. Store list returns branch names and per-branch details for expandable tree view
    expect(Array.isArray(s1Res.body.branches)).toBe(true);
    expect(s1Res.body.branches).toContain("Asosiy ombor");

    const listStoresRes = await request(app)
      .get("/api/stores")
      .set("Authorization", `Bearer ${superToken}`);
    expect(listStoresRes.status).toBe(200);
    const listed1 = listStoresRes.body.find((x) => x.id === store1Id);
    expect(listed1).toBeTruthy();
    expect(Array.isArray(listed1.branches)).toBe(true);
    expect(Array.isArray(listed1.branchDetails)).toBe(true);
    expect(listed1.branchDetails.some((b) => b.name === "Asosiy ombor")).toBe(true);

    // 23. Grace period access for late payers + payment statuses & billingMonth schedule
    const expireStoreRes = await request(app)
      .put(`/api/stores/${store1Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ expiresAt: "2020-01-01" });
    expect(expireStoreRes.status).toBe(200);

    const blockedLoginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" });
    expect(blockedLoginRes.status).toBe(403);

    const grantGraceRes = await request(app)
      .post(`/api/stores/${store1Id}/grace`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ days: 5, graceNote: "25-sanagacha va'da berdi" });
    expect(grantGraceRes.status).toBe(200);
    expect(grantGraceRes.body.graceUntil).toBeTruthy();

    const graceLoginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "sergeli_admin", password: "newpass99" });
    expect(graceLoginRes.status).toBe(200);
    expect(graceLoginRes.body.user.storeGraceUntil).toBeTruthy();

    const graceProductsRes = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${graceLoginRes.body.token}`);
    expect(graceProductsRes.status).toBe(200);

    const pendingPayRes = await request(app)
      .post(`/api/stores/${store1Id}/payments`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        amount: 350000,
        months: 1,
        plan: "Pro",
        billingMonth: "2026-12",
        status: "Kutilmoqda",
        note: "Hisob-faktura yuborildi",
      });
    expect(pendingPayRes.status).toBe(200);
    expect(pendingPayRes.body.payment.status).toBe("Kutilmoqda");
    expect(pendingPayRes.body.payment.billingMonth).toBe("2026-12");
    expect(pendingPayRes.body.store.graceUntil).toBeTruthy();

    const markPaidRes = await request(app)
      .put(`/api/stores/payments/${pendingPayRes.body.payment.id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ status: "To'langan", extendSubscription: true });
    expect(markPaidRes.status).toBe(200);
    expect(markPaidRes.body.payment.status).toBe("To'langan");
    expect(markPaidRes.body.store.graceUntil).toBeNull();

    // 24. SuperAdmin team management (scoped permissions) & 3-day SaaS expiry Telegram reminders
    const addHelperRes = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Sardor Helper",
        email: "sardor_super",
        password: "pass1234",
        role: "SuperAdmin",
        permissions: ["saas:dashboard", "saas:stores"],
        active: true,
      });
    expect(addHelperRes.status).toBe(200);
    expect(addHelperRes.body.role).toBe("SuperAdmin");
    expect(addHelperRes.body.permissions).toEqual(["saas:dashboard", "saas:stores"]);

    const listSuperRes = await request(app)
      .get("/api/users/superadmins")
      .set("Authorization", `Bearer ${superToken}`);
    expect(listSuperRes.status).toBe(200);
    expect(listSuperRes.body.some((u) => u.email === "sardor_super")).toBe(true);

    const helperLoginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "sardor_super", password: "pass1234" });
    expect(helperLoginRes.status).toBe(200);
    expect(helperLoginRes.body.user.permissions).toEqual(["saas:dashboard", "saas:stores"]);

    const blockedHelperSettings = await request(app)
      .get("/api/users/superadmins")
      .set("Authorization", `Bearer ${helperLoginRes.body.token}`);
    expect(blockedHelperSettings.status).toBe(403);

    const threeDaysMs = Date.now() + 5 * 3600000 + 3 * 86400000;
    const inThreeDays = new Date(threeDaysMs).toISOString().slice(0, 10);
    await request(app)
      .put(`/api/stores/${store2Id}`)
      .set("Authorization", `Bearer ${superToken}`)
      .send({ expiresAt: inThreeDays });

    const saveRemCfg = await request(app)
      .put("/api/stores/expiry-reminders")
      .set("Authorization", `Bearer ${superToken}`)
      .send({ enabled: true, days: 3 });
    expect(saveRemCfg.status).toBe(200);
    expect(saveRemCfg.body.enabled).toBe(true);
    expect(saveRemCfg.body.days).toBe(3);
    expect(saveRemCfg.body.stores.some((s) => s.storeId === store2Id && s.daysLeft === 3)).toBe(
      true,
    );

    const prevFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    }));
    try {
      const sendRemRes = await request(app)
        .post("/api/stores/expiry-reminders/send")
        .set("Authorization", `Bearer ${superToken}`)
        .send({});
      expect(sendRemRes.status).toBe(200);
      expect(sendRemRes.body.sentCount).toBeGreaterThanOrEqual(1);
      expect(sendRemRes.body.sent.some((s) => s.storeId === store2Id)).toBe(true);
    } finally {
      globalThis.fetch = prevFetch;
    }

    // 25. Construction businessType store creation seeds construction categories and persists businessType
    const constrStoreRes = await request(app)
      .post("/api/stores")
      .set("Authorization", `Bearer ${superToken}`)
      .send({
        name: "Qurilish Baza Pro",
        ownerName: "Jamshid",
        plan: "Pro",
        maxUsers: 15,
        businessType: "construction",
        adminName: "Jamshid Admin",
        adminEmail: "qurilish_admin",
        adminPassword: "pass_qurilish_1",
      });
    expect(constrStoreRes.status).toBe(200);
    const constrStoreId = constrStoreRes.body.id;
    expect(mockDb.store_settings[constrStoreId]?.businessType).toBe("construction");
    expect(mockDb.store_constants[constrStoreId]?.categories).toContain("Santexnika");
    expect(mockDb.store_constants[constrStoreId]?.categories).toContain("Mix va Samorezlar");

    const storesListRes = await request(app)
      .get("/api/stores")
      .set("Authorization", `Bearer ${superToken}`);
    expect(storesListRes.status).toBe(200);
    const listedConstr = storesListRes.body.find((s) => s.id === constrStoreId);
    expect(listedConstr?.businessType).toBe("construction");
  }, 30000);
});
