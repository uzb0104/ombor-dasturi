import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../lib/db.js";
import {
  DEFAULT_STORE_ID,
  getStoreById,
  isStoreExpired,
  belongsToStore,
  getLocalStoreConstants,
} from "../lib/tenant.js";
import { validate, createTicketSchema, demoRequestSchema } from "../lib/validators.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { getSaasPlans, toFeTicket } from "../lib/saasPlans.js";
import { getPlatformContact, DEFAULT_PLATFORM_CONTACT } from "../lib/platformSettings.js";
import { createDemoRequest } from "../lib/demoRequests.js";

const router = express.Router();

// DO'KON FOYDALANUVCHILARI UCHUN FAOL E'LONLAR
router.get("/announcements", authenticateToken, async (req, res) => {
  if (req.user.role === "SuperAdmin") {
    return res.json([]);
  }
  const storeId = req.user.storeId || DEFAULT_STORE_ID;
  try {
    let rows = [];
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("saas_announcements")
        .select("*")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (error) return res.json([]);
      rows = (data || []).map((a) => ({
        id: a.id,
        title: a.title,
        message: a.message,
        severity: a.severity || "info",
        targetStoreId: a.target_store_id ?? null,
        targetStoreName: a.target_store_name ?? "Barcha do'konlar",
        active: a.active !== false,
        expiresAt: a.expires_at ?? null,
        createdBy: a.created_by ?? "",
        createdAt: a.created_at ?? new Date().toISOString(),
      }));
    } else {
      const db = readLocalDb();
      rows = (db.saas_announcements || []).filter((a) => a.active !== false);
    }

    const activeList = rows.filter((a) => {
      if (a.targetStoreId && a.targetStoreId !== storeId) return false;
      if (a.expiresAt && isStoreExpired({ expiresAt: a.expiresAt })) return false;
      return true;
    });
    return res.json(activeList);
  } catch {
    return res.json([]);
  }
});

// DO'KON ADMINI VA LANDING UCHUN MAVJUD TARIFLAR
router.get("/plans", async (_req, res) => {
  try {
    const { plans } = await getSaasPlans();
    return res.json(plans);
  } catch {
    return res.json([]);
  }
});

// VEB-SAYTDAN DEMO / ULANISH ARIZASI YUBORISH (OCHIQ)
router.post("/demo-request", authLimiter, validate(demoRequestSchema), async (req, res) => {
  try {
    const created = await createDemoRequest(req.body);
    return res.json({ success: true, request: created });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PLATFORMA ALOQA VA OBUNA TO'LOV REKVIZITLARI
router.get("/platform-contact", async (_req, res) => {
  try {
    const { contact } = await getPlatformContact();
    return res.json(contact);
  } catch {
    return res.json({ ...DEFAULT_PLATFORM_CONTACT });
  }
});

// DO'KON ADMININING O'Z MUROJAATLARI RO'YXATI
router.get("/tickets", authenticateToken, requireRole("Admin"), async (req, res) => {
  if (req.user.role === "SuperAdmin") return res.json([]);
  const storeId = req.user.storeId || DEFAULT_STORE_ID;
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("saas_tickets")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          String(error.message || "").includes("saas_tickets")
        ) {
          return res.json([]);
        }
        throw error;
      }
      return res.json((data || []).map(toFeTicket));
    }
    const db = readLocalDb();
    const rows = (db.saas_tickets || [])
      .filter((x) => (x.storeId || x.store_id) === storeId)
      .map(toFeTicket)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DO'KON ADMINI TOMONIDAN SUPER ADMINGA YANGI MUROJAAT YUBORISH
router.post(
  "/tickets",
  authenticateToken,
  requireRole("Admin"),
  validate(createTicketSchema),
  async (req, res) => {
    if (req.user.role === "SuperAdmin") {
      return res.status(400).json({ error: "SuperAdmin bu yerdan murojaat yubora olmaydi" });
    }
    const storeId = req.user.storeId || DEFAULT_STORE_ID;
    const { category, subject, message } = req.body;
    const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const store = await getStoreById(storeId).catch(() => null);
      const storeName = store?.name || req.user.storeName || "Do'kon";
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("saas_tickets")
          .insert([
            {
              id: ticketId,
              store_id: storeId,
              store_name: storeName,
              user_id: req.user.id,
              user_name: req.user.name,
              category: category || "Savol",
              subject: subject.trim(),
              message: message.trim(),
              status: "Kutilmoqda",
            },
          ])
          .select()
          .single();
        if (error) throw error;
        return res.json(toFeTicket(data));
      }
      const db = readLocalDb();
      if (!db.saas_tickets) db.saas_tickets = [];
      const ticket = {
        id: ticketId,
        storeId,
        storeName,
        userId: req.user.id,
        userName: req.user.name,
        category: category || "Savol",
        subject: subject.trim(),
        message: message.trim(),
        status: "Kutilmoqda",
        adminReply: "",
        repliedBy: "",
        repliedAt: null,
        createdAt: new Date().toISOString(),
      };
      db.saas_tickets.unshift(ticket);
      writeLocalDb(db);
      return res.json(toFeTicket(ticket));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// JAMOATCHILIK (PUBLIC) STATISTIKALARI
router.get("/public-stats", async (_req, res) => {
  try {
    let productsCount = 0;
    let customersCount = 0;
    let vehicleBrandsCount = 0;

    if (isSupabaseConfigured) {
      try {
        const [prodRes, custRes, brandRes] = await Promise.all([
          supabaseClient
            .from("products")
            .select("id", { count: "exact", head: true })
            .eq("store_id", DEFAULT_STORE_ID),
          supabaseClient
            .from("customers")
            .select("id", { count: "exact", head: true })
            .eq("store_id", DEFAULT_STORE_ID),
          supabaseClient
            .from("vehicle_brands")
            .select("name", { count: "exact", head: true })
            .eq("store_id", DEFAULT_STORE_ID),
        ]);

        if (!prodRes.error && !custRes.error && !brandRes.error) {
          productsCount = prodRes.count || 0;
          customersCount = custRes.count || 0;
          vehicleBrandsCount = brandRes.count || 0;
        }
      } catch (supabaseError) {
        console.warn(
          "⚠️ Supabase public-stats xatosi, mahalliy DB ga qaytilmoqda:",
          supabaseError.message,
        );
      }
    }

    if (productsCount === 0 && customersCount === 0 && vehicleBrandsCount === 0) {
      const db = readLocalDb();
      productsCount = (db.products || []).filter((p) => belongsToStore(p, DEFAULT_STORE_ID)).length;
      customersCount = (db.customers || []).filter((c) =>
        belongsToStore(c, DEFAULT_STORE_ID),
      ).length;
      vehicleBrandsCount = getLocalStoreConstants(
        db,
        "vehicle_brands",
        DEFAULT_STORE_ID,
        db.vehicle_brands || [],
      ).length;
    }

    res.json({
      products: productsCount,
      customers: customersCount,
      vehicleBrands: vehicleBrandsCount,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
