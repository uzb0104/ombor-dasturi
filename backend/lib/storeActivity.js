import { clearCached, isSupabaseConfigured, readLocalDb, writeLocalDb } from "./db.js";
import { safeSupabaseInsertWithBranch } from "./branchDb.js";
import { toDbAuditLog } from "./mappers.js";
import { storeCacheKey, withStoreId } from "./tenant.js";
import { escapeTgHtml, notifyStoreAlert } from "./telegram.js";

export function formatSomPlain(n) {
  return `${new Intl.NumberFormat("uz-UZ").format(Math.round(Number(n) || 0))} so'm`;
}

function decodeHeaderValue(raw) {
  if (typeof raw !== "string") return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function extractDeleteReason(req) {
  const fromBody = typeof req.body?.reason === "string" ? req.body.reason : "";
  const fromQuery = typeof req.query?.reason === "string" ? req.query.reason : "";
  const fromHeader =
    typeof req.headers?.["x-delete-reason"] === "string"
      ? decodeHeaderValue(req.headers["x-delete-reason"])
      : "";
  return (fromBody || fromQuery || fromHeader).trim();
}

export function requireDeleteReason(req, res, next) {
  const reason = extractDeleteReason(req);
  if (reason.length < 3) {
    return res.status(400).json({
      error: "O'chirish sababi (izoh) kamida 3 ta belgi bo'lishi shart",
    });
  }
  req.deleteReason = reason.slice(0, 500);
  next();
}

async function appendStoreAuditEntry(storeId, req, { action, entity, entityId, summary, branch }) {
  if (!storeId) return;
  const entry = withStoreId(
    {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ts: new Date().toISOString(),
      userId: req.user?.id || "",
      userName: req.user?.name || req.user?.email || "Xodim",
      action,
      entity,
      entityId: String(entityId || ""),
      summary,
      branch: branch || req.user?.branch || null,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      await safeSupabaseInsertWithBranch("audit_logs", {
        ...toDbAuditLog(entry),
        store_id: storeId,
      });
    } else {
      const db = readLocalDb();
      if (!db.audit_logs) db.audit_logs = [];
      db.audit_logs.unshift(entry);
      if (db.audit_logs.length > 2000) db.audit_logs = db.audit_logs.slice(0, 2000);
      writeLocalDb(db);
    }
    await clearCached(storeCacheKey(storeId, "audit_logs"));
  } catch {
    // Audit log yozish asosiy amaliyotni to'xtatmasligi kerak
  }
}

export function recordDeleteAuditAndAlert(
  req,
  {
    storeId,
    entity,
    entityId,
    label,
    amount = null,
    branch = "",
    alertKind = "entity_delete",
    extraLines = [],
  },
) {
  const reason = req.deleteReason || extractDeleteReason(req) || "Ko'rsatilmagan";
  const actor = req.user?.name || req.user?.email || "Xodim";
  const branchName = req.user?.branch || branch;
  const summary = `${label} o'chirildi — Sabab: ${reason}`;

  void appendStoreAuditEntry(storeId, req, {
    action: "delete",
    entity,
    entityId,
    summary,
    branch: branchName,
  });

  const lines = [
    `🚨 <b>O'chirish: ${escapeTgHtml(label)}</b>`,
    `👤 O'chirdi: <b>${escapeTgHtml(actor)}</b>`,
  ];
  if (branchName) lines.push(`🏢 Filial: <b>${escapeTgHtml(branchName)}</b>`);
  if (amount !== null && amount !== undefined && Number(amount) > 0) {
    lines.push(`💰 Summa: <b>${formatSomPlain(amount)}</b>`);
  }
  for (const line of extraLines) {
    if (line) lines.push(line);
  }
  lines.push(`📝 <b>Sabab (izoh):</b> <i>${escapeTgHtml(reason)}</i>`);

  void notifyStoreAlert(storeId, alertKind, lines.join("\n"), {
    forceBranchActivity: Boolean(req.user?.branch),
  });
}

export function notifyStoreOperation(
  storeId,
  user,
  { icon = "📌", title, branch = "", lines = [], alertKind = "operation" },
) {
  const actor = user?.name || user?.email || "Xodim";
  const branchName = user?.branch || branch;
  const isBranchActor = Boolean(user?.branch);
  const fullTitle = isBranchActor ? `Filial (${user.branch}): ${title}` : title;
  const msgLines = [
    `${icon} <b>${escapeTgHtml(fullTitle)}</b>`,
    `👤 Xodim: <b>${escapeTgHtml(actor)}</b>`,
  ];
  if (branchName) msgLines.push(`🏢 Filial: <b>${escapeTgHtml(branchName)}</b>`);
  for (const line of lines) {
    if (line) msgLines.push(line);
  }
  void notifyStoreAlert(storeId, alertKind, msgLines.join("\n"), {
    forceBranchActivity: isBranchActor,
  });
}
