import express from "express";
import { getRequestBranch, getStoreId, getUserBranch } from "../lib/tenant.js";
import { validate, createReturnSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";
import {
  createReturnDoc,
  deleteReturnDoc,
  listReturns,
  toFeReturn,
} from "../services/returnsService.js";

const router = express.Router();

export { toFeReturn };

router.get("/", authenticateToken, requirePermission("/returns"), async (req, res) => {
  try {
    const result = await listReturns(getStoreId(req), getRequestBranch(req));
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requirePermission("/returns"),
  validate(createReturnSchema),
  async (req, res) => {
    try {
      const result = await createReturnDoc(getStoreId(req), req.user, req.body, getUserBranch(req));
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
  requirePermission("/returns"),
  requireDeleteReason,
  async (req, res) => {
    try {
      const storeId = getStoreId(req);
      const result = await deleteReturnDoc(storeId, req.params.id);
      if (result.error) return res.status(result.status).json({ error: result.error });
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "return",
        entityId: req.params.id,
        label: `Vozvrat (${req.params.id})`,
      });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

export default router;
