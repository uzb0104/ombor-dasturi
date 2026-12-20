import express from "express";
import { getRequestBranch, getStoreId, getUserBranch } from "../lib/tenant.js";
import { validate, createStockCheckSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import {
  confirmStockCheckDoc,
  createStockCheckDoc,
  deleteStockCheckDoc,
  listStockChecks,
} from "../services/stockChecksService.js";

const router = express.Router();

router.get("/", authenticateToken, requirePermission("/inventory-check"), async (req, res) => {
  try {
    const result = await listStockChecks(getStoreId(req), getRequestBranch(req));
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requirePermission("/inventory-check"),
  validate(createStockCheckSchema),
  async (req, res) => {
    try {
      const storeId = getStoreId(req);
      const result = await createStockCheckDoc(storeId, req.user, req.body, getUserBranch(req));
      if (result.error) return res.status(result.status).json({ error: result.error });
      notifyStoreOperation(storeId, req.user, {
        icon: "📋",
        title: "Reviziya (Inventarizatsiya)",
        branch: result.data?.branch || req.body.branch || "",
        lines: [
          `📦 Tekshirildi: <b>${req.body.items.length} xil</b> (${result.data?.status || "Tasdiqlangan"})`,
          `📊 Tafovut summa: <b>${formatSomPlain(result.data?.totalDiffAmount || 0)}</b>`,
        ],
      });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.post(
  "/:id/confirm",
  authenticateToken,
  requirePermission("/inventory-check"),
  async (req, res) => {
    try {
      const result = await confirmStockCheckDoc(
        getStoreId(req),
        req.user,
        req.params.id,
        getUserBranch(req),
      );
      if (result.error) return res.status(result.status).json({ error: result.error });
      notifyStoreOperation(getStoreId(req), req.user, {
        icon: "✅",
        title: "Reviziya tasdiqlandi",
        branch: result.data?.branch || "",
        lines: [`🆔 Hujjat: <code>${req.params.id}</code>`],
      });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/inventory-check"),
  requireDeleteReason,
  async (req, res) => {
    try {
      const storeId = getStoreId(req);
      const result = await deleteStockCheckDoc(storeId, req.params.id, getUserBranch(req));
      if (result.error) return res.status(result.status).json({ error: result.error });
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "stock_check",
        entityId: req.params.id,
        label: `Reviziya (${req.params.id})`,
      });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

export default router;
