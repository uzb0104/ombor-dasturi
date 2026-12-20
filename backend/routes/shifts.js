import express from "express";
import { getRequestBranch, getStoreId, getUserBranch } from "../lib/tenant.js";
import { validate, openShiftSchema, closeShiftSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import {
  closeShiftDoc,
  deleteShiftDoc,
  listShifts,
  openShiftDoc,
} from "../services/shiftsService.js";

const router = express.Router();

router.get("/", authenticateToken, requirePermission("/shifts"), async (req, res) => {
  try {
    const result = await listShifts(getStoreId(req), getRequestBranch(req));
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post(
  "/open",
  authenticateToken,
  requirePermission("/shifts"),
  validate(openShiftSchema),
  async (req, res) => {
    try {
      const storeId = getStoreId(req);
      const result = await openShiftDoc(storeId, req.user, req.body, getUserBranch(req));
      if (result.error) return res.status(result.status).json({ error: result.error });
      notifyStoreOperation(storeId, req.user, {
        icon: "🔓",
        title: "Kassa smenasi ochildi",
        branch: result.data?.branch || req.body.branch || "",
        lines: [`💵 Boshlang'ich naqd: <b>${formatSomPlain(req.body.openingCash || 0)}</b>`],
      });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.post(
  "/:id/close",
  authenticateToken,
  requirePermission("/shifts"),
  validate(closeShiftSchema),
  async (req, res) => {
    try {
      const result = await closeShiftDoc(
        getStoreId(req),
        req.user,
        req.params.id,
        req.body,
        getUserBranch(req),
      );
      if (result.error) return res.status(result.status).json({ error: result.error });
      if (req.user?.branch) {
        notifyStoreOperation(getStoreId(req), req.user, {
          icon: "🔒",
          title: "Kassa smenasi yopildi (Z-otchet)",
          branch: result.data?.branch || req.user.branch,
          lines: [
            `🧾 Cheklar: <b>${Number(result.data?.salesCount || 0)} ta</b>`,
            `✅ Haqiqiy naqd: <b>${formatSomPlain(result.data?.actualCash || 0)}</b>`,
          ],
        });
      }
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/shifts"),
  requireDeleteReason,
  async (req, res) => {
    try {
      const storeId = getStoreId(req);
      const result = await deleteShiftDoc(storeId, req.params.id, getUserBranch(req));
      if (result.error) return res.status(result.status).json({ error: result.error });
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "shift",
        entityId: req.params.id,
        label: `Kassa smenasi (${req.params.id})`,
      });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

export default router;
