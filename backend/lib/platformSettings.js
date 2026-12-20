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
    updatedBy: String(row.updated_by ?? row.updatedBy ?? "").trim(),
    updatedAt: row.updated_at ?? row.updatedAt ?? null,
  };
}

export async function getPlatformContact() {
  const cached = await getCached(CACHE_KEY);
  if (cached) {
    return { contact: cached, tableMissing: false };
  }

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient
        .from("saas_platform_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle();

      if (error) {
        if (isPlatformTableMissing(error)) {
          return { contact: { ...DEFAULT_PLATFORM_CONTACT }, tableMissing: true };
        }
        throw error;
      }

      const contact = toFePlatformContact(data);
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
  const normalized = toFePlatformContact({
    ...current,
    ...payload,
    updatedBy: actorName,
    updatedAt: new Date().toISOString(),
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

    const contact = toFePlatformContact({ ...normalized, ...data });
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
