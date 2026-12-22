import bcrypt from "bcryptjs";
import { clearCached, isSupabaseConfigured, readLocalDb, supabaseClient } from "../lib/db.js";
import { isBranchColMissing } from "../lib/branchDb.js";
import { recordIssuedCredentials } from "../lib/credentialGuard.js";
import { recordSaasAudit } from "../lib/saasAudit.js";
import { recordDeleteAuditAndAlert } from "../lib/storeActivity.js";
import { belongsToStore, DEFAULT_STORE_ID, getStoreById, storeCacheKey } from "../lib/tenant.js";

export const SUPERADMIN_CACHE_KEY = "saas:superadmins";

/** Format database/local user row for frontend consumption without password hash. */
export function toFeUser(u) {
  if (!u) return null;
  const { password, ...rest } = u;
  return {
    ...rest,
    storeId: u.role === "SuperAdmin" ? null : u.store_id || u.storeId || DEFAULT_STORE_ID,
    branch: u.role === "SuperAdmin" ? null : u.branch || null,
  };
}

/** Check store maxUsers quota; returns error message string or null if allowed. */
export async function checkStoreUserQuota(storeId) {
  const store = await getStoreById(storeId);
  if (!store || !(store.maxUsers > 0)) return null;

  let currentCount = 0;
  if (isSupabaseConfigured) {
    const { count } = await supabaseClient
      .from("app_users")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .neq("role", "SuperAdmin");
    currentCount = count || 0;
  } else {
    const db = readLocalDb();
    currentCount = (db.app_users || []).filter(
      (x) => x.role !== "SuperAdmin" && belongsToStore(x, storeId),
    ).length;
  }

  if (currentCount >= store.maxUsers) {
    return `Xodimlar limiti to'lgan (maksimum ${store.maxUsers} ta). Tarifni oshirish uchun administratorga murojaat qiling.`;
  }
  return null;
}

/** Verify caller can edit the target user within their store and branch boundaries. */
export async function verifyTargetUserAccess(id, storeId, callerBranch) {
  if (isSupabaseConfigured) {
    let { data: target, error: tErr } = await supabaseClient
      .from("app_users")
      .select("id, role, store_id, branch")
      .eq("id", id)
      .maybeSingle();
    if (tErr && isBranchColMissing(tErr)) {
      const retry = await supabaseClient
        .from("app_users")
        .select("id, role, store_id")
        .eq("id", id)
        .maybeSingle();
      target = retry.data;
    }
    return Boolean(
      target &&
      target.role !== "SuperAdmin" &&
      (target.store_id || DEFAULT_STORE_ID) === storeId &&
      (!callerBranch || (target.branch || null) === callerBranch),
    );
  }
  const db = readLocalDb();
  const target = (db.app_users || []).find((x) => x.id === id);
  return Boolean(
    target &&
    target.role !== "SuperAdmin" &&
    belongsToStore(target, storeId) &&
    (!callerBranch || (target.branch || null) === callerBranch),
  );
}

/** Verify existing password when required before updating a user's password. */
export async function verifyExistingUserPassword(id, oldPassword) {
  if (!oldPassword) {
    return "Parolni o'zgartirish uchun eski parolni kiritish shart";
  }
  let existingUser = null;
  if (isSupabaseConfigured) {
    const { data } = await supabaseClient
      .from("app_users")
      .select("password")
      .eq("id", id)
      .single();
    if (data) existingUser = data;
  } else {
    const db = readLocalDb();
    existingUser = (db.app_users || []).find((x) => x.id === id);
  }
  if (!existingUser || !bcrypt.compareSync(oldPassword, existingUser.password)) {
    return "Eski parol noto'g'ri kiritildi";
  }
  return null;
}

/** Persist credential audit, clear caches, and record SaaS audit log when creating a user. */
export async function finalizeUserCreated({ user, passwordHash, storeId, actor }) {
  await recordIssuedCredentials({
    userId: user.id,
    email: user.email,
    passwordHash,
  });
  if (user.role === "SuperAdmin") {
    await clearCached(SUPERADMIN_CACHE_KEY);
    await recordSaasAudit({
      actorId: actor?.id,
      actorName: actor?.name,
      action: "create_superadmin",
      summary: `SuperAdmin jamoasiga qo'shildi: ${user.name} (${user.email})`,
    });
  } else {
    await clearCached(storeCacheKey(storeId, "users"));
  }
}

/** Persist updated credentials and invalidate affected caches. */
export async function finalizeUserUpdated({ user, passwordHash, emailChanged, storeId }) {
  if (user && (passwordHash || emailChanged)) {
    await recordIssuedCredentials({
      userId: user.id,
      email: user.email,
      passwordHash: passwordHash || user.password,
    });
  }
  if (user?.role === "SuperAdmin") {
    await clearCached(SUPERADMIN_CACHE_KEY);
  } else {
    await clearCached(storeCacheKey(user?.store_id || user?.storeId || storeId, "users"));
  }
}

/** Record SaaS or store audit log and invalidate cache after deleting a user. */
export async function finalizeUserDeleted({ req, target, id, fallbackStoreId }) {
  if (target?.role === "SuperAdmin") {
    await clearCached(SUPERADMIN_CACHE_KEY);
    await recordSaasAudit({
      actorId: req.user?.id,
      actorName: req.user?.name,
      action: "delete_superadmin",
      summary: `SuperAdmin o'chirildi: ${target.name} (Sabab: ${req.deleteReason || ""})`,
    });
    return;
  }
  const sid = target?.store_id || target?.storeId || fallbackStoreId;
  await clearCached(storeCacheKey(sid, "users"));
  recordDeleteAuditAndAlert(req, {
    storeId: sid,
    entity: "user",
    entityId: id,
    label: target?.name
      ? `Foydalanuvchi: ${target.name} (${target.role || ""})`
      : `Foydalanuvchi (${id})`,
    branch: target?.branch || "",
  });
}
