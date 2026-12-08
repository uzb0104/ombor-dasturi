import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { isSupabaseConfigured, supabaseClient, readLocalDb } from "../lib/db.js";
import {
  DEFAULT_STORE_ID,
  getStoreById,
  isStoreExpired,
  belongsToStore,
  getLocalStoreConstants,
} from "../lib/tenant.js";
import { validate, loginSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;

// TIZIMGA KIRISH (LOGIN)
router.post("/login", authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const loginId = email.trim().toLowerCase();

  try {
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

    let storeId = null;
    let storeName = "SaaS Boshqaruvi";
    let storeExpiresAt = null;

    if (user.role !== "SuperAdmin") {
      storeId = user.store_id || user.storeId || DEFAULT_STORE_ID;
      const store = await getStoreById(storeId);
      if (!store) {
        return res.status(403).json({ error: "Do'kon topilmadi yoki o'chirilgan" });
      }
      if (!store.active) {
        return res.status(403).json({
          error: "Do'kon faoliyati vaqtincha to'xtatilgan. Administratorga murojaat qiling.",
        });
      }
      if (isStoreExpired(store)) {
        return res.status(403).json({
          error: "Do'kon obuna muddati tugagan. Administratorga murojaat qiling.",
        });
      }
      storeName = store.name;
      storeExpiresAt = store.expiresAt || null;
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
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "8h" });

    res.json({ token, user: payload });
  } catch (error) {
    res.status(500).json({ error: error.message });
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
    },
  });
});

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
