import express from "express";
import { authenticateToken, requireRole } from "../../middleware/auth.js";
import { recordSaasAudit } from "../../lib/saasAudit.js";
import {
  deleteSupportThread,
  fetchTelegramPhotoBuffer,
  getSupportThreadMessages,
  listSupportThreads,
  sendSupportAdminReply,
  updateSupportThreadStatus,
} from "../../lib/telegram/supportChat.js";

const router = express.Router();

// LIST ALL SUPPORT CHAT THREADS
router.get(
  "/support-chat/threads",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (_req, res) => {
    try {
      const result = await listSupportThreads();
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// GET THREAD MESSAGES (marks unread=0)
router.get(
  "/support-chat/threads/:chatId",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    try {
      const result = await getSupportThreadMessages(req.params.chatId);
      if (!result.thread && !result.tableMissing) {
        return res.status(404).json({ error: "Suhbat topilmadi" });
      }
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// REPLY TO THREAD VIA TELEGRAM BOT
router.post(
  "/support-chat/threads/:chatId/reply",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    try {
      const result = await sendSupportAdminReply({
        chatId: req.params.chatId,
        adminName: req.user?.name || "SuperAdmin",
        text: req.body?.text,
      });
      if (result.error) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      await recordSaasAudit({
        actorId: req.user?.id,
        actorName: req.user?.name,
        action: "support_chat_reply",
        targetStoreId: result.thread?.storeId || undefined,
        targetStoreName: result.thread?.storeName || result.thread?.chatLabel || "",
        summary: `Telegram bot orqali javob yuborildi (${result.thread?.chatLabel || req.params.chatId})`,
      });
      return res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// UPDATE THREAD STATUS (open / closed)
router.put(
  "/support-chat/threads/:chatId/status",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    try {
      const thread = await updateSupportThreadStatus(req.params.chatId, req.body?.status);
      if (!thread) return res.status(404).json({ error: "Suhbat topilmadi" });
      return res.json({ thread });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DELETE THREAD
router.delete(
  "/support-chat/threads/:chatId",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    try {
      await deleteSupportThread(req.params.chatId);
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// PROXY TELEGRAM SCREENSHOT PHOTO SECURELY
router.get(
  "/support-chat/photo/:fileId",
  authenticateToken,
  requireRole("SuperAdmin"),
  async (req, res) => {
    try {
      const file = await fetchTelegramPhotoBuffer(req.params.fileId);
      if (!file) return res.status(404).json({ error: "Rasm topilmadi" });
      res.setHeader("Content-Type", file.contentType);
      res.setHeader("Cache-Control", "private, max-age=3600");
      return res.send(file.buffer);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
