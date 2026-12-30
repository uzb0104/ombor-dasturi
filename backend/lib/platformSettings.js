import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
} from "./db.js";

const CACHE_KEY = "saas:platform_contact";

const VALID_EFFECTS = new Set(["none", "snow", "petals", "confetti", "stars", "hearts"]);
const VALID_TONES = new Set(["gold", "emerald", "blue", "rose", "amber"]);
const VALID_SPEEDS = new Set(["slow", "normal", "fast"]);
const VALID_DENSITIES = new Set(["light", "medium"]);
const VALID_SCOPES = new Set(["public", "all"]);

export const DEFAULT_HOLIDAY_CONFIG = {
  tickerEnabled: false,
  tickerBadge: "",
  tickerSticker: "❄️",
  tickerTextUz: "",
  tickerTextRu: "",
  tickerLink: "",
  tickerTone: "emerald",
  tickerSpeed: "normal",
  effect: "snow",
  effectDensity: "light",
  scope: "all",
};

function sanitizeHolidayLink(raw) {
  const val = String(raw ?? "")
    .trim()
    .slice(0, 260);
  if (!val) return "";
  if (val.startsWith("#") || val.startsWith("/") || /^https?:\/\//i.test(val)) {
    return val;
  }
  return "";
}

export function normalizeHolidayConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const tone = String(src.tickerTone ?? "emerald");
  const speed = String(src.tickerSpeed ?? "normal");
  const effect = String(src.effect ?? "snow");
  const density = String(src.effectDensity ?? "light");
  const scope = String(src.scope ?? "all");
  return {
    tickerEnabled: Boolean(src.tickerEnabled),
    tickerBadge: String(src.tickerBadge ?? "")
      .trim()
      .slice(0, 32),
    tickerSticker: String(src.tickerSticker ?? "❄️")
      .trim()
      .slice(0, 16),
    tickerTextUz: String(src.tickerTextUz ?? "")
      .trim()
      .slice(0, 320),
    tickerTextRu: String(src.tickerTextRu ?? "")
      .trim()
      .slice(0, 320),
    tickerLink: sanitizeHolidayLink(src.tickerLink),
    tickerTone: VALID_TONES.has(tone) ? tone : "emerald",
    tickerSpeed: VALID_SPEEDS.has(speed) ? speed : "normal",
    effect: VALID_EFFECTS.has(effect) ? effect : "snow",
    effectDensity: VALID_DENSITIES.has(density) ? density : "light",
    scope: VALID_SCOPES.has(scope) ? scope : "all",
  };
}

function parseHolidayJson(rawText) {
  if (!rawText || typeof rawText !== "string") return { ...DEFAULT_HOLIDAY_CONFIG };
  try {
    return normalizeHolidayConfig(JSON.parse(rawText));
  } catch {
    return { ...DEFAULT_HOLIDAY_CONFIG };
  }
}

export const DEFAULT_PLATFORM_CONTACT = {
  supportPhone: "",
  supportTelegram: "",
  workingHours: "",
  paymentCardNumber: "",
  paymentCardHolder: "",
  paymentBankName: "",
  paymentNote: "",
  expiryReminderEnabled: true,
  expiryReminderDays: 3,
  holidayConfig: { ...DEFAULT_HOLIDAY_CONFIG },
  updatedBy: "",
  updatedAt: null,
};

export function isPlatformTableMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return err.code === "42P01" || err.code === "PGRST205" || msg.includes("saas_platform_settings");
}

function isReminderColMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    msg.includes("expiry_reminder_enabled") ||
    msg.includes("expiry_reminder_days")
  );
}

export function toFePlatformContact(row) {
  if (!row || typeof row !== "object") {
    return { ...DEFAULT_PLATFORM_CONTACT };
  }
  const rawDays = Number(row.expiry_reminder_days ?? row.expiryReminderDays ?? 3);
  const rawHoliday = row.holiday_config ?? row.holidayConfig;
  return {
    supportPhone: String(row.support_phone ?? row.supportPhone ?? "").trim(),
    supportTelegram: String(row.support_telegram ?? row.supportTelegram ?? "").trim(),
    workingHours: String(row.working_hours ?? row.workingHours ?? "").trim(),
    paymentCardNumber: String(row.payment_card_number ?? row.paymentCardNumber ?? "").trim(),
    paymentCardHolder: String(row.payment_card_holder ?? row.paymentCardHolder ?? "").trim(),
    paymentBankName: String(row.payment_bank_name ?? row.paymentBankName ?? "").trim(),
    paymentNote: String(row.payment_note ?? row.paymentNote ?? "").trim(),
    expiryReminderEnabled: (row.expiry_reminder_enabled ?? row.expiryReminderEnabled) !== false,
    expiryReminderDays:
      Number.isFinite(rawDays) && rawDays >= 1 ? Math.min(30, Math.round(rawDays)) : 3,
    holidayConfig: normalizeHolidayConfig(rawHoliday),
    updatedBy: String(row.updated_by ?? row.updatedBy ?? "").trim(),
    updatedAt: row.updated_at ?? row.updatedAt ?? null,
  };
}

export async function getPlatformContact() {
  const cached = await getCached(CACHE_KEY);
  if (cached) {
    return { contact: toFePlatformContact(cached), tableMissing: false };
  }

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient
        .from("saas_platform_settings")
        .select("*")
        .in("id", ["default", "festive"]);

      if (error) {
        if (isPlatformTableMissing(error)) {
          return { contact: { ...DEFAULT_PLATFORM_CONTACT }, tableMissing: true };
        }
        throw error;
      }

      const rows = Array.isArray(data) ? data : data ? [data] : [];
      const defaultRow =
        rows.find((r) => r.id === "default") || rows.find((r) => r.id !== "festive") || null;
      const festiveRow = rows.find((r) => r.id === "festive") || null;
      const contact = toFePlatformContact({
        ...(defaultRow || {}),
        holidayConfig: festiveRow
          ? parseHolidayJson(festiveRow.payment_note)
          : DEFAULT_HOLIDAY_CONFIG,
      });
      await setCached(CACHE_KEY, contact);
      return { contact, tableMissing: false };
    } catch (error) {
      if (isPlatformTableMissing(error)) {
        return { contact: { ...DEFAULT_PLATFORM_CONTACT }, tableMissing: true };
      }
      return { contact: { ...DEFAULT_PLATFORM_CONTACT }, tableMissing: false };
    }
  }

  const db = readLocalDb();
  const contact = toFePlatformContact(db.saas_platform_settings);
  await setCached(CACHE_KEY, contact);
  return { contact, tableMissing: false };
}

export async function savePlatformContact(payload, actorName = "SuperAdmin") {
  const { contact: current } = await getPlatformContact();
  const cleanPayload = Object.fromEntries(
    Object.entries(payload && typeof payload === "object" ? payload : {}).filter(
      ([, v]) => v !== undefined,
    ),
  );
  const hasHolidayUpdate = Object.prototype.hasOwnProperty.call(cleanPayload, "holidayConfig");
  const nextHoliday = hasHolidayUpdate
    ? normalizeHolidayConfig({ ...current.holidayConfig, ...cleanPayload.holidayConfig })
    : normalizeHolidayConfig(current.holidayConfig);
  const now = new Date().toISOString();
  const normalized = toFePlatformContact({
    ...current,
    ...cleanPayload,
    holidayConfig: nextHoliday,
    updatedBy: actorName,
    updatedAt: now,
  });

  if (isSupabaseConfigured) {
    const dbRow = {
      id: "default",
      support_phone: normalized.supportPhone,
      support_telegram: normalized.supportTelegram,
      working_hours: normalized.workingHours,
      payment_card_number: normalized.paymentCardNumber,
      payment_card_holder: normalized.paymentCardHolder,
      payment_bank_name: normalized.paymentBankName,
      payment_note: normalized.paymentNote,
      expiry_reminder_enabled: normalized.expiryReminderEnabled,
      expiry_reminder_days: normalized.expiryReminderDays,
      updated_by: normalized.updatedBy,
      updated_at: normalized.updatedAt,
    };
    let { data, error } = await supabaseClient
      .from("saas_platform_settings")
      .upsert([dbRow], { onConflict: "id" })
      .select()
      .single();

    if (error && isReminderColMissing(error)) {
      delete dbRow.expiry_reminder_enabled;
      delete dbRow.expiry_reminder_days;
      const retry = await supabaseClient
        .from("saas_platform_settings")
        .upsert([dbRow], { onConflict: "id" })
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (isPlatformTableMissing(error)) {
        return { contact: normalized, tableMissing: true };
      }
      throw error;
    }

    if (hasHolidayUpdate) {
      const { error: festiveErr } = await supabaseClient.from("saas_platform_settings").upsert(
        [
          {
            id: "festive",
            payment_note: JSON.stringify(nextHoliday),
            updated_by: normalized.updatedBy,
            updated_at: normalized.updatedAt,
          },
        ],
        { onConflict: "id" },
      );
      if (festiveErr) {
        if (isPlatformTableMissing(festiveErr)) {
          return { contact: normalized, tableMissing: true };
        }
        throw festiveErr;
      }
    }

    const contact = toFePlatformContact({ ...normalized, ...data, holidayConfig: nextHoliday });
    await clearCached(CACHE_KEY);
    await setCached(CACHE_KEY, contact);
    return { contact, tableMissing: false };
  }

  const db = readLocalDb();
  db.saas_platform_settings = normalized;
  writeLocalDb(db);
  await clearCached(CACHE_KEY);
  await setCached(CACHE_KEY, normalized);
  return { contact: normalized, tableMissing: false };
}
