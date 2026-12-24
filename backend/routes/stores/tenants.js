import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  fetchAllSupabaseRows,
} from "../../lib/db.js";
import {
  DEFAULT_STORE_BRANCHES,
  DEFAULT_STORE_ID,
  belongsToStore,
  getLocalStoreConstants,
  isStoreInGrace,
  toFeStore,
  clearStoreMetaCache,
} from "../../lib/tenant.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { isDemoStore } from "../../lib/demoStore.js";
import { toFePayment } from "./helpers.js";

const router = express.Router();

function buildStoreBranchDetails(branchNames, storeUsers, storeSales) {
  const uniqueNames = Array.from(
    new Set(
      (Array.isArray(branchNames) ? branchNames : [])
        .map((n) => String(n || "").trim())
        .filter(Boolean),
    ),
  );
  return uniqueNames.map((name) => {
    const branchUsers = storeUsers.filter((u) => (u.branch || "Asosiy ombor") === name);
    const branchSales = storeSales.filter((x) => (x.branch || "Asosiy ombor") === name);
    return {
      name,
      usersCount: branchUsers.length,
      salesCount: branchSales.length,
      totalSalesAmount: branchSales.reduce((acc, x) => acc + Number(x.total || 0), 0),
    };
  });
}

function paymentCoversMonth(payment, targetYm) {
  const status = payment.status || "To'langan";
  if (status === "Bekor qilingan") return false;
  const baseYm = String(
    payment.billing_month ?? payment.billingMonth ?? payment.paid_at ?? payment.paidAt ?? "",
  ).slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(baseYm)) return false;
  const span = Math.max(1, Number(payment.months ?? 1));
  const [y, m] = baseYm.split("-").map(Number);
  const [ty, tm] = targetYm.split("-").map(Number);
  const diff = (ty - y) * 12 + (tm - m);
  return diff >= 0 && diff < span;
}

function resolveMonthPaymentStatus(payments, targetYm) {
  const matching = payments.filter((p) => paymentCoversMonth(p, targetYm));
  if (matching.some((p) => (p.status || "To'langan") === "To'langan")) return "To'langan";
  if (matching.some((p) => p.status === "Qisman")) return "Qisman";
  if (matching.some((p) => p.status === "Kutilmoqda")) return "Kutilmoqda";
  return "To'lanmagan";
}

function normalizeStoreBusinessType(value) {
  return value === "construction" || value === "general" ? value : "auto";
}

function buildEnrichedStore({
  store,
  storeUsers,
  storeProductsCount,
  storeSales,
  storePayments,
  branchNames,
  businessType,
  currentMonth,
}) {
  const feStore = toFeStore(store);
  const sortedSales = [...storeSales].sort((a, b) =>
    String(b.date || "").localeCompare(String(a.date || "")),
  );
  const sortedPayments = [...storePayments].sort((a, b) =>
    String(b.paid_at ?? b.paidAt ?? "").localeCompare(String(a.paid_at ?? a.paidAt ?? "")),
  );
  const monthPaymentStatus = resolveMonthPaymentStatus(sortedPayments, currentMonth);
  const paidThisMonth = monthPaymentStatus === "To'langan";
  const branchDetails = buildStoreBranchDetails(branchNames, storeUsers, storeSales);
  return {
    ...feStore,
    businessType: normalizeStoreBusinessType(businessType ?? feStore.businessType),
    inGrace: isStoreInGrace(feStore),
    monthPaymentStatus,
    usersCount: storeUsers.length,
    branchesCount: branchDetails.length,
    branches: branchDetails.map((b) => b.name),
    branchDetails,
    productsCount: storeProductsCount,
    salesCount: sortedSales.length,
    totalSalesAmount: sortedSales.reduce((acc, x) => acc + Number(x.total || 0), 0),
    lastSaleDate: sortedSales[0]?.date || null,
    paidThisMonth,
    lastPaymentDate: sortedPayments[0]?.paid_at ?? sortedPayments[0]?.paidAt ?? null,
    lastPaymentAmount:
      sortedPayments[0]?.amount !== undefined ? Number(sortedPayments[0].amount) : null,
  };
}

// BARCHA DO'KONLAR VA STATISTIKA (SUPER ADMIN)
router.get("/", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  const currentMonth = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 7);
  try {
    if (isSupabaseConfigured) {
      const [storesRes, usersRes, prodsRes, salesRes, payRes, branchesRes, settingsRes] =
        await Promise.all([
          fetchAllSupabaseRows((from, to) =>
            supabaseClient
              .from("stores")
              .select("*")
              .order("created_at", { ascending: false })
              .range(from, to),
          ),
          fetchAllSupabaseRows((from, to) =>
            supabaseClient.from("app_users").select("id, store_id, role, branch").range(from, to),
          ),
          fetchAllSupabaseRows((from, to) =>
            supabaseClient.from("products").select("id, store_id").range(from, to),
          ),
          fetchAllSupabaseRows((from, to) =>
            supabaseClient
              .from("sales")
              .select("id, store_id, total, date, branch")
              .range(from, to),
          ),
          fetchAllSupabaseRows((from, to) =>
            supabaseClient
              .from("saas_payments")
              .select("*")
              .order("paid_at", { ascending: false })
              .range(from, to),
          ),
          fetchAllSupabaseRows((from, to) =>
            supabaseClient.from("branches").select("store_id, name").range(from, to),
          ),
          fetchAllSupabaseRows((from, to) =>
            supabaseClient
              .from("app_settings")
              .select("store_id, receipt_template")
              .range(from, to),
          ),
        ]);
      if (storesRes.error) throw storesRes.error;

      const users = usersRes.data || [];
      const prods = prodsRes.data || [];
      const sales = salesRes.data || [];
      const payments = !payRes.error && Array.isArray(payRes.data) ? payRes.data : [];
      const branches =
        !branchesRes.error && Array.isArray(branchesRes.data) ? branchesRes.data : [];
      const settingsMap = new Map();
      if (!settingsRes.error && Array.isArray(settingsRes.data)) {
        for (const row of settingsRes.data) {
          const sid = row.store_id || DEFAULT_STORE_ID;
          settingsMap.set(sid, row.receipt_template?._businessType);
        }
      }

      const enriched = (storesRes.data || []).map((s) => {
        const sid = s.id;
        return buildEnrichedStore({
          store: s,
          storeUsers: users.filter(
            (u) => u.role !== "SuperAdmin" && (u.store_id || DEFAULT_STORE_ID) === sid,
          ),
          storeProductsCount: prods.filter((p) => (p.store_id || DEFAULT_STORE_ID) === sid).length,
          storeSales: sales.filter((x) => (x.store_id || DEFAULT_STORE_ID) === sid),
          storePayments: payments.filter((p) => (p.store_id || DEFAULT_STORE_ID) === sid),
          branchNames: branches
            .filter((b) => (b.store_id || DEFAULT_STORE_ID) === sid)
            .map((b) => b.name),
          businessType: settingsMap.get(sid),
          currentMonth,
        });
      });

      return res.json(enriched);
    }

    const db = readLocalDb();
    const stores = Array.isArray(db.stores) ? db.stores : [];
    const users = db.app_users || [];
    const prods = db.products || [];
    const sales = db.sales || [];
    const payments = (db.saas_payments || []).map(toFePayment);

    const enriched = stores.map((s) => {
      const sid = s.id;
      return buildEnrichedStore({
        store: s,
        storeUsers: users.filter((u) => u.role !== "SuperAdmin" && belongsToStore(u, sid)),
        storeProductsCount: prods.filter((p) => belongsToStore(p, sid)).length,
        storeSales: sales.filter((x) => belongsToStore(x, sid)),
        storePayments: payments.filter((p) => p.storeId === sid),
        branchNames: getLocalStoreConstants(db, "branches", sid, DEFAULT_STORE_BRANCHES),
        businessType: db.store_settings?.[sid]?.businessType,
        currentMonth,
      });
    });

    return res.json(enriched);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DO'KON BATAFSIL MA'LUMOTLARI VA XODIMLARI
router.get("/:id/details", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { id } = req.params;
  try {
    if (isSupabaseConfigured) {
      const [storeRes, usersRes, prodsRes, salesRes, branchesRes, settingsRes] = await Promise.all([
        supabaseClient.from("stores").select("*").eq("id", id).maybeSingle(),
        supabaseClient
          .from("app_users")
          .select("id, name, email, role, active, store_id, branch")
          .eq("store_id", id)
          .neq("role", "SuperAdmin")
          .order("name", { ascending: true }),
        supabaseClient.from("products").select("id").eq("store_id", id),
        supabaseClient
          .from("sales")
          .select("id, total, date")
          .eq("store_id", id)
          .order("date", { ascending: false }),
        supabaseClient.from("branches").select("name").eq("store_id", id),
        supabaseClient
          .from("app_settings")
          .select("receipt_template")
          .eq("store_id", id)
          .maybeSingle(),
      ]);
      if (storeRes.error) throw storeRes.error;
      if (!storeRes.data) return res.status(404).json({ error: "Do'kon topilmadi" });

      const users = (usersRes.data || []).map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        active: u.active !== false,
        branch: u.branch || null,
      }));
      const sales = salesRes.data || [];
      const branches = (branchesRes.data || []).map((b) => b.name);

      return res.json({
        ...toFeStore(storeRes.data),
        businessType: normalizeStoreBusinessType(settingsRes.data?.receipt_template?._businessType),
        usersCount: users.length,
        branchesCount: branches.length,
        branches,
        productsCount: (prodsRes.data || []).length,
        salesCount: sales.length,
        totalSalesAmount: sales.reduce((acc, x) => acc + Number(x.total || 0), 0),
        lastSaleDate: sales[0]?.date || null,
        users,
      });
    }

    const db = readLocalDb();
    const found = (db.stores || []).find((s) => s.id === id);
    if (!found) return res.status(404).json({ error: "Do'kon topilmadi" });

    const users = (db.app_users || [])
      .filter((u) => u.role !== "SuperAdmin" && belongsToStore(u, id))
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        active: u.active !== false,
        branch: u.branch || null,
      }));
    const prods = (db.products || []).filter((p) => belongsToStore(p, id));
    const branches = getLocalStoreConstants(db, "branches", id, DEFAULT_STORE_BRANCHES);
    const sales = (db.sales || [])
      .filter((x) => belongsToStore(x, id))
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    return res.json({
      ...toFeStore(found),
      businessType: normalizeStoreBusinessType(db.store_settings?.[id]?.businessType),
      usersCount: users.length,
      branchesCount: branches.length,
      branches,
      productsCount: prods.length,
      salesCount: sales.length,
      totalSalesAmount: sales.reduce((acc, x) => acc + Number(x.total || 0), 0),
      lastSaleDate: sales[0]?.date || null,
      users,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DO'KONNI O'CHIRISH
router.delete("/:id", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { id } = req.params;
  if (id === DEFAULT_STORE_ID) {
    return res.status(400).json({ error: "Asosiy do'konni o'chirib bo'lmaydi" });
  }
  if (isDemoStore(id)) {
    return res.status(400).json({ error: "Umumiy Demo do'konni o'chirib bo'lmaydi" });
  }
  try {
    if (isSupabaseConfigured) {
      const tables = [
        "telegram_logs",
        "telegram_configs",
        "sale_returns",
        "stock_transfers",
        "saas_tickets",
        "saas_payments",
        "audit_logs",
        "debt_payments",
        "used_batteries",
        "incoming",
        "expenses",
        "sales",
        "products",
        "customers",
        "suppliers",
        "employees",
        "app_users",
        "categories",
        "vehicle_brands",
        "branches",
        "incoming_categories",
        "app_settings",
      ];
      for (const tbl of tables) {
        await supabaseClient.from(tbl).delete().eq("store_id", id);
      }
      const { error } = await supabaseClient.from("stores").delete().eq("id", id);
      if (error) throw error;
      await clearStoreMetaCache(id);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "delete_store",
        targetStoreId: id,
        summary: `Do'kon butunlay o'chirildi (${id})`,
      });
      return res.json({ success: true });
    }

    const db = readLocalDb();
    const target = (db.stores || []).find((s) => s.id === id);
    db.stores = (db.stores || []).filter((s) => s.id !== id);
    const listKeys = [
      "telegram_logs",
      "sale_returns",
      "stock_transfers",
      "saas_tickets",
      "saas_payments",
      "app_users",
      "products",
      "customers",
      "suppliers",
      "employees",
      "sales",
      "expenses",
      "incoming",
      "debt_payments",
      "audit_logs",
      "price_history",
      "used_batteries",
    ];
    for (const k of listKeys) {
      if (Array.isArray(db[k])) {
        db[k] = db[k].filter((x) => x.storeId !== id);
      }
    }
    if (db.store_constants) delete db.store_constants[id];
    if (db.store_settings) delete db.store_settings[id];
    if (db.telegram_configs) delete db.telegram_configs[id];
    writeLocalDb(db);
    await clearStoreMetaCache(id);
    await recordSaasAudit({
      actorId: req.user?.id,
      actorName: req.user?.name,
      action: "delete_store",
      targetStoreId: id,
      targetStoreName: target?.name || "",
      summary: `Do'kon butunlay o'chirildi: ${target?.name || id}`,
    });
    return res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
