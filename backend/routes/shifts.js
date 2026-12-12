import express from "express";
import { getStoreId } from "../lib/tenant.js";
import { validate, openShiftSchema, closeShiftSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import {
  closeShiftDoc,
  deleteShiftDoc,
  listShifts,
  openShiftDoc,
} from "../services/shiftsService.js";

const router = express.Router();

router.get("/", authenticateToken, requirePermission("/shifts"), async (req, res) => {
  try {
    const result = await listShifts(getStoreId(req));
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
      const result = await openShiftDoc(getStoreId(req), req.user, req.body);
      if (result.error) return res.status(result.status).json({ error: result.error });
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
      const result = await closeShiftDoc(getStoreId(req), req.user, req.params.id, req.body);
      if (result.error) return res.status(result.status).json({ error: result.error });
      return res.json(result.data);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.delete("/:id", authenticateToken, requirePermission("/shifts"), async (req, res) => {
  try {
    const result = await deleteShiftDoc(getStoreId(req), req.params.id);
    if (result.error) return res.status(result.status).json({ error: result.error });
    return res.json(result.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
