import express from "express";
import bcrypt from "bcryptjs";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
} from "../lib/db.js";
import { getStoreId, belongsToStore, storeCacheKey, getUserBranch } from "../lib/tenant.js";
import { isBranchColMissing } from "../lib/branchDb.js";
import { isDemoProtectedUser } from "../lib/demoStore.js";
import { assertUniqueCredentials, CredentialConflictError } from "../lib/credentialGuard.js";
import { validate, userSchema } from "../lib/validators.js";
import {
  authenticateToken,
  hasSaasPermission,
  requireRole,
  requireSaasPermission,
} from "../middleware/auth.js";
import { requireDeleteReason } from "../lib/storeActivity.js";
import {
  checkStoreUserQuota,
  finalizeUserCreated,
  finalizeUserDeleted,
  finalizeUserUpdated,
  SUPERADMIN_CACHE_KEY,
  toFeUser,
  verifyExistingUserPassword,
  verifyTargetUserAccess,
} from "../services/userService.js";

const router = express.Router();

router.get(
  "/superadmins",
  authenticateToken,
  requireRole("SuperAdmin"),
  requireSaasPermission("saas:settings"),
  async (_req, res) => {
    try {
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
      res.json(users);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.get("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  const storeId = getStoreId(req);
  const callerBranch = getUserBranch(req);
  const cacheKey = storeCacheKey(storeId, "users");
  try {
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
    res.json(callerBranch ? users.filter((u) => u.branch === callerBranch) : users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requireRole("Admin"),
  validate(userSchema),
  async (req, res) => {
    if (req.body.role === "SuperAdmin" && !hasSaasPermission(req.user, "saas:settings")) {
      return res.status(403).json({ error: "SuperAdmin yaratish taqiqlangan" });
    }
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    const requestedBranch =
      req.body.role === "SuperAdmin"
        ? null
        : callerBranch || (req.body.branch?.trim() ? req.body.branch.trim() : null);
    const u = {
      ...req.body,
      id: req.body.id || `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      email: req.body.email.trim().toLowerCase(),
      storeId: req.body.role === "SuperAdmin" ? null : storeId,
      branch: requestedBranch,
    };
    const rawPassword = u.password;
    if (!rawPassword) {
      return res.status(400).json({ error: "Yangi foydalanuvchi paroli majburiy" });
    }

    try {
      if (u.role !== "SuperAdmin") {
        const quotaErr = await checkStoreUserQuota(storeId);
        if (quotaErr) return res.status(403).json({ error: quotaErr });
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

      await finalizeUserCreated({
        user: u,
        passwordHash: u.password,
        storeId,
        actor: req.user,
      });
      res.json(toFeUser(createdRow));
    } catch (error) {
      if (error instanceof CredentialConflictError || error?.status === 409) {
        return res.status(409).json({ error: error.message });
      }
      res.status(500).json({ error: error.message });
    }
  },
);

router.put("/:id", authenticateToken, validate(userSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const updates = { ...req.body };
  const storeId = getStoreId(req);

  if (typeof updates.email === "string") {
    updates.email = updates.email.trim().toLowerCase();
  }
  if (req.user.role !== "SuperAdmin" && isDemoProtectedUser(id)) {
    return res
      .status(403)
      .json({ error: "Demo akkaunt logini va parolini o'zgartirish mumkin emas." });
  }
  if (req.user.role !== "SuperAdmin" && req.user.role !== "Admin" && req.user.id !== id) {
    return res.status(403).json({ error: "Faqat o'zingizning profilingizni o'zgartira olasiz" });
  }
  if (req.user.role !== "SuperAdmin" && updates.role === "SuperAdmin") {
    return res.status(403).json({ error: "SuperAdmin roliga o'zgartirish taqiqlangan" });
  }
  if (
    req.user.role === "SuperAdmin" &&
    id !== req.user.id &&
    updates.role === "SuperAdmin" &&
    !hasSaasPermission(req.user, "saas:settings")
  ) {
    return res.status(403).json({ error: "SuperAdmin jamoasini tahrirlash ruxsati yo'q" });
  }
  if (id === "u_superadmin" && req.user.id !== "u_superadmin") {
    return res.status(403).json({ error: "Asosiy SuperAdmin hisobini o'zgartirish mumkin emas" });
  }
  if (req.user.role === "SuperAdmin" && !hasSaasPermission(req.user, "saas:settings")) {
    delete updates.permissions;
    delete updates.active;
    delete updates.role;
  }
  if (req.user.role !== "SuperAdmin" && req.user.role !== "Admin") {
    delete updates.role;
    delete updates.permissions;
    delete updates.active;
    delete updates.branch;
  }
  const callerBranch = getUserBranch(req);
  if (callerBranch && req.user.role !== "SuperAdmin") {
    const changingEmail =
      typeof updates.email === "string" &&
      updates.email !==
        String(req.user.email || "")
          .trim()
          .toLowerCase();
    if (updates.password || (id === req.user.id && changingEmail)) {
      return res.status(403).json({
        error:
          "Filial hisobining login va parolini o'zgartirish taqiqlangan. Faqat Bosh do'kon Admini o'zgartira oladi.",
      });
    }
  }
  if (callerBranch && req.user.role === "Admin") {
    updates.branch = callerBranch;
  } else if (updates.branch !== undefined) {
    updates.branch =
      updates.branch && String(updates.branch).trim() ? String(updates.branch).trim() : null;
  }
  delete updates.storeId;

  try {
    if (req.user.role !== "SuperAdmin") {
      const allowed = await verifyTargetUserAccess(id, storeId, callerBranch);
      if (!allowed) {
        return res.status(403).json({ error: "Bu foydalanuvchini o'zgartirish ruxsati yo'q" });
      }
    }

    const rawNewPassword = updates.password;
    if (rawNewPassword) {
      const mustVerifyOld =
        req.body.oldPassword !== undefined ||
        (req.user.role !== "SuperAdmin" && req.user.role !== "Admin");
      if (mustVerifyOld) {
        const errMsg = await verifyExistingUserPassword(id, req.body.oldPassword);
        if (errMsg) return res.status(400).json({ error: errMsg });
      }
    }

    if (updates.email || rawNewPassword) {
      await assertUniqueCredentials({
        email: updates.email,
        password: rawNewPassword,
        excludeUserId: id,
      });
    }
    if (rawNewPassword) {
      updates.password = bcrypt.hashSync(rawNewPassword, 10);
    }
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
    res.json(toFeUser(updatedUser));
  } catch (error) {
    if (error instanceof CredentialConflictError || error?.status === 409) {
      return res.status(409).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete(
  "/:id",
  authenticateToken,
  requireRole("Admin"),
  requireDeleteReason,
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    if (req.user.role !== "SuperAdmin" && isDemoProtectedUser(id)) {
      return res.status(403).json({ error: "Demo akkauntni o'chirib bo'lmaydi." });
    }
    if (id === "u_superadmin") {
      return res.status(403).json({ error: "Asosiy SuperAdmin hisobini o'chirib bo'lmaydi" });
    }
    if (id === req.user.id) {
      return res.status(400).json({ error: "O'zingizning hisobingizni o'chira olmaysiz" });
    }

    try {
      let target = null;
      if (isSupabaseConfigured) {
        const { data: targetRow } = await supabaseClient
          .from("app_users")
          .select("id, name, email, role, branch, store_id")
          .eq("id", id)
          .maybeSingle();
        if (targetRow?.role === "SuperAdmin" && !hasSaasPermission(req.user, "saas:settings")) {
          return res
            .status(403)
            .json({ error: "SuperAdmin foydalanuvchisini o'chirish ruxsati yo'q" });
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
          return res.status(403).json({ error: "Bu foydalanuvchini o'chirish ruxsati yo'q" });
        }
        db.app_users = (db.app_users || []).filter((x) => x.id !== id);
        writeLocalDb(db);
      }

      await finalizeUserDeleted({ req, target, id, fallbackStoreId: storeId });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
