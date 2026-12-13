import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "./db.js";

export const DEFAULT_SAAS_PLANS = [
  {
    id: "Start",
    label: "Start",
    monthlyPrice: 200000,
    maxUsers: 5,
    maxBranches: 1,
    description: "5 tagacha xodim · Ombor, Kirim va Sotuv",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/incoming-categories",
      "/sales",
    ],
  },
  {
    id: "Pro",
    label: "Pro",
    monthlyPrice: 350000,
    maxUsers: 15,
    maxBranches: 3,
    description: "15 tagacha xodim · + Qarzdorlik va Hisobotlar",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/incoming-categories",
      "/sales",
      "/returns",
      "/transfers",
      "/inventory-check",
      "/shifts",
      "/debts",
      "/reports",
    ],
  },
  {
    id: "Business",
    label: "Business",
    monthlyPrice: 600000,
    maxUsers: 50,
    maxBranches: 15,
    description: "50 tagacha xodim · Barcha modullar + Audit jurnali",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/incoming-categories",
      "/sales",
      "/returns",
      "/transfers",
      "/inventory-check",
      "/shifts",
      "/debts",
      "/reports",
      "/telegram",
      "/audit",
    ],
  },
];

export function toFePlan(p) {
  if (!p) return null;
  return {
    id: p.id,
    label: p.label || p.id,
    monthlyPrice: Number(p.monthly_price ?? p.monthlyPrice ?? 0),
    maxUsers: Number(p.max_users ?? p.maxUsers ?? 5),
    maxBranches: Number(p.max_branches ?? p.maxBranches ?? 3),
    description: p.description ?? "",
    modules: Array.isArray(p.modules) ? p.modules : [],
  };
}

export async function getSaasPlans() {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient.from("saas_plans").select("*");
      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          String(error.message || "").includes("saas_plans")
        ) {
          return { plans: DEFAULT_SAAS_PLANS, tableMissing: true };
        }
        throw error;
      }
      if (!data || data.length === 0) {
        return { plans: DEFAULT_SAAS_PLANS };
      }
      const order = { Start: 1, Pro: 2, Business: 3 };
      const mapped = data.map(toFePlan).sort((a, b) => (order[a.id] || 99) - (order[b.id] || 99));
      return { plans: mapped };
    } catch {
      return { plans: DEFAULT_SAAS_PLANS };
    }
  } else {
    const db = readLocalDb();
    if (!Array.isArray(db.saas_plans) || db.saas_plans.length === 0) {
      db.saas_plans = structuredClone(DEFAULT_SAAS_PLANS);
      writeLocalDb(db);
    }
    const order = { Start: 1, Pro: 2, Business: 3 };
    const mapped = db.saas_plans
      .map(toFePlan)
      .sort((a, b) => (order[a.id] || 99) - (order[b.id] || 99));
    return { plans: mapped };
  }
}

export function toFeTicket(t) {
  if (!t) return null;
  return {
    id: t.id,
    storeId: t.store_id ?? t.storeId,
    storeName: t.store_name ?? t.storeName ?? "",
    userId: t.user_id ?? t.userId ?? "",
    userName: t.user_name ?? t.userName ?? "",
    category: t.category || "Savol",
    subject: t.subject || "",
    message: t.message || "",
    status: t.status || "Kutilmoqda",
    adminReply: t.admin_reply ?? t.adminReply ?? "",
    repliedBy: t.replied_by ?? t.repliedBy ?? "",
    repliedAt: t.replied_at ?? t.repliedAt ?? null,
    createdAt: t.created_at ?? t.createdAt ?? new Date().toISOString(),
  };
}
