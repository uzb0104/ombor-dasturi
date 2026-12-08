import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
} from "../lib/db.js";
import { DEFAULT_STORE_ID, getStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, settingsSchema } from "../lib/validators.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();
const DEFAULT_SETTINGS = {
  usdRate: 12835,
  usdRateMode: "cbu",
  cbuRate: null,
};

function normalizeSettings(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SETTINGS };
  const usdRate = Number(raw.usdRate ?? raw.usd_rate);
  const mode = raw.usdRateMode ?? raw.usd_rate_mode;
  const cbuRateRaw = raw.cbuRate ?? raw.cbu_rate;
  return {
    usdRate: Number.isFinite(usdRate) && usdRate > 0 ? usdRate : DEFAULT_SETTINGS.usdRate,
    usdRateMode: mode === "manual" || mode === "cbu" ? mode : DEFAULT_SETTINGS.usdRateMode,
    cbuRate:
      cbuRateRaw !== undefined && cbuRateRaw !== null && Number(cbuRateRaw) > 0
        ? Number(cbuRateRaw)
        : null,
  };
}

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "settings");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabaseClient
          .from("app_settings")
          .select("usd_rate, usd_rate_mode, cbu_rate")
          .eq("id", storeId)
          .maybeSingle();

        if (!error && data) {
          const mapped = normalizeSettings(data);
          await setCached(cacheKey, mapped);
          return res.json(mapped);
        }
      } catch {
        // Fallback to local db if app_settings table is not yet created
      }
    }

    const db = readLocalDb();
    const rawSettings =
      db.store_settings?.[storeId] || (storeId === DEFAULT_STORE_ID ? db.settings : null);
    const result = normalizeSettings(rawSettings);
    await setCached(cacheKey, result);
    return res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put(
  "/",
  authenticateToken,
  requireRole("Admin"),
  validate(settingsSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    try {
      const db = readLocalDb();
      const rawCurrent =
        db.store_settings?.[storeId] || (storeId === DEFAULT_STORE_ID ? db.settings : null);
      const current = normalizeSettings(rawCurrent);
      const next = normalizeSettings({
        ...current,
        ...req.body,
      });

      if (isSupabaseConfigured) {
        try {
          const { data, error } = await supabaseClient
            .from("app_settings")
            .upsert(
              [
                {
                  id: storeId,
                  store_id: storeId,
                  usd_rate: next.usdRate,
                  usd_rate_mode: next.usdRateMode,
                  cbu_rate: next.cbuRate,
                  updated_at: new Date().toISOString(),
                },
              ],
              { onConflict: "id" },
            )
            .select("usd_rate, usd_rate_mode, cbu_rate")
            .single();

          if (!error && data) {
            const mapped = normalizeSettings(data);
            await clearCached(storeCacheKey(storeId, "settings"));
            return res.json(mapped);
          }
        } catch {
          // Fallback to local db if app_settings table is not yet created
        }
      }

      if (!db.store_settings) db.store_settings = {};
      db.store_settings[storeId] = next;
      if (storeId === DEFAULT_STORE_ID) {
        db.settings = next;
      }
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "settings"));
      return res.json(next);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
