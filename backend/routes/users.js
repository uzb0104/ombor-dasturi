import express from "express";
import bcrypt from "bcryptjs";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
} from "../lib/db.js";
import {
  getStoreId,
  belongsToStore,
  storeCacheKey,
  getStoreById,
  DEFAULT_STORE_ID,
} from "../lib/tenant.js";
import { validate, userSchema } from "../lib/validators.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

function toFeUser(u) {
  if (!u) return null;
  const { password, ...rest } = u;
  return {
    ...rest,
    storeId: u.role === "SuperAdmin" ? null : u.store_id || u.storeId || DEFAULT_STORE_ID,
  };
}

router.get("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "users");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      let query = supabaseClient
        .from("app_users")
        .select("id, name, email, role, permissions, active, store_id")
        .eq("store_id", storeId)
        .neq("role", "SuperAdmin")
        .order("created_at", { ascending: false });
      const { data, error } = await query;
      if (error) throw error;
      const mapped = (data || []).map(toFeUser);
      await setCached(cacheKey, mapped);
      res.json(mapped);
    } else {
      const db = readLocalDb();
      const filtered = (db.app_users || [])
        .filter((u) => u.role !== "SuperAdmin" && belongsToStore(u, storeId))
        .map(toFeUser);
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requireRole("Admin"),
  validate(userSchema),
  async (req, res) => {
    if (req.body.role === "SuperAdmin" && req.user.role !== "SuperAdmin") {
      return res.status(403).json({ error: "SuperAdmin yaratish taqiqlangan" });
    }
    const storeId = getStoreId(req);
    const u = {
      ...req.body,
      id: req.body.id || `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      email: req.body.email.trim().toLowerCase(),
      storeId: req.body.role === "SuperAdmin" ? null : storeId,
    };
    if (!u.password) return res.status(400).json({ error: "Yangi foydalanuvchi paroli majburiy" });
    u.password = bcrypt.hashSync(u.password, 10);

    try {
      // Check store maxUsers limit
      if (u.role !== "SuperAdmin") {
        const store = await getStoreById(storeId);
        if (store && store.maxUsers > 0) {
          let currentCount = 0;
          if (isSupabaseConfigured) {
            const { count } = await supabaseClient
              .from("app_users")
              .select("id", { count: "exact", head: true })
              .eq("store_id", storeId)
              .neq("role", "SuperAdmin");
            currentCount = count || 0;
          } else {
            const db = readLocalDb();
            currentCount = (db.app_users || []).filter(
              (x) => x.role !== "SuperAdmin" && belongsToStore(x, storeId),
            ).length;
          }
          if (currentCount >= store.maxUsers) {
            return res.status(403).json({
              error: `Xodimlar limiti to'lgan (maksimum ${store.maxUsers} ta). Tarifni oshirish uchun administratorga murojaat qiling.`,
            });
          }
        }
      }

      if (isSupabaseConfigured) {
        const { data: dup } = await supabaseClient
          .from("app_users")
          .select("id")
          .ilike("email", u.email)
          .maybeSingle();
        if (dup) return res.status(409).json({ error: "Bu login allaqachon mavjud" });

        const dbRow = {
          id: u.id,
          name: u.name,
          email: u.email,
          password: u.password,
          role: u.role,
          permissions: u.permissions,
          active: u.active,
          store_id: u.storeId,
        };
        const { data, error } = await supabaseClient
          .from("app_users")
          .insert([dbRow])
          .select("id, name, email, role, permissions, active, store_id")
          .single();
        if (error) throw error;
        await clearCached(storeCacheKey(storeId, "users"));
        res.json(toFeUser(data));
      } else {
        const db = readLocalDb();
        if (!db.app_users) db.app_users = [];
        if (db.app_users.some((x) => x.email.trim().toLowerCase() === u.email)) {
          return res.status(409).json({ error: "Bu login allaqachon mavjud" });
        }
        db.app_users.unshift(u);
        writeLocalDb(db);
        await clearCached(storeCacheKey(storeId, "users"));
        res.json(toFeUser(u));
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.put("/:id", authenticateToken, validate(userSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const updates = { ...req.body };
  const storeId = getStoreId(req);

  if (typeof updates.email === "string") {
    updates.email = updates.email.trim().toLowerCase();
  }

  if (req.user.role !== "SuperAdmin" && req.user.role !== "Admin" && req.user.id !== id) {
    return res.status(403).json({ error: "Faqat o'zingizning profilingizni o'zgartira olasiz" });
  }
  if (req.user.role !== "SuperAdmin" && updates.role === "SuperAdmin") {
    return res.status(403).json({ error: "SuperAdmin roliga o'zgartirish taqiqlangan" });
  }
  if (req.user.role !== "SuperAdmin" && req.user.role !== "Admin") {
    delete updates.role;
    delete updates.permissions;
    delete updates.active;
  }
  delete updates.storeId;

  try {
    // Verify target user belongs to caller's store (for Admin)
    if (req.user.role !== "SuperAdmin") {
      if (isSupabaseConfigured) {
        const { data: target } = await supabaseClient
          .from("app_users")
          .select("id, role, store_id")
          .eq("id", id)
          .maybeSingle();
        if (
          !target ||
          target.role === "SuperAdmin" ||
          (target.store_id || DEFAULT_STORE_ID) !== storeId
        ) {
          return res.status(403).json({ error: "Bu foydalanuvchini o'zgartirish ruxsati yo'q" });
        }
      } else {
        const db = readLocalDb();
        const target = (db.app_users || []).find((x) => x.id === id);
        if (!target || target.role === "SuperAdmin" || !belongsToStore(target, storeId)) {
          return res.status(403).json({ error: "Bu foydalanuvchini o'zgartirish ruxsati yo'q" });
        }
      }
    }

    if (updates.email) {
      if (isSupabaseConfigured) {
        const { data: dup } = await supabaseClient
          .from("app_users")
          .select("id")
          .ilike("email", updates.email)
          .neq("id", id)
          .maybeSingle();
        if (dup) return res.status(409).json({ error: "Bu login allaqachon mavjud" });
      } else {
        const db = readLocalDb();
        if (
          (db.app_users || []).some(
            (x) => x.id !== id && x.email.trim().toLowerCase() === updates.email,
          )
        ) {
          return res.status(409).json({ error: "Bu login allaqachon mavjud" });
        }
      }
    }

    // Parolni yangilash xavfsizlik tekshiruvi (Eski parolni so'rash)
    if (updates.password) {
      if (req.user.role !== "SuperAdmin" && req.user.role !== "Admin") {
        const oldPassword = req.body.oldPassword;
        if (!oldPassword) {
          return res
            .status(400)
            .json({ error: "Parolni o'zgartirish uchun eski parolni kiritish shart" });
        }

        let existingUser = null;
        if (isSupabaseConfigured) {
          const { data } = await supabaseClient
            .from("app_users")
            .select("password")
            .eq("id", id)
            .single();
          if (data) existingUser = data;
        } else {
          const db = readLocalDb();
          existingUser = (db.app_users || []).find((x) => x.id === id);
        }

        if (!existingUser || !bcrypt.compareSync(oldPassword, existingUser.password)) {
          return res.status(400).json({ error: "Eski parol noto'g'ri kiritildi" });
        }
      }

      updates.password = bcrypt.hashSync(updates.password, 10);
    }

    delete updates.oldPassword;

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("app_users")
        .update(updates)
        .eq("id", id)
        .select("id, name, email, role, permissions, active, store_id")
        .single();
      if (error) throw error;
      await clearCached(storeCacheKey(data.store_id || storeId, "users"));
      res.json(toFeUser(data));
    } else {
      const db = readLocalDb();
      db.app_users = (db.app_users || []).map((x) => (x.id === id ? { ...x, ...updates } : x));
      writeLocalDb(db);
      const user = db.app_users.find((x) => x.id === id);
      await clearCached(storeCacheKey(user?.storeId || storeId, "users"));
      res.json(toFeUser(user));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", authenticateToken, requireRole("Admin"), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  if (id === req.user.id) {
    return res.status(400).json({ error: "O'zingizning hisobingizni o'chira olmaysiz" });
  }
  try {
    if (isSupabaseConfigured) {
      let query = supabaseClient.from("app_users").delete().eq("id", id).neq("role", "SuperAdmin");
      if (req.user.role !== "SuperAdmin") {
        query = query.eq("store_id", storeId);
      }
      const { error } = await query;
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "users"));
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const target = (db.app_users || []).find((x) => x.id === id);
      if (
        !target ||
        target.role === "SuperAdmin" ||
        (req.user.role !== "SuperAdmin" && !belongsToStore(target, storeId))
      ) {
        return res.status(403).json({ error: "Bu foydalanuvchini o'chirish ruxsati yo'q" });
      }
      db.app_users = (db.app_users || []).filter((x) => x.id !== id);
      writeLocalDb(db);
      await clearCached(storeCacheKey(target.storeId || storeId, "users"));
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
