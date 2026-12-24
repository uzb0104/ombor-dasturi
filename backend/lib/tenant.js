import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  getCached,
  setCached,
  clearCached,
} from "./db.js";

export const DEFAULT_STORE_ID = "store_default";

export const DEFAULT_STORE_CATEGORIES = [
  "Akkumulyator",
  "Dvigatel",
  "Shinalar (Balon)",
  "Aksessuarlar",
  "Chehollar",
  "Poliklar",
  "Aromatizator",
  "Chiroqlar (LED)",
  "Videoregistrator",
  "Yuvish vositalari",
];

export const CONSTRUCTION_STORE_CATEGORIES = [
  "Santexnika",
  "Elektr jihozlari",
  "Bo'yoq va Laklar",
  "Quruq aralashmalar",
  "Mix va Samorezlar",
  "Instrumentlar",
  "Kabel va Simlar",
  "Kafel va Laminat",
  "Eshik va Deraza",
  "Boshqa",
];

export const GENERAL_STORE_CATEGORIES = [
  "Asosiy tovarlar",
  "Aksessuarlar",
  "Elektronika",
  "Asbob-uskunalar",
  "Boshqa",
];

export const DEFAULT_STORE_BRANCHES = ["Asosiy ombor", "Filial 1", "Filial 2"];

export function getStoreId(req) {
  if (req?.user?.role === "SuperAdmin") {
    const headerStore = req.headers?.["x-store-id"];
    if (typeof headerStore === "string" && headerStore.trim()) {
      return headerStore.trim();
    }
    return DEFAULT_STORE_ID;
  }
  return req?.user?.storeId || DEFAULT_STORE_ID;
}

export function belongsToStore(record, storeId) {
  if (!record) return false;
  return (record.storeId || record.store_id || DEFAULT_STORE_ID) === storeId;
}

export function withStoreId(record, storeId) {
  return { ...record, storeId };
}

export function storeCacheKey(storeId, entity) {
  return `cache:${storeId}:${entity}`;
}

export function getUserBranch(req) {
  if (req?.user?.role === "SuperAdmin") return null;
  const b = req?.user?.branch;
  return typeof b === "string" && b.trim() ? b.trim() : null;
}

export function isHeadStorePrivileged(user) {
  return user?.role === "SuperAdmin" || (user?.role === "Admin" && !user?.branch);
}

export function getRequestBranch(req) {
  const locked = getUserBranch(req);
  if (locked) return locked;
  const headerBranch = req?.headers?.["x-branch"];
  if (typeof headerBranch === "string") {
    const trimmed = headerBranch.trim();
    if (trimmed && trimmed !== "all") return trimmed;
  }
  return null;
}

export function getWriteBranch(req, fallbackBranch = "Asosiy ombor") {
  const locked = getUserBranch(req);
  if (locked) return locked;
  const bodyBranch = req?.body?.branch;
  if (typeof bodyBranch === "string" && bodyBranch.trim()) {
    return bodyBranch.trim();
  }
  const active = getRequestBranch(req);
  return active || fallbackBranch;
}

export function belongsToBranch(record, activeBranch) {
  if (!activeBranch || activeBranch === "all") return true;
  if (!record) return false;
  return (record.branch || "Asosiy ombor") === activeBranch;
}

export function branchCacheKey(storeId, entity, activeBranch) {
  if (!activeBranch || activeBranch === "all") return storeCacheKey(storeId, entity);
  return storeCacheKey(storeId, `${entity}:br:${activeBranch}`);
}

function isDatePastEndOfDay(rawDate) {
  if (!rawDate) return false;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return false;
  parsed.setHours(23, 59, 59, 999);
  return parsed.getTime() < Date.now();
}

export function isStoreInGrace(store) {
  if (!store?.expiresAt || !store?.graceUntil) return false;
  return isDatePastEndOfDay(store.expiresAt) && !isDatePastEndOfDay(store.graceUntil);
}

export function isStoreExpired(store) {
  if (!store?.expiresAt) return false;
  if (!isDatePastEndOfDay(store.expiresAt)) return false;
  if (store.graceUntil && !isDatePastEndOfDay(store.graceUntil)) return false;
  return true;
}

export function toFeStore(s) {
  if (!s) return null;
  const rawModules = s.allowed_modules ?? s.allowedModules;
  return {
    id: s.id,
    name: s.name,
    ownerName: s.owner_name ?? s.ownerName ?? "",
    phone: s.phone ?? "",
    address: s.address ?? "",
    active: s.active !== false,
    maxUsers: Number(s.max_users ?? s.maxUsers ?? 10),
    maxBranches: Number(s.max_branches ?? s.maxBranches ?? 3),
    expiresAt: s.expires_at ?? s.expiresAt ?? null,
    graceUntil: s.grace_until ?? s.graceUntil ?? null,
    graceNote: s.grace_note ?? s.graceNote ?? "",
    plan: s.plan ?? "Start",
    allowedModules: Array.isArray(rawModules) ? rawModules : null,
    note: s.note ?? "",
    createdAt: s.created_at ?? s.createdAt ?? new Date().toISOString(),
  };
}

export function toDbStore(s) {
  if (!s) return null;
  const obj = {};
  if (s.id !== undefined) obj.id = s.id;
  if (s.name !== undefined) obj.name = s.name;
  if (s.ownerName !== undefined) obj.owner_name = s.ownerName;
  if (s.phone !== undefined) obj.phone = s.phone;
  if (s.address !== undefined) obj.address = s.address;
  if (s.active !== undefined) obj.active = s.active;
  if (s.maxUsers !== undefined) obj.max_users = s.maxUsers;
  if (s.maxBranches !== undefined) obj.max_branches = s.maxBranches;
  if (s.expiresAt !== undefined) obj.expires_at = s.expiresAt;
  if (s.graceUntil !== undefined) obj.grace_until = s.graceUntil;
  if (s.graceNote !== undefined) obj.grace_note = s.graceNote;
  if (s.plan !== undefined) obj.plan = s.plan;
  if (s.allowedModules !== undefined) obj.allowed_modules = s.allowedModules;
  if (s.note !== undefined) obj.note = s.note;
  if (s.createdAt !== undefined) obj.created_at = s.createdAt;
  return obj;
}

export async function getStoreById(storeId) {
  const id = storeId || DEFAULT_STORE_ID;
  const cacheKey = `cache:store_meta:${id}`;
  const cached = await getCached(cacheKey);
  if (cached) return cached;

  let store = null;
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient
        .from("stores")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (!error && data) {
        store = toFeStore(data);
      }
    } catch {
      // fallback if stores table does not exist yet
    }
  }

  if (!store) {
    const db = readLocalDb();
    const found = (db.stores || []).find((s) => s.id === id);
    if (found) {
      store = toFeStore(found);
    } else if (id === DEFAULT_STORE_ID) {
      store = {
        id: DEFAULT_STORE_ID,
        name: "Asosiy do'kon",
        ownerName: "Bosh admin",
        phone: "",
        address: "",
        active: true,
        maxUsers: 50,
        maxBranches: 10,
        expiresAt: null,
        plan: "Pro",
        allowedModules: null,
        note: "",
        createdAt: "2026-01-01T00:00:00.000Z",
      };
    }
  }

  if (store) {
    await setCached(cacheKey, store, 15);
  }
  return store;
}

export async function clearStoreMetaCache(storeId) {
  await Promise.all([clearCached(`cache:store_meta:${storeId}`), clearCached("cache:stores_list")]);
}

export function getLocalStoreConstants(db, key, storeId, fallback = []) {
  if (storeId === DEFAULT_STORE_ID && !db.store_constants?.[storeId]?.[key]) {
    return Array.isArray(db[key]) ? db[key] : fallback;
  }
  const perStore = db.store_constants?.[storeId]?.[key];
  if (Array.isArray(perStore)) return perStore;
  return [...fallback];
}

export function setLocalStoreConstants(db, key, storeId, list) {
  if (!db.store_constants) db.store_constants = {};
  if (!db.store_constants[storeId]) db.store_constants[storeId] = {};
  db.store_constants[storeId][key] = list;
  if (storeId === DEFAULT_STORE_ID) {
    db[key] = list;
  }
}
