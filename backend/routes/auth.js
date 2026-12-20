import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../lib/db.js";
import {
  DEFAULT_STORE_ID,
  getStoreById,
  isStoreExpired,
  isStoreInGrace,
  belongsToStore,
  getLocalStoreConstants,
} from "../lib/tenant.js";
import { validate, loginSchema, createTicketSchema, demoRequestSchema } from "../lib/validators.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { recordSaasAudit } from "../lib/saasAudit.js";
import { getSaasPlans, toFeTicket } from "../lib/saasPlans.js";
import { getPlatformContact, DEFAULT_PLATFORM_CONTACT } from "../lib/platformSettings.js";
import { createDemoRequest } from "../lib/demoRequests.js";
import { DEMO_EMAIL, DEMO_USER_ID, ensureDemoStoreSeeded } from "../lib/demoStore.js";
import { escapeTgHtml, notifyStoreAlert } from "../lib/telegram.js";

function notifyStoreLoginAlert(loggedUser) {
  try {
    if (!loggedUser || loggedUser.role === "SuperAdmin" || !loggedUser.storeId) return;
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tashkent",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
        .formatToParts(new Date())
        .map((p) => [p.type, p.value]),
    );
    const hour = Number(parts.hour ?? 12);
    const isAfterHours = hour >= 21 || hour < 8;
    const isBranchOrStaff = Boolean(loggedUser.branch) || loggedUser.role !== "Admin";
    const stamp = `${parts.day}.${parts.month}.${parts.year} ${parts.hour}:${parts.minute}`;
    const branchLabel = loggedUser.branch || "Bosh do'kon";
    const header = isAfterHours
      ? "🌙 <b>Ish vaqtidan tashqari tizimga kirish!</b>"
      : "🔐 <b>Tizimga kirildi</b>";
    const lines = [
      header,
      `👤 Xodim: <b>${escapeTgHtml(loggedUser.name || loggedUser.email || "Xodim")}</b> (${escapeTgHtml(loggedUser.role)})`,
      `🏢 Filial: <b>${escapeTgHtml(branchLabel)}</b>`,
      `🕒 Vaqt (Toshkent): <b>${stamp}</b>`,
    ];
    void notifyStoreAlert(loggedUser.storeId, "operation", lines.join("\n"), {
      forceBranchActivity: isAfterHours || isBranchOrStaff,
    });
  } catch {
    // Login alert never blocks authentication
  }
}

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;

async function buildAuthSessionResponse(user) {
  let storeId = null;
  let storeName = "SaaS Boshqaruvi";
  let storeExpiresAt = null;
  let storeGraceUntil = null;
  let storeAllowedModules = null;

  if (user.role !== "SuperAdmin") {
    storeId = user.store_id || user.storeId || DEFAULT_STORE_ID;
    const store = await getStoreById(storeId);
    if (!store) {
      return { status: 403, error: "Do'kon topilmadi yoki o'chirilgan" };
    }
    if (!store.active) {
      return {
        status: 403,
        error: "Do'kon faoliyati vaqtincha to'xtatilgan. Administratorga murojaat qiling.",
      };
    }
    if (isStoreExpired(store)) {
      return {
        status: 403,
        error: "Do'kon obuna muddati tugagan. Administratorga murojaat qiling.",
      };
    }
    storeName = store.name;
    storeExpiresAt = store.expiresAt || null;
    storeGraceUntil = isStoreInGrace(store) ? store.graceUntil : null;
    storeAllowedModules = store.allowedModules ?? null;
  } else {
    await recordSaasAudit({
      actorId: user.id,
      actorName: user.name,
      action: "login",
      summary: `${user.name} Super Admin paneliga kirdi`,
    });
  }

  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: user.permissions || [],
    storeId,
    storeName,
    storeExpiresAt,
    storeGraceUntil,
    storeAllowedModules,
    branch: user.role === "SuperAdmin" ? null : user.branch || null,
  };

  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "8h" });
  return { status: 200, data: { token, user: payload } };
}

// TIZIMGA KIRISH (LOGIN)
router.post("/login", authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const loginId = email.trim().toLowerCase();

  try {
    if (loginId === DEMO_EMAIL) {
      await ensureDemoStoreSeeded().catch(() => undefined);
    }
    let user = null;

    if (isSupabaseConfigured) {
      const { data } = await supabaseClient
        .from("app_users")
        .select("*")
        .ilike("email", loginId)
        .eq("active", true)
        .maybeSingle();

      if (data) user = data;
    } else {
      const db = readLocalDb();
      user = (db.app_users || []).find((u) => u.email.trim().toLowerCase() === loginId && u.active);
    }

    if (!user) {
      return res.status(400).json({ error: "Email yoki parol noto'g'ri" });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({ error: "Email yoki parol noto'g'ri" });
    }

    const session = await buildAuthSessionResponse(user);
    if (session.error) return res.status(session.status).json({ error: session.error });
    notifyStoreLoginAlert(session.data.user);
    res.json(session.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 1 BOSISHDA JONLI DEMO DO'KONGA KIRISH (OCHIQ)
router.post("/demo-login", authLimiter, async (_req, res) => {
  try {
    await ensureDemoStoreSeeded();
    let user = null;
    if (isSupabaseConfigured) {
      const { data } = await supabaseClient
        .from("app_users")
        .select("*")
        .eq("id", DEMO_USER_ID)
        .eq("active", true)
        .maybeSingle();
      user = data;
    } else {
      const db = readLocalDb();
      user = (db.app_users || []).find((u) => u.id === DEMO_USER_ID && u.active);
    }

    if (!user) {
      return res.status(404).json({ error: "Demo akkaunt topilmadi" });
    }

    const session = await buildAuthSessionResponse(user);
    if (session.error) return res.status(session.status).json({ error: session.error });
    return res.json(session.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// JORIY SESSIYA USERINI OLISH
router.get("/me", authenticateToken, async (req, res) => {
  if (req.user.role === "SuperAdmin") {
    return res.json({ user: req.user });
  }
  const storeId = req.user.storeId || DEFAULT_STORE_ID;
  const store = await getStoreById(storeId).catch(() => null);
  res.json({
    user: {
      ...req.user,
      storeId,
      storeName: store?.name || req.user.storeName || "Do'kon",
      storeExpiresAt: store?.expiresAt ?? req.user.storeExpiresAt ?? null,
      storeAllowedModules: store?.allowedModules ?? req.user.storeAllowedModules ?? null,
      branch: req.user.branch || null,
    },
  });
});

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
      if (error) {
        return res.json([]);
      }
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

// PLATFORMA ALOQA VA OBUNA TO'LOV REKVIZITLARI (BARCHA DO'KONLAR VA LOGIN UCHUN)
router.get("/platform-contact", async (_req, res) => {
  try {
    const { contact } = await getPlatformContact();
    return res.json(contact);
  } catch {
    return res.json({ ...DEFAULT_PLATFORM_CONTACT });
  }
});

// DO'KON ADMININING O'Z MUROJAATLARI RO'YXATI (FAQAT SHU DO'KON UCHUN)
router.get("/tickets", authenticateToken, requireRole("Admin"), async (req, res) => {
  if (req.user.role === "SuperAdmin") {
    return res.json([]);
  }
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
    } else {
      const db = readLocalDb();
      const rows = (db.saas_tickets || [])
        .filter((x) => (x.storeId || x.store_id) === storeId)
        .map(toFeTicket)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      return res.json(rows);
    }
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
      } else {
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
      }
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
