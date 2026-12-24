import {
  clearCached,
  isSupabaseConfigured,
  readLocalDb,
  supabaseClient,
  writeLocalDb,
} from "../lib/db.js";
import { DEFAULT_STORE_ID, storeCacheKey } from "../lib/tenant.js";
import { isReceiptColMissing } from "../routes/settings.js";

function pruneOrders(orders) {
  const list = Array.isArray(orders) ? orders : [];
  const reserved = list.filter((o) => o?.status === "Band qilingan");
  const history = list.filter((o) => o?.status !== "Band qilingan").slice(0, 100);
  return [...reserved, ...history].slice(0, 200);
}

export async function listCustomerOrders(storeId) {
  const db = readLocalDb();
  const localSettings =
    db.store_settings?.[storeId] || (storeId === DEFAULT_STORE_ID ? db.settings : null);
  let orders = Array.isArray(localSettings?.customerOrders) ? localSettings.customerOrders : [];

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient
        .from("app_settings")
        .select("receipt_template")
        .eq("id", storeId)
        .maybeSingle();
      if (!error && Array.isArray(data?.receipt_template?._customerOrders)) {
        orders = data.receipt_template._customerOrders;
      }
    } catch {
      // ignore fallback to local
    }
  }
  return orders;
}

export async function persistCustomerOrders(storeId, orders) {
  const nextOrders = pruneOrders(orders);
  const db = readLocalDb();
  if (!db.store_settings) db.store_settings = {};
  const existingLocal =
    db.store_settings[storeId] || (storeId === DEFAULT_STORE_ID ? db.settings : null) || {};
  const updatedLocal = { ...existingLocal, customerOrders: nextOrders };
  db.store_settings[storeId] = updatedLocal;
  if (storeId === DEFAULT_STORE_ID) {
    db.settings = updatedLocal;
  }
  writeLocalDb(db);

  if (isSupabaseConfigured) {
    try {
      const { data } = await supabaseClient
        .from("app_settings")
        .select("*")
        .eq("id", storeId)
        .maybeSingle();
      const currentTpl =
        data?.receipt_template && typeof data.receipt_template === "object"
          ? data.receipt_template
          : existingLocal.receiptTemplate || {};
      const payload = {
        id: storeId,
        store_id: storeId,
        usd_rate: data?.usd_rate || existingLocal.usdRate || 12835,
        usd_rate_mode: data?.usd_rate_mode || existingLocal.usdRateMode || "cbu",
        cbu_rate: data?.cbu_rate ?? existingLocal.cbuRate ?? null,
        receipt_template: {
          ...currentTpl,
          _customerOrders: nextOrders,
        },
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabaseClient
        .from("app_settings")
        .upsert([payload], { onConflict: "id" });
      if (error && !isReceiptColMissing(error)) {
        console.warn("Supabase customerOrders save error:", error.message);
      }
    } catch {
      // ignore fallback
    }
  }

  await clearCached(storeCacheKey(storeId, "settings"));
  return nextOrders;
}
