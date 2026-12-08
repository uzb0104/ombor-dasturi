import express from "express";
import bcrypt from "bcryptjs";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../lib/db.js";
import {
  DEFAULT_STORE_ID,
  DEFAULT_STORE_CATEGORIES,
  DEFAULT_STORE_BRANCHES,
  belongsToStore,
  toFeStore,
  toDbStore,
  clearStoreMetaCache,
  setLocalStoreConstants,
} from "../lib/tenant.js";
import { validate, createStoreSchema, updateStoreSchema } from "../lib/validators.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

// BARCHA DO'KONLAR VA STATISTIKA (SUPER ADMIN)
router.get("/", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    if (isSupabaseConfigured) {
      const [storesRes, usersRes, prodsRes, salesRes] = await Promise.all([
        supabaseClient.from("stores").select("*").order("created_at", { ascending: false }),
        supabaseClient.from("app_users").select("id, store_id, role"),
        supabaseClient.from("products").select("id, store_id"),
        supabaseClient.from("sales").select("id, store_id, total"),
      ]);
      if (storesRes.error) throw storesRes.error;

      const users = usersRes.data || [];
      const prods = prodsRes.data || [];
      const sales = salesRes.data || [];

      const enriched = (storesRes.data || []).map((s) => {
        const sid = s.id;
        const storeSales = sales.filter((x) => (x.store_id || DEFAULT_STORE_ID) === sid);
        return {
          ...toFeStore(s),
          usersCount: users.filter(
            (u) => u.role !== "SuperAdmin" && (u.store_id || DEFAULT_STORE_ID) === sid,
          ).length,
          productsCount: prods.filter((p) => (p.store_id || DEFAULT_STORE_ID) === sid).length,
          salesCount: storeSales.length,
          totalSalesAmount: storeSales.reduce((acc, x) => acc + Number(x.total || 0), 0),
        };
      });

      return res.json(enriched);
    } else {
      const db = readLocalDb();
      const stores = Array.isArray(db.stores) ? db.stores : [];
      const users = db.app_users || [];
      const prods = db.products || [];
      const sales = db.sales || [];

      const enriched = stores.map((s) => {
        const sid = s.id;
        const storeSales = sales.filter((x) => belongsToStore(x, sid));
        return {
          ...toFeStore(s),
          usersCount: users.filter((u) => u.role !== "SuperAdmin" && belongsToStore(u, sid)).length,
          productsCount: prods.filter((p) => belongsToStore(p, sid)).length,
          salesCount: storeSales.length,
          totalSalesAmount: storeSales.reduce((acc, x) => acc + Number(x.total || 0), 0),
        };
      });

      return res.json(enriched);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// YANGI DO'KON VA UNING ADMININI YARATISH (SUPER ADMIN)
router.post(
  "/",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(createStoreSchema),
  async (req, res) => {
    const body = req.body;
    const storeId = body.id || `store_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const adminEmail = body.adminEmail.trim().toLowerCase();
    const adminPasswordHash = bcrypt.hashSync(body.adminPassword, 10);

    const newStore = {
      id: storeId,
      name: body.name.trim(),
      ownerName: (body.ownerName || body.adminName).trim(),
      phone: body.phone || "",
      address: body.address || "",
      active: body.active !== false,
      maxUsers: Number(body.maxUsers ?? 10),
      expiresAt: body.expiresAt || null,
      plan: body.plan || "Start",
      note: body.note || "",
      createdAt: new Date().toISOString(),
    };

    const newAdmin = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: body.adminName.trim(),
      email: adminEmail,
      password: adminPasswordHash,
      role: "Admin",
      permissions: [],
      active: true,
      storeId,
    };

    try {
      if (isSupabaseConfigured) {
        const { data: dupUser } = await supabaseClient
          .from("app_users")
          .select("id")
          .ilike("email", adminEmail)
          .maybeSingle();
        if (dupUser) {
          return res.status(409).json({ error: "Bu admin logini tizimda allaqachon mavjud" });
        }

        const { data: createdStore, error: storeErr } = await supabaseClient
          .from("stores")
          .insert([toDbStore(newStore)])
          .select()
          .single();
        if (storeErr) throw storeErr;

        const { error: userErr } = await supabaseClient.from("app_users").insert([
          {
            id: newAdmin.id,
            name: newAdmin.name,
            email: newAdmin.email,
            password: newAdmin.password,
            role: newAdmin.role,
            permissions: newAdmin.permissions,
            active: newAdmin.active,
            store_id: storeId,
          },
        ]);
        if (userErr) {
          await supabaseClient.from("stores").delete().eq("id", storeId);
          throw userErr;
        }

        // Seed default categories and branches for the new store
        await Promise.allSettled([
          supabaseClient
            .from("categories")
            .insert(DEFAULT_STORE_CATEGORIES.map((name) => ({ store_id: storeId, name }))),
          supabaseClient
            .from("branches")
            .insert(DEFAULT_STORE_BRANCHES.map((name) => ({ store_id: storeId, name }))),
          supabaseClient
            .from("app_settings")
            .upsert([{ id: storeId, store_id: storeId, usd_rate: 12835, usd_rate_mode: "cbu" }], {
              onConflict: "id",
            }),
        ]);

        await clearStoreMetaCache(storeId);
        return res.json({
          ...toFeStore(createdStore),
          usersCount: 1,
          productsCount: 0,
          salesCount: 0,
          totalSalesAmount: 0,
        });
      } else {
        const db = readLocalDb();
        if (!db.stores) db.stores = [];
        if (!db.app_users) db.app_users = [];

        if (db.app_users.some((u) => u.email.trim().toLowerCase() === adminEmail)) {
          return res.status(409).json({ error: "Bu admin logini tizimda allaqachon mavjud" });
        }

        db.stores.unshift(newStore);
        db.app_users.unshift(newAdmin);
        setLocalStoreConstants(db, "categories", storeId, [...DEFAULT_STORE_CATEGORIES]);
        setLocalStoreConstants(db, "branches", storeId, [...DEFAULT_STORE_BRANCHES]);
        setLocalStoreConstants(db, "vehicle_brands", storeId, []);
        setLocalStoreConstants(db, "incoming_categories", storeId, []);
        if (!db.store_settings) db.store_settings = {};
        db.store_settings[storeId] = { usdRate: 12835, usdRateMode: "cbu", cbuRate: null };

        writeLocalDb(db);
        await clearStoreMetaCache(storeId);
        return res.json({
          ...newStore,
          usersCount: 1,
          productsCount: 0,
          salesCount: 0,
          totalSalesAmount: 0,
        });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KONNI YANGILASH / BLOKLASH / OBUNANI UZAYTIRISH (SUPER ADMIN)
router.put(
  "/:id",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateStoreSchema),
  async (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("stores")
          .update(toDbStore(updates))
          .eq("id", id)
          .select()
          .single();
        if (error) throw error;
        await clearStoreMetaCache(id);
        return res.json(toFeStore(data));
      } else {
        const db = readLocalDb();
        if (!db.stores) db.stores = [];
        const idx = db.stores.findIndex((s) => s.id === id);
        if (idx === -1) return res.status(404).json({ error: "Do'kon topilmadi" });
        db.stores[idx] = { ...db.stores[idx], ...updates };
        writeLocalDb(db);
        await clearStoreMetaCache(id);
        return res.json(toFeStore(db.stores[idx]));
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KONNI O'CHIRISH (SUPER ADMIN)
router.delete("/:id", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { id } = req.params;
  if (id === DEFAULT_STORE_ID) {
    return res.status(400).json({ error: "Asosiy do'konni o'chirib bo'lmaydi" });
  }
  try {
    if (isSupabaseConfigured) {
      const tables = [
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
      return res.json({ success: true });
    } else {
      const db = readLocalDb();
      db.stores = (db.stores || []).filter((s) => s.id !== id);
      const listKeys = [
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
      writeLocalDb(db);
      await clearStoreMetaCache(id);
      return res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
