import express from "express";
import bcrypt from "bcryptjs";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  clearCached,
} from "../../lib/db.js";
import {
  DEFAULT_STORE_CATEGORIES,
  CONSTRUCTION_STORE_CATEGORIES,
  GENERAL_STORE_CATEGORIES,
  DEFAULT_STORE_BRANCHES,
  toFeStore,
  toDbStore,
  clearStoreMetaCache,
  setLocalStoreConstants,
} from "../../lib/tenant.js";
import { validate, createStoreSchema, updateStoreSchema } from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { ensureDemoStoreSeeded } from "../../lib/demoStore.js";
import { getDefaultReceiptSubtitle } from "../settings.js";
import {
  assertUniqueCredentials,
  CredentialConflictError,
  recordIssuedCredentials,
} from "../../lib/credentialGuard.js";
import { buildStoreUpdateAudit } from "./helpers.js";
import tenantAccessRouter from "./tenantAccess.js";

const router = express.Router();

// DEMO DO'KON MA'LUMOTLARINI QAYTA TIKLASH (SUPER ADMIN)
router.post("/demo/reset", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  try {
    const result = await ensureDemoStoreSeeded({ reset: true });
    await recordSaasAudit({
      actorId: req.user.id,
      actorName: req.user.name,
      action: "demo_reset",
      targetStoreId: result.storeId,
      targetStoreName: "Demo Avto Zapchast",
      summary: "Demo do'kon namuna ma'lumotlari qayta tiklandi",
    });
    return res.json({ success: true, storeId: result.storeId });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// YANGI DO'KON VA UNING ADMININI YARATISH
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
    const businessType =
      body.businessType === "construction" || body.businessType === "general"
        ? body.businessType
        : "auto";
    const initialCategories =
      businessType === "construction"
        ? CONSTRUCTION_STORE_CATEGORIES
        : businessType === "general"
          ? GENERAL_STORE_CATEGORIES
          : DEFAULT_STORE_CATEGORIES;

    const newStore = {
      id: storeId,
      name: body.name.trim(),
      ownerName: (body.ownerName || body.adminName).trim(),
      phone: body.phone || "",
      address: body.address || "",
      active: body.active !== false,
      maxUsers: Number(body.maxUsers ?? 10),
      maxBranches: Number(body.maxBranches ?? 3),
      expiresAt: body.expiresAt || null,
      plan: body.plan || "Start",
      allowedModules: Array.isArray(body.allowedModules) ? body.allowedModules : null,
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
      await assertUniqueCredentials({
        email: adminEmail,
        password: body.adminPassword,
      });

      if (isSupabaseConfigured) {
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
        await recordIssuedCredentials({
          userId: newAdmin.id,
          email: adminEmail,
          passwordHash: adminPasswordHash,
        });

        await Promise.allSettled([
          supabaseClient
            .from("categories")
            .insert(initialCategories.map((name) => ({ store_id: storeId, name }))),
          supabaseClient
            .from("branches")
            .insert(DEFAULT_STORE_BRANCHES.map((name) => ({ store_id: storeId, name }))),
          supabaseClient.from("app_settings").upsert(
            [
              {
                id: storeId,
                store_id: storeId,
                usd_rate: 12835,
                usd_rate_mode: "cbu",
                receipt_template: {
                  headerSubtitle: getDefaultReceiptSubtitle(businessType),
                  _simpleMode: newStore.plan === "Mini",
                  _businessType: businessType,
                },
              },
            ],
            { onConflict: "id" },
          ),
        ]);

        await clearStoreMetaCache(storeId);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_store",
          targetStoreId: storeId,
          targetStoreName: newStore.name,
          summary: `Yangi do'kon yaratildi: "${newStore.name}" (Tarif: ${newStore.plan})`,
        });
        const branchDetails = DEFAULT_STORE_BRANCHES.map((name, idx) => ({
          name,
          usersCount: idx === 0 ? 1 : 0,
          salesCount: 0,
          totalSalesAmount: 0,
        }));
        return res.json({
          ...toFeStore(createdStore),
          usersCount: 1,
          branchesCount: DEFAULT_STORE_BRANCHES.length,
          branches: [...DEFAULT_STORE_BRANCHES],
          branchDetails,
          productsCount: 0,
          salesCount: 0,
          totalSalesAmount: 0,
        });
      }

      const db = readLocalDb();
      if (!db.stores) db.stores = [];
      if (!db.app_users) db.app_users = [];

      db.stores.unshift(newStore);
      db.app_users.unshift(newAdmin);
      setLocalStoreConstants(db, "categories", storeId, [...initialCategories]);
      setLocalStoreConstants(db, "branches", storeId, [...DEFAULT_STORE_BRANCHES]);
      setLocalStoreConstants(db, "vehicle_brands", storeId, []);
      setLocalStoreConstants(db, "incoming_categories", storeId, []);
      if (!db.store_settings) db.store_settings = {};
      db.store_settings[storeId] = {
        usdRate: 12835,
        usdRateMode: "cbu",
        cbuRate: null,
        simpleMode: newStore.plan === "Mini",
        businessType,
        receiptTemplate: {
          headerSubtitle: getDefaultReceiptSubtitle(businessType),
        },
      };

      writeLocalDb(db);
      await recordIssuedCredentials({
        userId: newAdmin.id,
        email: adminEmail,
        passwordHash: adminPasswordHash,
      });
      await clearStoreMetaCache(storeId);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "create_store",
        targetStoreId: storeId,
        targetStoreName: newStore.name,
        summary: `Yangi do'kon yaratildi: "${newStore.name}" (Tarif: ${newStore.plan})`,
      });
      const branchDetails = DEFAULT_STORE_BRANCHES.map((name, idx) => ({
        name,
        usersCount: idx === 0 ? 1 : 0,
        salesCount: 0,
        totalSalesAmount: 0,
      }));
      return res.json({
        ...newStore,
        usersCount: 1,
        branchesCount: DEFAULT_STORE_BRANCHES.length,
        branches: [...DEFAULT_STORE_BRANCHES],
        branchDetails,
        productsCount: 0,
        salesCount: 0,
        totalSalesAmount: 0,
      });
    } catch (error) {
      if (error instanceof CredentialConflictError || error?.status === 409) {
        return res.status(409).json({ error: error.message });
      }
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KONNI YANGILASH / BLOKLASH / OBUNANI UZAYTIRISH
router.put(
  "/:id",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateStoreSchema),
  async (req, res) => {
    const { id } = req.params;
    const { businessType: nextBusinessType, ...storeUpdates } = req.body;
    const updates = storeUpdates;
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("stores")
          .update(toDbStore(updates))
          .eq("id", id)
          .select()
          .single();
        if (error) throw error;
        if (nextBusinessType) {
          try {
            const { data: curSettings } = await supabaseClient
              .from("app_settings")
              .select("receipt_template")
              .eq("id", id)
              .maybeSingle();
            const curTpl =
              curSettings?.receipt_template && typeof curSettings.receipt_template === "object"
                ? curSettings.receipt_template
                : {};
            await supabaseClient.from("app_settings").upsert(
              [
                {
                  id,
                  store_id: id,
                  receipt_template: {
                    ...curTpl,
                    headerSubtitle: getDefaultReceiptSubtitle(nextBusinessType),
                    _businessType: nextBusinessType,
                  },
                },
              ],
              { onConflict: "id" },
            );
          } catch {
            // ignore missing app_settings
          }
          await clearCached(storeCacheKey(id, "settings"));
        }
        await clearStoreMetaCache(id);
        const feStore = {
          ...toFeStore(data),
          ...(nextBusinessType ? { businessType: nextBusinessType } : {}),
        };
        const audit = buildStoreUpdateAudit(updates, feStore);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          ...audit,
          targetStoreId: id,
          targetStoreName: feStore.name,
        });
        return res.json(feStore);
      }

      const db = readLocalDb();
      if (!db.stores) db.stores = [];
      const idx = db.stores.findIndex((s) => s.id === id);
      if (idx === -1) return res.status(404).json({ error: "Do'kon topilmadi" });
      db.stores[idx] = { ...db.stores[idx], ...updates };
      if (nextBusinessType) {
        if (!db.store_settings) db.store_settings = {};
        db.store_settings[id] = {
          ...(db.store_settings[id] || { usdRate: 12835, usdRateMode: "cbu", cbuRate: null }),
          businessType: nextBusinessType,
          receiptTemplate: {
            ...(db.store_settings[id]?.receiptTemplate || {}),
            headerSubtitle: getDefaultReceiptSubtitle(nextBusinessType),
          },
        };
        await clearCached(storeCacheKey(id, "settings"));
      }
      writeLocalDb(db);
      await clearStoreMetaCache(id);
      const feStore = {
        ...toFeStore(db.stores[idx]),
        ...(nextBusinessType ? { businessType: nextBusinessType } : {}),
      };
      const audit = buildStoreUpdateAudit(updates, feStore);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        ...audit,
        targetStoreId: id,
        targetStoreName: feStore.name,
      });
      return res.json(feStore);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.use("/", tenantAccessRouter);

export default router;
