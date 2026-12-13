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
  updatedBy: "",
  updatedAt: null,
};

export function isPlatformTableMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return err.code === "42P01" || err.code === "PGRST205" || msg.includes("saas_platform_settings");
}

export function toFePlatformContact(row) {
  if (!row || typeof row !== "object") {
    return { ...DEFAULT_PLATFORM_CONTACT };
  }
  return {
    supportPhone: String(row.support_phone ?? row.supportPhone ?? "").trim(),
    supportTelegram: String(row.support_telegram ?? row.supportTelegram ?? "").trim(),
    workingHours: String(row.working_hours ?? row.workingHours ?? "").trim(),
    paymentCardNumber: String(row.payment_card_number ?? row.paymentCardNumber ?? "").trim(),
    paymentCardHolder: String(row.payment_card_holder ?? row.paymentCardHolder ?? "").trim(),
    paymentBankName: String(row.payment_bank_name ?? row.paymentBankName ?? "").trim(),
    paymentNote: String(row.payment_note ?? row.paymentNote ?? "").trim(),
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
  const normalized = toFePlatformContact({
    ...payload,
    updatedBy: actorName,
    updatedAt: new Date().toISOString(),
  });

  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("saas_platform_settings")
      .upsert(
        [
          {
            id: "default",
            support_phone: normalized.supportPhone,
            support_telegram: normalized.supportTelegram,
            working_hours: normalized.workingHours,
            payment_card_number: normalized.paymentCardNumber,
            payment_card_holder: normalized.paymentCardHolder,
            payment_bank_name: normalized.paymentBankName,
            payment_note: normalized.paymentNote,
            updated_by: normalized.updatedBy,
            updated_at: normalized.updatedAt,
          },
        ],
        { onConflict: "id" },
      )
      .select()
      .single();

    if (error) {
      if (isPlatformTableMissing(error)) {
        return { contact: normalized, tableMissing: true };
      }
      throw error;
    }

    const contact = toFePlatformContact(data);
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
