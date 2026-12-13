import express from "express";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../../lib/db.js";
import {
  validate,
  createAnnouncementSchema,
  updateAnnouncementSchema,
} from "../../lib/validators.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import { toFeAnnouncement } from "./helpers.js";

const router = express.Router();

async function resolveAnnouncementTarget(targetStoreId, localStores = []) {
  const cleanTargetId = targetStoreId && targetStoreId.trim() ? targetStoreId.trim() : null;
  let targetStoreName = "Barcha do'konlar";
  if (!cleanTargetId) return { cleanTargetId, targetStoreName };

  if (isSupabaseConfigured) {
    const { data: st } = await supabaseClient
      .from("stores")
      .select("name")
      .eq("id", cleanTargetId)
      .maybeSingle();
    if (st?.name) targetStoreName = st.name;
  } else {
    const st = localStores.find((s) => s.id === cleanTargetId);
    if (st?.name) targetStoreName = st.name;
  }

  return { cleanTargetId, targetStoreName };
}

// SAAS E'LONLAR
router.get("/announcements", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("saas_announcements")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          String(error.message || "").includes("saas_announcements")
        ) {
          return res.json({ announcements: [], tableMissing: true });
        }
        throw error;
      }
      return res.json({ announcements: (data || []).map(toFeAnnouncement) });
    }
    const db = readLocalDb();
    return res.json({ announcements: (db.saas_announcements || []).map(toFeAnnouncement) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post(
  "/announcements",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(createAnnouncementSchema),
  async (req, res) => {
    const { title, message, severity, targetStoreId, expiresAt, active } = req.body;
    const annId = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    try {
      if (isSupabaseConfigured) {
        const { cleanTargetId, targetStoreName } = await resolveAnnouncementTarget(targetStoreId);
        const { data, error } = await supabaseClient
          .from("saas_announcements")
          .insert([
            {
              id: annId,
              title: title.trim(),
              message: message.trim(),
              severity: severity || "info",
              target_store_id: cleanTargetId,
              target_store_name: targetStoreName,
              active: active !== false,
              expires_at: expiresAt?.trim() ? expiresAt.trim() : null,
              created_by: req.user?.name || "SuperAdmin",
            },
          ])
          .select()
          .single();
        if (error) throw error;
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "create_announcement",
          targetStoreId: cleanTargetId,
          targetStoreName,
          summary: `Yangi e'lon yuborildi: "${title.trim()}" (${targetStoreName})`,
        });
        return res.json(toFeAnnouncement(data));
      }

      const db = readLocalDb();
      if (!db.saas_announcements) db.saas_announcements = [];
      const { cleanTargetId, targetStoreName } = await resolveAnnouncementTarget(
        targetStoreId,
        db.stores || [],
      );
      const item = {
        id: annId,
        title: title.trim(),
        message: message.trim(),
        severity: severity || "info",
        targetStoreId: cleanTargetId,
        targetStoreName,
        active: active !== false,
        expiresAt: expiresAt?.trim() ? expiresAt.trim() : null,
        createdBy: req.user?.name || "SuperAdmin",
        createdAt: new Date().toISOString(),
      };
      db.saas_announcements.unshift(item);
      writeLocalDb(db);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "create_announcement",
        targetStoreId: cleanTargetId,
        targetStoreName,
        summary: `Yangi e'lon yuborildi: "${title.trim()}" (${targetStoreName})`,
      });
      return res.json(toFeAnnouncement(item));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.put(
  "/announcements/:annId",
  authenticateToken,
  requireRole("SuperAdmin"),
  validate(updateAnnouncementSchema),
  async (req, res) => {
    const { annId } = req.params;
    const body = req.body;
    try {
      if (isSupabaseConfigured) {
        const dbPatch = {};
        if (body.title !== undefined) dbPatch.title = body.title.trim();
        if (body.message !== undefined) dbPatch.message = body.message.trim();
        if (body.severity !== undefined) dbPatch.severity = body.severity;
        if (body.active !== undefined) dbPatch.active = body.active;
        if (body.expiresAt !== undefined) {
          dbPatch.expires_at = body.expiresAt?.trim() ? body.expiresAt.trim() : null;
        }
        if (body.targetStoreId !== undefined) {
          const { cleanTargetId, targetStoreName } = await resolveAnnouncementTarget(
            body.targetStoreId,
          );
          dbPatch.target_store_id = cleanTargetId;
          dbPatch.target_store_name = targetStoreName;
        }
        const { data, error } = await supabaseClient
          .from("saas_announcements")
          .update(dbPatch)
          .eq("id", annId)
          .select()
          .single();
        if (error) throw error;
        const mapped = toFeAnnouncement(data);
        await recordSaasAudit({
          actorId: req.user?.id,
          actorName: req.user?.name,
          action: "update_announcement",
          targetStoreId: mapped.targetStoreId,
          targetStoreName: mapped.targetStoreName,
          summary: `E'lon yangilandi: "${mapped.title}"`,
        });
        return res.json(mapped);
      }

      const db = readLocalDb();
      if (!db.saas_announcements) db.saas_announcements = [];
      const idx = db.saas_announcements.findIndex((a) => a.id === annId);
      if (idx === -1) return res.status(404).json({ error: "E'lon topilmadi" });

      const patch = { ...body };
      if (patch.title !== undefined) patch.title = patch.title.trim();
      if (patch.message !== undefined) patch.message = patch.message.trim();
      if (patch.expiresAt !== undefined) {
        patch.expiresAt = patch.expiresAt?.trim() ? patch.expiresAt.trim() : null;
      }
      if (patch.targetStoreId !== undefined) {
        const { cleanTargetId, targetStoreName } = await resolveAnnouncementTarget(
          patch.targetStoreId,
          db.stores || [],
        );
        patch.targetStoreId = cleanTargetId;
        patch.targetStoreName = targetStoreName;
      }
      db.saas_announcements[idx] = { ...db.saas_announcements[idx], ...patch };
      writeLocalDb(db);
      const mapped = toFeAnnouncement(db.saas_announcements[idx]);
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "update_announcement",
        targetStoreId: mapped.targetStoreId,
        targetStoreName: mapped.targetStoreName,
        summary: `E'lon yangilandi: "${mapped.title}"`,
      });
      return res.json(mapped);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/announcements/:annId",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    const { annId } = req.params;
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabaseClient.from("saas_announcements").delete().eq("id", annId);
        if (error) throw error;
      } else {
        const db = readLocalDb();
        db.saas_announcements = (db.saas_announcements || []).filter((a) => a.id !== annId);
        writeLocalDb(db);
      }
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "delete_announcement",
        summary: `E'lon o'chirildi (${annId})`,
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
