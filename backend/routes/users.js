import express from "express";
import { getStoreId, getUserBranch } from "../lib/tenant.js";
import { isDemoProtectedUser } from "../lib/demoStore.js";
import { CredentialConflictError } from "../lib/credentialGuard.js";
import { validate, userSchema } from "../lib/validators.js";
import {
  authenticateToken,
  hasSaasPermission,
  requireRole,
  requireSaasPermission,
} from "../middleware/auth.js";
import { requireDeleteReason } from "../lib/storeActivity.js";
import {
  createUserRecord,
  deleteUserRecord,
  listStoreUsers,
  listSuperAdminUsers,
  updateUserRecord,
} from "../services/userRouteHelpers.js";

const router = express.Router();

router.get(
  "/superadmins",
  authenticateToken,
  requireRole("SuperAdmin"),
  requireSaasPermission("saas:settings"),
  async (_req, res) => {
    try {
      return res.json(await listSuperAdminUsers());
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.get("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  try {
    return res.json(await listStoreUsers(getStoreId(req), getUserBranch(req)));
  } catch (error) {
    return res.status(500).json({ error: error.message });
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
    try {
      const result = await createUserRecord({
        reqUser: req.user,
        storeId: getStoreId(req),
        callerBranch: getUserBranch(req),
        payload: req.body,
      });
      if (result.error) return res.status(result.status).json({ error: result.error });
      return res.json(result.data);
    } catch (error) {
      if (error instanceof CredentialConflictError || error?.status === 409) {
        return res.status(409).json({ error: error.message });
      }
      return res.status(500).json({ error: error.message });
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
    const result = await updateUserRecord({
      reqUser: req.user,
      id,
      storeId,
      callerBranch,
      body: updates,
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    return res.json(result.data);
  } catch (error) {
    if (error instanceof CredentialConflictError || error?.status === 409) {
      return res.status(409).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
});

router.delete(
  "/:id",
  authenticateToken,
  requireRole("Admin"),
  requireDeleteReason,
  async (req, res) => {
    const { id } = req.params;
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
      const result = await deleteUserRecord({
        req,
        id,
        storeId: getStoreId(req),
        callerBranch: getUserBranch(req),
      });
      if (result.error) return res.status(result.status).json({ error: result.error });
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

export default router;
