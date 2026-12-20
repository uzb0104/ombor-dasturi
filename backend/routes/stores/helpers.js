import { supabaseClient } from "../../lib/db.js";
import { toFeStore, toDbStore, clearStoreMetaCache } from "../../lib/tenant.js";

export function toFeAnnouncement(a) {
  if (!a) return null;
  return {
    id: a.id,
    title: a.title,
    message: a.message,
    severity: a.severity || "info",
    targetStoreId: a.target_store_id ?? a.targetStoreId ?? null,
    targetStoreName: a.target_store_name ?? a.targetStoreName ?? "Barcha do'konlar",
    active: a.active !== false,
    expiresAt: a.expires_at ?? a.expiresAt ?? null,
    createdBy: a.created_by ?? a.createdBy ?? "",
    createdAt: a.created_at ?? a.createdAt ?? new Date().toISOString(),
  };
}

export function toFePayment(p) {
  if (!p) return null;
  const paidAt = p.paid_at ?? p.paidAt ?? "";
  const billingMonth =
    (p.billing_month ?? p.billingMonth ?? "").trim() || String(paidAt).slice(0, 7);
  return {
    id: p.id,
    storeId: p.store_id ?? p.storeId,
    storeName: p.store_name ?? p.storeName ?? "",
    amount: Number(p.amount || 0),
    months: Number(p.months ?? 1),
    plan: p.plan || "Start",
    paymentMethod: p.payment_method ?? p.paymentMethod ?? "Naqd",
    paidAt,
    billingMonth,
    status: p.status || "To'langan",
    note: p.note ?? "",
    createdBy: p.created_by ?? p.createdBy ?? "",
    createdAt: p.created_at ?? p.createdAt ?? new Date().toISOString(),
  };
}

export function extendExpiryDate(currentExpiresAt, months) {
  if (!months || months <= 0) return currentExpiresAt || null;
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (currentExpiresAt) {
    const cur = new Date(currentExpiresAt);
    if (!Number.isNaN(cur.getTime())) {
      const curDay = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate());
      if (curDay.getTime() > base.getTime()) {
        base.setTime(curDay.getTime());
      }
    }
  }
  base.setMonth(base.getMonth() + Number(months));
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(base.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function addDaysToTodayIso(days) {
  const n = Math.max(0, Number(days || 0));
  const base = new Date(Date.now() + 5 * 3600000);
  base.setUTCDate(base.getUTCDate() + n);
  return base.toISOString().slice(0, 10);
}

export function isPaymentColMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    msg.includes("billing_month") ||
    msg.includes("grace_until") ||
    msg.includes("grace_note") ||
    msg.includes("status")
  );
}

export function summarizePayments(payments) {
  const ym = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 7);
  let totalAmount = 0;
  let thisMonthAmount = 0;
  let pendingAmount = 0;
  let paidCount = 0;
  let pendingCount = 0;

  for (const p of payments) {
    const amt = Number(p.amount || 0);
    const st = p.status || "To'langan";
    if (st === "Bekor qilingan") continue;
    if (st === "Kutilmoqda") {
      pendingAmount += amt;
      pendingCount += 1;
      continue;
    }
    paidCount += 1;
    totalAmount += amt;
    const monthRef = String(p.billingMonth || p.paidAt || "").slice(0, 7);
    if (monthRef === ym || String(p.paidAt || "").slice(0, 7) === ym) {
      thisMonthAmount += amt;
    }
  }
  return {
    totalAmount,
    thisMonthAmount,
    pendingAmount,
    count: payments.length,
    paidCount,
    pendingCount,
  };
}

export async function extendSupabaseStoreAfterPayment(storeId, currentStore, months, chosenPlan) {
  const nextExpiry = extendExpiryDate(currentStore.expiresAt, Number(months));
  const fullPatch = toDbStore({
    expiresAt: nextExpiry,
    active: true,
    ...(chosenPlan ? { plan: chosenPlan } : {}),
    graceUntil: null,
    graceNote: "",
  });
  let { data: updRow, error: updErr } = await supabaseClient
    .from("stores")
    .update(fullPatch)
    .eq("id", storeId)
    .select()
    .single();
  if (updErr && isPaymentColMissing(updErr)) {
    const legacyPatch = toDbStore({
      expiresAt: nextExpiry,
      active: true,
      ...(chosenPlan ? { plan: chosenPlan } : {}),
    });
    ({ data: updRow, error: updErr } = await supabaseClient
      .from("stores")
      .update(legacyPatch)
      .eq("id", storeId)
      .select()
      .single());
  }
  if (updErr) throw updErr;
  await clearStoreMetaCache(storeId);
  return toFeStore(updRow);
}

export function buildStoreUpdateAudit(updates, feStore) {
  const action =
    updates.active === false
      ? "block_store"
      : updates.active === true
        ? "activate_store"
        : "update_store";
  const summary =
    updates.active === false
      ? `Do'kon bloklandi: "${feStore.name}"`
      : updates.active === true && Object.keys(updates).length === 1
        ? `Do'kon faollashtirildi: "${feStore.name}"`
        : `Do'kon ma'lumotlari yangilandi: "${feStore.name}"`;
  return { action, summary };
}
