import express from "express";
import { getRequestBranch, getStoreId, getUserBranch } from "../lib/tenant.js";
import { validate, createTransferSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import {
  cancelTransferDoc,
  confirmTransferDoc,
  createTransferDoc,
  deleteTransferDoc,
  listTransfers,
} from "../services/transfersService.js";

const router = express.Router();

router.get("/", authenticateToken, requirePermission("/transfers"), async (req, res) => {
  try {
    const result = await listTransfers(getStoreId(req), getRequestBranch(req));
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requirePermission("/transfers"),
  validate(createTransferSchema),
  async (req, res) => {
    try {
      const callerBranch = getUserBranch(req);
      if (
        callerBranch &&
        req.body.fromBranch !== callerBranch &&
        req.body.toBranch !== callerBranch
      ) {
        return res.status(403).json({
          error: "Faqat o'zingizning filialingiz ishtirokida ko'chirish yaratishingiz mumkin",
        });
      }
      const result = await createTransferDoc(getStoreId(req), req.user, req.body);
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
  requirePermission("/transfers"),
  async (req, res) => {
    try {
      const result = await confirmTransferDoc(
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

router.post("/:id/cancel", authenticateToken, requirePermission("/transfers"), async (req, res) => {
  try {
    const result = await cancelTransferDoc(getStoreId(req), req.params.id, getUserBranch(req));
    if (result.error) return res.status(result.status).json({ error: result.error });
    return res.json(result.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", authenticateToken, requirePermission("/transfers"), async (req, res) => {
  try {
    const result = await deleteTransferDoc(getStoreId(req), req.params.id, getUserBranch(req));
    if (result.error) return res.status(result.status).json({ error: result.error });
    return res.json(result.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
