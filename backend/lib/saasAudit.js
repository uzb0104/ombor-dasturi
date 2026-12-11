import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "./db.js";

export function toFeSaasAudit(row) {
  if (!row) return null;
  return {
    id: row.id,
    ts: row.ts,
    actorId: row.actor_id ?? row.actorId ?? "",
    actorName: row.actor_name ?? row.actorName ?? "SuperAdmin",
    action: row.action,
    targetStoreId: row.target_store_id ?? row.targetStoreId ?? null,
    targetStoreName: row.target_store_name ?? row.targetStoreName ?? "",
    summary: row.summary || "",
  };
}

export async function recordSaasAudit({
  actorId = "",
  actorName = "SuperAdmin",
  action,
  targetStoreId = null,
  targetStoreName = "",
  summary = "",
}) {
  const entry = {
    id: `saud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    actorId,
    actorName,
    action,
    targetStoreId,
    targetStoreName,
    summary,
  };
  try {
    if (isSupabaseConfigured) {
      await supabaseClient.from("saas_audit_logs").insert([
        {
          id: entry.id,
          ts: entry.ts,
          actor_id: entry.actorId,
          actor_name: entry.actorName,
          action: entry.action,
          target_store_id: entry.targetStoreId,
          target_store_name: entry.targetStoreName,
          summary: entry.summary,
        },
      ]);
    } else {
      const db = readLocalDb();
      if (!db.saas_audit_logs) db.saas_audit_logs = [];
      db.saas_audit_logs.unshift(entry);
      if (db.saas_audit_logs.length > 2000) {
        db.saas_audit_logs = db.saas_audit_logs.slice(0, 2000);
      }
      writeLocalDb(db);
    }
  } catch {
    // Non-blocking: do not break SaaS mutations if migration hasn't run yet
  }
}
