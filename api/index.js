import app from "../backend/server.js";

export default function handler(req, res) {
  try {
    return app(req, res);
  } catch (err) {
    console.error("❌ Vercel API handler xatosi:", err?.message || err);
    if (String(req?.url || "").includes("/api/telegram/webhook")) {
      return res.status(200).json({ ok: true });
    }
    return res.status(500).json({ error: err?.message || "Ichki server xatosi" });
  }
}
