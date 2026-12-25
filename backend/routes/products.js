import express from "express";
import { getStoreId, getUserBranch, isHeadStorePrivileged } from "../lib/tenant.js";
import { validate, productSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import productsImportRouter from "./productsImport.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";
import {
  createOrMergeProduct,
  deleteStoreProduct,
  queryStoreProducts,
  updateStoreProduct,
} from "../services/productRouteHelpers.js";

const router = express.Router();

// GET PRODUCTS (with pagination & filters)
router.get("/", authenticateToken, requirePermission("/products"), async (req, res) => {
  const storeId = getStoreId(req);
  const canSeeCost = isHeadStorePrivileged(req.user);
  try {
    const result = await queryStoreProducts({ storeId, canSeeCost, query: req.query });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST CREATE PRODUCT
router.post(
  "/",
  authenticateToken,
  requirePermission("/products"),
  validate(productSchema),
  async (req, res) => {
    if (getUserBranch(req)) {
      return res.status(403).json({ error: "Tovarlar va narxlarni faqat Bosh do'kon boshqaradi" });
    }
    const storeId = getStoreId(req);
    const productData = {
      ...req.body,
      id: req.body.id || `prd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    try {
      const result = await createOrMergeProduct({ storeId, productData, reqUser: req.user });
      return res.json(result);
    } catch (error) {
      console.error("❌ [Products POST] Xatolik:", error.message);
      return res.status(500).json({ error: error.message });
    }
  },
);

// PUT UPDATE PRODUCT
router.put(
  "/:id",
  authenticateToken,
  requirePermission("/products"),
  validate(productSchema.partial()),
  async (req, res) => {
    if (getUserBranch(req)) {
      return res
        .status(403)
        .json({ error: "Tovarlar va narxlarni faqat Bosh do'kon tahrirlay oladi" });
    }
    const { id } = req.params;
    const storeId = getStoreId(req);
    try {
      const updated = await updateStoreProduct({
        storeId,
        id,
        updates: req.body,
        reqUser: req.user,
      });
      if (!updated) return res.status(404).json({ error: "Tovar topilmadi" });
      return res.json(updated);
    } catch (error) {
      console.error("❌ [Products PUT] Xatolik:", error.message);
      return res.status(500).json({ error: error.message });
    }
  },
);

// DELETE PRODUCT
router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/products"),
  requireDeleteReason,
  async (req, res) => {
    if (getUserBranch(req)) {
      return res.status(403).json({ error: "Tovarlarni faqat Bosh do'kon o'chira oladi" });
    }
    const { id } = req.params;
    const storeId = getStoreId(req);
    try {
      const prodRow = await deleteStoreProduct({ storeId, id });
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "product",
        entityId: id,
        label: prodRow?.name ? `Tovar: ${prodRow.name}` : `Tovar (${id})`,
        alertKind: "product_delete",
        extraLines: prodRow ? [`📦 Qoldiq: <b>${Number(prodRow.quantity || 0)} dona</b>`] : [],
      });
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.use("/", productsImportRouter);

export default router;
