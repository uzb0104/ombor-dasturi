import express from "express";
import auditAndTicketsRouter from "./commsAuditAndTickets.js";
import platformRouter from "./commsPlatform.js";
import announcementsRouter from "./commsAnnouncements.js";

const router = express.Router();

router.use(auditAndTicketsRouter);
router.use(platformRouter);
router.use(announcementsRouter);

export default router;
