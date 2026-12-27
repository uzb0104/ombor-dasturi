import express from "express";
import { getCached } from "../lib/db.js";
import {
  getStoreId,
  getRequestBranch,
  getWriteBranch,
  getUserBranch,
  isHeadStorePrivileged,
  belongsToBranch,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { validate, saleSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";
import salesOrdersRouter from "./salesOrders.js";
import { applySaleCostGuard, applySalesCostVisibility } from "../services/salesService.js";
import {
  createSaleRecord,
  deleteSaleRecord,
  fetchAllSalesForStore,
  queryStoreSales,
  updateSaleRecord,
} from "../services/salesRouteHelpers.js";

const router = express.Router();

// CUSTOMER ORDERS (ZAKAZ / REZERV)
router.use("/orders", salesOrdersRouter);

// GET ALL SALES (or server-side paginated/filtered slice)
router.get("/", authenticateToken, requirePermission("/sales"), async (req, res) => {
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  const canSeeCost = isHeadStorePrivileged(req.user);
  const cacheKey = storeCacheKey(storeId, "sales");
  try {
    const pagedRequest = ["page", "limit", "search", "paymentType", "period", "from", "to"].some(
      (key) => key in req.query,
    );
    if (pagedRequest) {
      const result = await queryStoreSales({
        storeId,
        activeBranch,
        canSeeCost,
        query: req.query,
      });
      return res.json(result);
    }

    const cached = await getCached(cacheKey);
    const fullSales = cached || (await fetchAllSalesForStore(storeId));
    return res.json(
      applySalesCostVisibility(
        fullSales.filter((x) => belongsToBranch(x, activeBranch)),
        canSeeCost,
      ),
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST NEW SALE
router.post(
  "/",
  authenticateToken,
  requirePermission(["/sales:pos", "/sales:orders"]),
  validate(saleSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    const branch = getWriteBranch(req);
    const isMixed = req.body.paymentType === "Aralash";
    const defaultId = `${isMixed ? "sale_mix" : "sale"}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const normalizedId =
      req.body.id && (!isMixed || String(req.body.id).startsWith("sale_mix_"))
        ? req.body.id
        : defaultId;
    const total = Number(req.body.total || 0);
    const rawCash = Math.min(total, Math.max(0, Number(req.body.cashPaid || 0)));
    const rawSale = withStoreId(
      {
        ...req.body,
        branch,
        id: normalizedId,
        ...(isMixed
          ? { cashPaid: rawCash, cardPaid: Math.max(0, total - rawCash), paid: total }
          : {}),
      },
      storeId,
    );
    const guard = await applySaleCostGuard(storeId, req.user, rawSale, rawSale.items);
    if (guard.error) {
      return res.status(400).json({ error: guard.error });
    }
    const items = guard.items;
    const sale = { ...guard.sale, items };

    try {
      const createdRecord = await createSaleRecord({
        storeId,
        branch,
        sale,
        items,
        reqUser: req.user,
      });
      return res.json(
        applySalesCostVisibility([createdRecord], isHeadStorePrivileged(req.user))[0],
      );
    } catch (error) {
      res.status(error.status || 500).json({ error: error.message });
    }
  },
);

// PUT EDIT SALE
router.put(
  "/:id",
  authenticateToken,
  requirePermission("/sales:history"),
  validate(saleSchema.partial()),
  async (req, res) => {
    if (!isHeadStorePrivileged(req.user)) {
      return res.status(403).json({
        error:
          "Sotuv chekini faqat Bosh do'kon Admini tahrirlashi mumkin. Qaytarish uchun Vozvrat bo'limidan foydalaning.",
      });
    }
    const { id } = req.params;
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    const updates = { ...req.body };
    if (callerBranch) updates.branch = callerBranch;

    try {
      const result = await updateSaleRecord({
        storeId,
        id,
        callerBranch,
        updates,
        reqUser: req.user,
      });
      if (result.error) return res.status(result.status).json({ error: result.error });
      return res.json(result.data);
    } catch (error) {
      res.status(error.status || 500).json({ error: error.message });
    }
  },
);

// DELETE SALE
router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/sales:history"),
  requireDeleteReason,
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    try {
      const result = await deleteSaleRecord({ storeId, id, callerBranch });
      if (result.error) return res.status(result.status).json({ error: result.error });

      const deletedSale = result.data;
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "sale",
        entityId: id,
        label: `Sotuv cheki (${id})`,
        amount: deletedSale.total,
        branch: deletedSale.branch || "",
        alertKind: "sale_delete",
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(error.status || 500).json({ error: error.message });
    }
  },
);

export default router;
