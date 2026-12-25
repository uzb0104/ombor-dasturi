import express from "express";
import bcrypt from "bcryptjs";
import { isSupabaseConfigured, supabaseClient, readLocalDb } from "../lib/db.js";
import { DEFAULT_STORE_ID, getStoreById } from "../lib/tenant.js";
import { validate, loginSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { DEMO_EMAIL, DEMO_USER_ID, ensureDemoStoreSeeded } from "../lib/demoStore.js";
import { buildAuthSessionResponse, notifyStoreLoginAlert } from "../lib/authSession.js";
import authPortalRouter from "./authPortal.js";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;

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

    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(400).json({ error: "Email yoki parol noto'g'ri" });
    }

    const session = await buildAuthSessionResponse(user, JWT_SECRET);
    if (session.error) return res.status(session.status).json({ error: session.error });
    notifyStoreLoginAlert(session.data.user);
    return res.json(session.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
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

    const session = await buildAuthSessionResponse(user, JWT_SECRET);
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
  return res.json({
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

router.use("/", authPortalRouter);

export default router;
