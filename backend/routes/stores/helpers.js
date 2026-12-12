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
  return {
    id: p.id,
    storeId: p.store_id ?? p.storeId,
    storeName: p.store_name ?? p.storeName ?? "",
    amount: Number(p.amount || 0),
    months: Number(p.months ?? 1),
    plan: p.plan || "Start",
    paymentMethod: p.payment_method ?? p.paymentMethod ?? "Naqd",
    paidAt: p.paid_at ?? p.paidAt ?? "",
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

export function summarizePayments(payments) {
  const ym = new Date().toISOString().slice(0, 7);
  let totalAmount = 0;
  let thisMonthAmount = 0;
  for (const p of payments) {
    const amt = Number(p.amount || 0);
    totalAmount += amt;
    if (String(p.paidAt || "").slice(0, 7) === ym) {
      thisMonthAmount += amt;
    }
  }
  return { totalAmount, thisMonthAmount, count: payments.length };
}
