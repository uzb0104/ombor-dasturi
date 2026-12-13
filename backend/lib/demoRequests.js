import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "./db.js";
import { recordSaasAudit } from "./saasAudit.js";

export function isDemoTableMissing(error) {
  if (!error) return false;
  const msg = String(error.message || "");
  return error.code === "42P01" || error.code === "PGRST205" || msg.includes("saas_demo_requests");
}

export function toFeDemoRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || "",
    phone: row.phone || "",
    storeName: row.store_name ?? row.storeName ?? "",
    branchesCount: Number(row.branches_count ?? row.branchesCount ?? 1),
    plan: row.plan || "Pro",
    note: row.note || "",
    status: row.status || "Yangi",
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}

export async function listDemoRequests() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("saas_demo_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      if (isDemoTableMissing(error)) {
        return { requests: [], tableMissing: true };
      }
      throw error;
    }
    return { requests: (data || []).map(toFeDemoRequest), tableMissing: false };
  }

  const db = readLocalDb();
  const requests = (db.saas_demo_requests || [])
    .map(toFeDemoRequest)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return { requests, tableMissing: false };
}

export async function createDemoRequest(payload) {
  const id = `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const item = {
    id,
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    storeName: (payload.storeName || "").trim(),
    branchesCount: Math.max(1, Number(payload.branchesCount) || 1),
    plan: (payload.plan || "Pro").trim(),
    note: (payload.note || "").trim(),
    status: "Yangi",
    createdAt: nowIso,
  };

  let saved = item;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("saas_demo_requests")
      .insert([
        {
          id,
          name: item.name,
          phone: item.phone,
          store_name: item.storeName,
          branches_count: item.branchesCount,
          plan: item.plan,
          note: item.note,
          status: item.status,
        },
      ])
      .select()
      .single();

    if (error) {
      if (!isDemoTableMissing(error)) throw error;
    } else if (data) {
      saved = toFeDemoRequest(data);
    }
  } else {
    const db = readLocalDb();
    if (!Array.isArray(db.saas_demo_requests)) db.saas_demo_requests = [];
    db.saas_demo_requests.unshift(item);
    writeLocalDb(db);
  }

  await recordSaasAudit({
    actorId: "landing",
    actorName: item.name,
    action: "demo_request",
    summary: `Saytdan demo ariza: ${item.name} (${item.phone})${item.storeName ? ` · ${item.storeName}` : ""} · ${item.plan}`,
  });

  return saved;
}

export async function updateDemoRequestStatus(id, status) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("saas_demo_requests")
      .update({ status })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return toFeDemoRequest(data);
  }

  const db = readLocalDb();
  if (!Array.isArray(db.saas_demo_requests)) db.saas_demo_requests = [];
  const idx = db.saas_demo_requests.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  db.saas_demo_requests[idx] = { ...db.saas_demo_requests[idx], status };
  writeLocalDb(db);
  return toFeDemoRequest(db.saas_demo_requests[idx]);
}

export async function deleteDemoRequest(id) {
  if (isSupabaseConfigured) {
    const { error } = await supabaseClient.from("saas_demo_requests").delete().eq("id", id);
    if (error) throw error;
    return true;
  }

  const db = readLocalDb();
  db.saas_demo_requests = (db.saas_demo_requests || []).filter((r) => r.id !== id);
  writeLocalDb(db);
  return true;
}
