import express from "express";
import { DEFAULT_STORE_ID } from "../../lib/tenant.js";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { isDemoStore } from "../../lib/demoStore.js";
import { deleteStoreCascade, fetchAllStoresEnriched, fetchStoreDetails } from "./tenantService.js";

const router = express.Router();

router.get("/", authenticateToken, requireRole("SuperAdmin"), async (_req, res) => {
  try {
    return res.json(await fetchAllStoresEnriched());
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.get("/:id/details", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  try {
    const details = await fetchStoreDetails(req.params.id);
    if (!details) return res.status(404).json({ error: "Do'kon topilmadi" });
    return res.json(details);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", authenticateToken, requireRole("SuperAdmin"), async (req, res) => {
  const { id } = req.params;
  if (id === DEFAULT_STORE_ID) {
    return res.status(400).json({ error: "Asosiy do'konni o'chirib bo'lmaydi" });
  }
  if (isDemoStore(id)) {
    return res.status(400).json({ error: "Umumiy Demo do'konni o'chirib bo'lmaydi" });
  }
  try {
    await deleteStoreCascade(id, req.user);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
