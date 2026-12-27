import express from "express";
import {
  belongsToBranch,
  getRequestBranch,
  getStoreId,
  getUserBranch,
  getWriteBranch,
} from "../lib/tenant.js";
import { validate, customerOrderSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { listCustomerOrders, persistCustomerOrders } from "../services/ordersService.js";

const router = express.Router();

router.get(
  "/",
  authenticateToken,
  requirePermission(["/sales:pos", "/sales:orders"]),
  async (req, res) => {
    try {
      const activeBranch = getRequestBranch(req);
      const orders = await listCustomerOrders(getStoreId(req));
      return res.json(orders.filter((o) => belongsToBranch(o, activeBranch)));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.post(
  "/",
  authenticateToken,
  requirePermission(["/sales:pos", "/sales:orders"]),
  validate(customerOrderSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    const branch = getWriteBranch(req);
    try {
      const current = await listCustomerOrders(storeId);
      const nextOrder = {
        ...req.body,
        id: req.body.id || `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: req.body.createdAt || new Date().toISOString(),
        branch: req.body.branch || branch,
        status: req.body.status || "Band qilingan",
      };
      await persistCustomerOrders(storeId, [nextOrder, ...current]);
      return res.json(nextOrder);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.put(
  "/:orderId",
  authenticateToken,
  requirePermission(["/sales:pos", "/sales:orders"]),
  validate(customerOrderSchema.partial()),
  async (req, res) => {
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    const { orderId } = req.params;
    try {
      const current = await listCustomerOrders(storeId);
      const found = current.find((o) => o.id === orderId);
      if (!found) return res.status(404).json({ error: "Buyurtma topilmadi" });
      if (callerBranch && !belongsToBranch(found, callerBranch)) {
        return res
          .status(403)
          .json({ error: "Boshqa filial buyurtmasini o'zgartirish mumkin emas" });
      }
      const updatedOrder = { ...found, ...req.body, id: orderId };
      const nextList = current.map((o) => (o.id === orderId ? updatedOrder : o));
      await persistCustomerOrders(storeId, nextList);
      return res.json(updatedOrder);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

router.delete(
  "/:orderId",
  authenticateToken,
  requirePermission(["/sales:pos", "/sales:orders"]),
  async (req, res) => {
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    const { orderId } = req.params;
    try {
      const current = await listCustomerOrders(storeId);
      const found = current.find((o) => o.id === orderId);
      if (callerBranch && found && !belongsToBranch(found, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial buyurtmasini o'chirish mumkin emas" });
      }
      const nextList = current.filter((o) => o.id !== orderId);
      await persistCustomerOrders(storeId, nextList);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
);

export default router;
