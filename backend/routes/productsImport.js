import express from "express";
import { getStoreId, getUserBranch, isHeadStorePrivileged } from "../lib/tenant.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { fetchPriceHistory } from "../services/priceHistoryService.js";
import { bulkImportProducts } from "../services/productService.js";

const router = express.Router();

function filterPriceHistoryForUser(list, reqUser) {
  if (isHeadStorePrivileged(reqUser)) return list;
  return (list || []).filter((entry) => entry?.field !== "buy_price");
}

router.get(
  "/price-history",
  authenticateToken,
  requirePermission("/products"),
  async (req, res) => {
    const storeId = getStoreId(req);
    try {
      const list = await fetchPriceHistory(req.query.productId, req.query.limit, storeId);
      res.json(filterPriceHistoryForUser(list, req.user));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.get(
  "/:id/price-history",
  authenticateToken,
  requirePermission("/products"),
  async (req, res) => {
    const storeId = getStoreId(req);
    try {
      const list = await fetchPriceHistory(req.params.id, req.query.limit, storeId);
      res.json(filterPriceHistoryForUser(list, req.user));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

router.post("/import", authenticateToken, requirePermission("/products"), async (req, res) => {
  if (getUserBranch(req)) {
    return res
      .status(403)
      .json({ error: "Tovarlarni import qilish faqat Bosh do'kon uchun ruxsat etilgan" });
  }
  const storeId = getStoreId(req);
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ error: "Import ro'yxati bo'sh" });
  if (items.length > 20000) {
    return res
      .status(413)
      .json({ error: "Bir importda ko'pi bilan 20000 ta mahsulot yuborish mumkin" });
  }

  const result = await bulkImportProducts(items, req.user, storeId);
  res.json(result);
});

export default router;
