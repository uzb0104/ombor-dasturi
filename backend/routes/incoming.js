import express from "express";
import {
  getStoreId,
  getRequestBranch,
  getWriteBranch,
  getUserBranch,
  withStoreId,
} from "../lib/tenant.js";
import { validate, incomingSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import {
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import { applyIncomingBatch } from "../services/incomingService.js";
import {
  createIncomingRecord,
  deleteIncomingRecord,
  listIncomingForStore,
  updateIncomingRecord,
} from "../services/incomingRouteHelpers.js";

const router = express.Router();

router.get("/", authenticateToken, requirePermission("/incoming"), async (req, res) => {
  try {
    return res.json(await listIncomingForStore(getStoreId(req), getRequestBranch(req)));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requirePermission("/incoming"),
  validate(incomingSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    const branch = getWriteBranch(req);
    const incoming = withStoreId(
      {
        ...req.body,
        branch,
        id: req.body.id || `inc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        status: req.body.status || "pending",
      },
      storeId,
    );
    try {
      return res.json(await createIncomingRecord({ storeId, branch, incoming, reqUser: req.user }));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.post("/apply-batch", authenticateToken, requirePermission("/incoming"), async (req, res) => {
  const storeId = getStoreId(req);
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: "Kirim IDlari tanlanmagan" });
  }
  try {
    const count = await applyIncomingBatch(ids, req.user, storeId, getUserBranch(req));
    notifyStoreOperation(storeId, req.user, {
      icon: "✅",
      title: "Kirimlar omborga tasdiqlandi",
      branch: getUserBranch(req) || "",
      lines: [`📦 Tasdiqlangan kirimlar: <b>${count} ta</b>`],
    });
    return res.json({ success: true, count });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.put(
  "/:id",
  authenticateToken,
  requirePermission("/incoming"),
  validate(incomingSchema.partial()),
  async (req, res) => {
    const callerBranch = getUserBranch(req);
    const updates = { ...req.body };
    if (callerBranch) updates.branch = callerBranch;
    try {
      const result = await updateIncomingRecord({
        storeId: getStoreId(req),
        id: req.params.id,
        callerBranch,
        updates,
        reqUser: req.user,
      });
      if (result.error) return res.status(result.status).json({ error: result.error });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/incoming"),
  requireDeleteReason,
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    try {
      const result = await deleteIncomingRecord({
        storeId,
        id,
        callerBranch: getUserBranch(req),
      });
      if (result.error) return res.status(result.status).json({ error: result.error });
      const feInc = result.data;
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "incoming",
        entityId: id,
        label: feInc.invoice ? `Kirim (${feInc.invoice})` : `Kirim (${id})`,
        amount: Number(feInc.qty || 0) * Number(feInc.buyPrice || 0),
        branch: feInc.branch || "",
        extraLines: [`🔢 Miqdor: <b>${feInc.qty} dona</b>`],
      });
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

export default router;
