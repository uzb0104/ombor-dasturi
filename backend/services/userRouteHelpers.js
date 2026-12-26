import bcrypt from "bcryptjs";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
} from "../lib/db.js";
import { belongsToStore, storeCacheKey } from "../lib/tenant.js";
import { isBranchColMissing } from "../lib/branchDb.js";
import { assertUniqueCredentials } from "../lib/credentialGuard.js";
import { hasSaasPermission } from "../middleware/auth.js";
import {
  checkStoreUserQuota,
  finalizeUserCreated,
  finalizeUserDeleted,
  finalizeUserUpdated,
  SUPERADMIN_CACHE_KEY,
  toFeUser,
  verifyExistingUserPassword,
  verifyTargetUserAccess,
} from "./userService.js";

/** Lists SuperAdmin accounts with caching. */
export async function listSuperAdminUsers() {
  let users = await getCached(SUPERADMIN_CACHE_KEY);
  if (!users) {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("app_users")
        .select("id, name, email, role, permissions, active, store_id")
        .eq("role", "SuperAdmin")
        .order("created_at", { ascending: false });
      if (error) throw error;
      users = (data || []).map(toFeUser);
    } else {
      const db = readLocalDb();
      users = (db.app_users || []).filter((u) => u.role === "SuperAdmin").map(toFeUser);
    }
    await setCached(SUPERADMIN_CACHE_KEY, users);
  }
  return users;
}

/** Lists non-SuperAdmin store users filtered by caller branch. */
export async function listStoreUsers(storeId, callerBranch) {
  const cacheKey = storeCacheKey(storeId, "users");
  let users = await getCached(cacheKey);
  if (!users) {
    if (isSupabaseConfigured) {
      let { data, error } = await supabaseClient
        .from("app_users")
        .select("id, name, email, role, permissions, active, store_id, branch")
        .eq("store_id", storeId)
        .neq("role", "SuperAdmin")
        .order("created_at", { ascending: false });
      if (error && isBranchColMissing(error)) {
        const retry = await supabaseClient
          .from("app_users")
          .select("id, name, email, role, permissions, active, store_id")
          .eq("store_id", storeId)
          .neq("role", "SuperAdmin")
          .order("created_at", { ascending: false });
        data = retry.data;
        error = retry.error;
      }
      if (error) throw error;
      users = (data || []).map(toFeUser);
    } else {
      const db = readLocalDb();
      users = (db.app_users || [])
        .filter((u) => u.role !== "SuperAdmin" && belongsToStore(u, storeId))
        .map(toFeUser);
    }
    await setCached(cacheKey, users);
  }
  return callerBranch ? users.filter((u) => u.branch === callerBranch) : users;
}

/** Creates a store or SuperAdmin user with quota and credential checks. */
export async function createUserRecord({ reqUser, storeId, callerBranch, payload }) {
  const requestedBranch =
    payload.role === "SuperAdmin"
      ? null
      : callerBranch || (payload.branch?.trim() ? payload.branch.trim() : null);

  const u = {
    ...payload,
    id: payload.id || `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    email: payload.email.trim().toLowerCase(),
    storeId: payload.role === "SuperAdmin" ? null : storeId,
    branch: requestedBranch,
  };
  const rawPassword = u.password;
  if (!rawPassword) return { status: 400, error: "Yangi foydalanuvchi paroli majburiy" };

  if (u.role !== "SuperAdmin") {
    const quotaErr = await checkStoreUserQuota(storeId);
    if (quotaErr) return { status: 403, error: quotaErr };
  }

  await assertUniqueCredentials({ email: u.email, password: rawPassword });
  u.password = bcrypt.hashSync(rawPassword, 10);

  let createdRow = u;
  if (isSupabaseConfigured) {
    const dbRow = {
      id: u.id,
      name: u.name,
      email: u.email,
      password: u.password,
      role: u.role,
      permissions: u.permissions,
      active: u.active,
      store_id: u.storeId,
      branch: u.branch,
    };
    let { data, error } = await supabaseClient
      .from("app_users")
      .insert([dbRow])
      .select("id, name, email, role, permissions, active, store_id, branch")
      .single();
    if (error && isBranchColMissing(error)) {
      delete dbRow.branch;
      const retry = await supabaseClient
        .from("app_users")
        .insert([dbRow])
        .select("id, name, email, role, permissions, active, store_id")
        .single();
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    createdRow = data;
  } else {
    const db = readLocalDb();
    db.app_users = db.app_users || [];
    db.app_users.unshift(u);
    writeLocalDb(db);
  }

  await finalizeUserCreated({ user: u, passwordHash: u.password, storeId, actor: reqUser });
  return { status: 200, data: toFeUser(createdRow) };
}

/** Updates a user record after enforcing role, branch, password, and credential rules. */
export async function updateUserRecord({ reqUser, id, storeId, callerBranch, body }) {
  const updates = { ...body };
  if (typeof updates.email === "string") updates.email = updates.email.trim().toLowerCase();

  if (reqUser.role !== "SuperAdmin") {
    const allowed = await verifyTargetUserAccess(id, storeId, callerBranch);
    if (!allowed) return { status: 403, error: "Bu foydalanuvchini o'zgartirish ruxsati yo'q" };
  }

  const rawNewPassword = updates.password;
  if (rawNewPassword) {
    const mustVerifyOld =
      body.oldPassword !== undefined || (reqUser.role !== "SuperAdmin" && reqUser.role !== "Admin");
    if (mustVerifyOld) {
      const errMsg = await verifyExistingUserPassword(id, body.oldPassword);
      if (errMsg) return { status: 400, error: errMsg };
    }
  }

  if (updates.email || rawNewPassword) {
    await assertUniqueCredentials({
      email: updates.email,
      password: rawNewPassword,
      excludeUserId: id,
    });
  }
  if (rawNewPassword) updates.password = bcrypt.hashSync(rawNewPassword, 10);
  delete updates.oldPassword;

  let updatedUser = null;
  if (isSupabaseConfigured) {
    let { data, error } = await supabaseClient
      .from("app_users")
      .update(updates)
      .eq("id", id)
      .select("id, name, email, role, permissions, active, store_id, branch, password")
      .single();
    if (error && isBranchColMissing(error)) {
      delete updates.branch;
      const retry = await supabaseClient
        .from("app_users")
        .update(updates)
        .eq("id", id)
        .select("id, name, email, role, permissions, active, store_id, password")
        .single();
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    updatedUser = data;
  } else {
    const db = readLocalDb();
    db.app_users = (db.app_users || []).map((x) => (x.id === id ? { ...x, ...updates } : x));
    writeLocalDb(db);
    updatedUser = db.app_users.find((x) => x.id === id);
  }

  await finalizeUserUpdated({
    user: updatedUser,
    passwordHash: updates.password,
    emailChanged: Boolean(updates.email),
    storeId,
  });
  return { status: 200, data: toFeUser(updatedUser) };
}

/** Deletes a user record with SuperAdmin/branch isolation checks. */
export async function deleteUserRecord({ req, id, storeId, callerBranch }) {
  let target = null;
  if (isSupabaseConfigured) {
    const { data: targetRow } = await supabaseClient
      .from("app_users")
      .select("id, name, email, role, branch, store_id")
      .eq("id", id)
      .maybeSingle();
    if (targetRow?.role === "SuperAdmin" && !hasSaasPermission(req.user, "saas:settings")) {
      return { status: 403, error: "SuperAdmin foydalanuvchisini o'chirish ruxsati yo'q" };
    }
    let query = supabaseClient.from("app_users").delete().eq("id", id);
    if (req.user.role !== "SuperAdmin") {
      query = query.neq("role", "SuperAdmin").eq("store_id", storeId);
    } else if (targetRow?.role !== "SuperAdmin") {
      query = query.eq("store_id", targetRow?.store_id || storeId);
    }
    if (callerBranch) query = query.eq("branch", callerBranch);
    const { error } = await query;
    if (error) throw error;
    target = targetRow;
  } else {
    const db = readLocalDb();
    target = (db.app_users || []).find((x) => x.id === id);
    const canDeleteSuper =
      target?.role === "SuperAdmin" && hasSaasPermission(req.user, "saas:settings");
    if (
      !target ||
      (target.role === "SuperAdmin" && !canDeleteSuper) ||
      (req.user.role !== "SuperAdmin" && !belongsToStore(target, storeId)) ||
      (callerBranch && (target.branch || null) !== callerBranch)
    ) {
      return { status: 403, error: "Bu foydalanuvchini o'chirish ruxsati yo'q" };
    }
    db.app_users = (db.app_users || []).filter((x) => x.id !== id);
    writeLocalDb(db);
  }

  await finalizeUserDeleted({ req, target, id, fallbackStoreId: storeId });
  return { status: 200 };
}
