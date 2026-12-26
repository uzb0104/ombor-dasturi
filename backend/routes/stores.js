import express from "express";
import billingRouter from "./stores/billing.js";
import commsRouter from "./stores/comms.js";
import supportChatRouter from "./stores/supportChat.js";
import tenantMutationsRouter from "./stores/tenantMutations.js";
import tenantsRouter from "./stores/tenants.js";

const router = express.Router();

// Mount static sub-routes before parameterized /:id routes
router.use(commsRouter);
router.use(supportChatRouter);
router.use(billingRouter);
router.use(tenantMutationsRouter);
router.use(tenantsRouter);

export default router;
