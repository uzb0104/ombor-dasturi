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
import usersRouter from "./users.js";
import auditRouter from "./audit.js";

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
  });
});
