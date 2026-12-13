import express from "express";
import { getRequestBranch, getStoreId, getUserBranch } from "../lib/tenant.js";
import { validate, createStockCheckSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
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
      const result = await createStockCheckDoc(
        getStoreId(req),
        req.user,
        req.body,
        getUserBranch(req),
      );
      if (result.error) return res.status(result.status).json({ error: result.error });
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
  async (req, res) => {
    try {
      const result = await deleteStockCheckDoc(getStoreId(req), req.params.id, getUserBranch(req));
      if (result.error) return res.status(result.status).json({ error: result.error });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

export default router;
