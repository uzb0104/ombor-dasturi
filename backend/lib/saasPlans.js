import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "./db.js";

export const DEFAULT_SAAS_PLANS = [
  {
    id: "Free",
    label: "Bepul (7 kun)",
    monthlyPrice: 0,
    maxUsers: 1,
    maxBranches: 1,
    description: "7 kun bepul sinov · Faqat Omborxona va Tovarlar",
    modules: ["/inventory", "/products", "/categories"],
  },
  {
    id: "Mini",
    label: "Mini (Oddiy)",
    monthlyPrice: 75000,
    maxUsers: 1,
    maxBranches: 1,
    description: "Kichik va aksesuar do'konlar · Oddiy tushunarli rejim",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/sales",
      "/debts",
      "/suppliers",
    ],
  },
  {
    id: "Start",
    label: "Start",
    monthlyPrice: 200000,
    maxUsers: 2,
    maxBranches: 1,
    description: "2 tagacha xodim · Ombor, Kirim va Sotuv",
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
    maxUsers: 5,
    maxBranches: 3,
    description: "5 tagacha xodim · + Qarzdorlik va Hisobotlar",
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
    maxUsers: 10,
    maxBranches: 15,
    description: "10 tagacha xodim · Barcha modullar + Audit jurnali",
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

const PLAN_ORDER = { Free: 0, Mini: 1, Start: 2, Pro: 3, Business: 4 };

function sortAndEnsureFreePlan(list) {
  const mapped = list.map(toFePlan);
  for (const requiredId of ["Free", "Mini"]) {
    if (!mapped.some((p) => p.id === requiredId)) {
      const def = DEFAULT_SAAS_PLANS.find((p) => p.id === requiredId);
      if (def) mapped.push(structuredClone(def));
    }
  }
  return mapped.sort((a, b) => (PLAN_ORDER[a.id] ?? 99) - (PLAN_ORDER[b.id] ?? 99));
}

export function toFePlan(p) {
  if (!p) return null;
  return {
    id: p.id,
    label: p.label || p.id,
    monthlyPrice: Number(p.monthly_price ?? p.monthlyPrice ?? 0),
    maxUsers: Number(p.max_users ?? p.maxUsers ?? 2),
    maxBranches: Number(p.max_branches ?? p.maxBranches ?? 1),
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
      return { plans: sortAndEnsureFreePlan(data) };
    } catch {
      return { plans: DEFAULT_SAAS_PLANS };
    }
  } else {
    const db = readLocalDb();
    if (!Array.isArray(db.saas_plans) || db.saas_plans.length === 0) {
      db.saas_plans = structuredClone(DEFAULT_SAAS_PLANS);
      writeLocalDb(db);
    }
    return { plans: sortAndEnsureFreePlan(db.saas_plans) };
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
