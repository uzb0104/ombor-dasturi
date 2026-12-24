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
  belongsToStore,
  storeCacheKey,
  toFeStore,
  toDbStore,
  clearStoreMetaCache,
} from "../../lib/tenant.js";
import { validate, grantStoreGraceSchema, updateStoreUserSchema } from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import {
  assertUniqueCredentials,
  CredentialConflictError,
  recordIssuedCredentials,
} from "../../lib/credentialGuard.js";
import { addDaysToTodayIso, isPaymentColMissing } from "./helpers.js";

const router = express.Router();

// KECHIKKAN DO'KONGA VAQTINCHALIK ISHLASHGA RUXSAT BERISH / BEKOR QILISH
router.post(
  "/:id/grace",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(grantStoreGraceSchema),
  async (req, res) => {
    const { id } = req.params;
    const { graceUntil: rawGraceUntil, days, graceNote } = req.body;
    const nextGraceUntil =
      rawGraceUntil === null
        ? null
        : typeof rawGraceUntil === "string" && rawGraceUntil.trim()
          ? rawGraceUntil.trim()
          : days && Number(days) > 0
            ? addDaysToTodayIso(days)
            : null;
    const nextNote = nextGraceUntil ? String(graceNote || "").trim() : "";

    try {
      if (isSupabaseConfigured) {
        const dbPatch = toDbStore({
          graceUntil: nextGraceUntil,
          graceNote: nextNote,
          ...(nextGraceUntil ? { active: true } : {}),
        });
        const { data, error } = await supabaseClient
          .from("stores")
          .update(dbPatch)
          .eq("id", id)
          .select()
          .single();
        if (error) {
          if (isPaymentColMissing(error)) {
            return res.status(400).json({
              error:
                "Supabase'da grace_until ustuni topilmadi. Avval backend/migrations/17_saas_payment_status_and_grace.sql ni ishga tushiring.",
            });
          }
          throw error;
        }
        await clearStoreMetaCache(id);
        const feStore = toFeStore(data);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: nextGraceUntil ? "grant_grace" : "revoke_grace",
          targetStoreId: id,
          targetStoreName: feStore.name,
          summary: nextGraceUntil
            ? `Kechikkan to'lov uchun imtiyozli ruxsat berildi: "${feStore.name}" (${nextGraceUntil} gacha)`
            : `Imtiyozli ruxsat bekor qilindi: "${feStore.name}"`,
        });
        return res.json(feStore);
      }

      const db = readLocalDb();
      if (!db.stores) db.stores = [];
      const idx = db.stores.findIndex((s) => s.id === id);
      if (idx === -1) return res.status(404).json({ error: "Do'kon topilmadi" });
      db.stores[idx] = {
        ...db.stores[idx],
        graceUntil: nextGraceUntil,
        graceNote: nextNote,
        ...(nextGraceUntil ? { active: true } : {}),
      };
      writeLocalDb(db);
      await clearStoreMetaCache(id);
      const feStore = toFeStore(db.stores[idx]);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: nextGraceUntil ? "grant_grace" : "revoke_grace",
        targetStoreId: id,
        targetStoreName: feStore.name,
        summary: nextGraceUntil
          ? `Kechikkan to'lov uchun imtiyozli ruxsat berildi: "${feStore.name}" (${nextGraceUntil} gacha)`
          : `Imtiyozli ruxsat bekor qilindi: "${feStore.name}"`,
      });
      return res.json(feStore);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DO'KON XODIMI PAROLINI TIKLASH YOKI FAOLLIGINI O'ZGARTIRISH
router.put(
  "/:storeId/users/:userId",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateStoreUserSchema),
  async (req, res) => {
    const { storeId, userId } = req.params;
    const { password, active } = req.body;
    const patch = {};
    if (password !== undefined) {
      patch.password = bcrypt.hashSync(password, 10);
    }
    if (active !== undefined) {
      patch.active = active;
    }

    try {
      if (password !== undefined) {
        await assertUniqueCredentials({ password, excludeUserId: userId });
      }

      if (isSupabaseConfigured) {
        const { data: existing, error: findErr } = await supabaseClient
          .from("app_users")
          .select("id, role, store_id")
          .eq("id", userId)
          .eq("store_id", storeId)
          .maybeSingle();
        if (findErr) throw findErr;
        if (!existing || existing.role === "SuperAdmin") {
          return res.status(404).json({ error: "Xodim topilmadi" });
        }

        const { data: updated, error: updErr } = await supabaseClient
          .from("app_users")
          .update(patch)
          .eq("id", userId)
          .eq("store_id", storeId)
          .select("id, name, email, role, active")
          .single();
        if (updErr) throw updErr;
        if (patch.password) {
          await recordIssuedCredentials({
            userId,
            email: updated.email,
            passwordHash: patch.password,
          });
        }
        await clearCached(storeCacheKey(storeId, "users"));
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: password !== undefined ? "reset_user_password" : "toggle_store_user",
          targetStoreId: storeId,
          summary:
            password !== undefined
              ? `Xodim paroli tiklandi: ${updated.name} (${updated.email})`
              : `Xodim holati o'zgartirildi: ${updated.name} -> ${updated.active !== false ? "Faol" : "Blok"}`,
        });
        return res.json({
          id: updated.id,
          name: updated.name,
          email: updated.email,
          role: updated.role,
          active: updated.active !== false,
        });
      }

      const db = readLocalDb();
      if (!db.app_users) db.app_users = [];
      const idx = db.app_users.findIndex(
        (u) => u.id === userId && u.role !== "SuperAdmin" && belongsToStore(u, storeId),
      );
      if (idx === -1) return res.status(404).json({ error: "Xodim topilmadi" });
      db.app_users[idx] = { ...db.app_users[idx], ...patch };
      writeLocalDb(db);
      const updated = db.app_users[idx];
      if (patch.password) {
        await recordIssuedCredentials({
          userId,
          email: updated.email,
          passwordHash: patch.password,
        });
      }
      await clearCached(storeCacheKey(storeId, "users"));
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: password !== undefined ? "reset_user_password" : "toggle_store_user",
        targetStoreId: storeId,
        summary:
          password !== undefined
            ? `Xodim paroli tiklandi: ${updated.name} (${updated.email})`
            : `Xodim holati o'zgartirildi: ${updated.name} -> ${updated.active !== false ? "Faol" : "Blok"}`,
      });
      return res.json({
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        active: updated.active !== false,
      });
    } catch (error) {
      if (error instanceof CredentialConflictError || error?.status === 409) {
        return res.status(409).json({ error: error.message });
      }
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
