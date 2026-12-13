import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "./db.js";
import { normalizeBranchStock } from "./branchStock.js";
import { DEFAULT_STORE_BRANCHES, belongsToStore, getLocalStoreConstants } from "./tenant.js";

export function isBranchColMissing(error) {
  if (!error) return false;
  const msg = String(error.message || "");
  return (
    (error.code === "42703" || error.code === "PGRST204") && msg.toLowerCase().includes("branch")
  );
}

export function isBranchStockColMissing(error) {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    String(error.message || "").includes("branch_stock")
  );
}

export async function safeSupabaseInsertWithBranch(table, row) {
  const { data, error } = await supabaseClient.from(table).insert([row]).select().single();
  if (error && isBranchColMissing(error)) {
    const clean = { ...row };
    delete clean.branch;
    const retry = await supabaseClient.from(table).insert([clean]).select().single();
    if (retry.error) throw retry.error;
    return retry.data;
  }
  if (error) throw error;
  return data;
}

export async function getStoreBranchNames(storeId) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("branches")
      .select("name")
      .eq("store_id", storeId);
    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map((b) => b.name);
    }
    return [...DEFAULT_STORE_BRANCHES];
  }
  const db = readLocalDb();
  return getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
}

/**
 * Filial kesimida branch_stock va/yoki quantity ni yangilaydi.
 * `deltas`: Map<productId, number> (musbat = kirim/qaytarish, manfiy = sotuv/chiqim).
 * `alreadyAdjustedTotal`: agar true bo'lsa, SQL RPC products.quantity ni allaqachon o'zgartirgan bo'ladi.
 */
export async function applyBranchStockDelta(
  storeId,
  branch,
  deltas,
  { alreadyAdjustedTotal = false, localDb = null } = {},
) {
  const entries = Object.entries(deltas).filter(([, d]) => Number(d) !== 0);
  if (entries.length === 0) return;

  const branches = await getStoreBranchNames(storeId);
  const targetBranch = branch || branches[0] || "Asosiy ombor";

  if (isSupabaseConfigured) {
    for (const [productId, rawDelta] of entries) {
      const delta = Number(rawDelta) || 0;
      const { data: prod, error: fetchErr } = await supabaseClient
        .from("products")
        .select("id, quantity, branch_stock")
        .eq("id", productId)
        .eq("store_id", storeId)
        .maybeSingle();
      if (fetchErr || !prod) continue;

      const currentQty = Math.max(0, Number(prod.quantity) || 0);
      const preTotalQty = alreadyAdjustedTotal ? Math.max(0, currentQty - delta) : currentQty;
      const nextStock = normalizeBranchStock({ ...prod, quantity: preTotalQty }, branches);

      const nextBranchQty = Math.max(0, (Number(nextStock[targetBranch]) || 0) + delta);
      if (nextBranchQty > 0) nextStock[targetBranch] = nextBranchQty;
      else delete nextStock[targetBranch];

      const patch = alreadyAdjustedTotal
        ? { branch_stock: nextStock }
        : {
            quantity: Math.max(0, currentQty + delta),
            branch_stock: nextStock,
          };

      const { error: updErr } = await supabaseClient
        .from("products")
        .update(patch)
        .eq("id", productId)
        .eq("store_id", storeId);

      if (updErr && !alreadyAdjustedTotal) {
        // Agar branch_stock ustuni yo'q bo'lsa faqat quantity yangilanadi
        await supabaseClient
          .from("products")
          .update({ quantity: patch.quantity })
          .eq("id", productId)
          .eq("store_id", storeId);
      }
    }
    return;
  }

  const db = localDb || readLocalDb();
  const deltaMap = new Map(entries.map(([id, d]) => [id, Number(d) || 0]));
  db.products = (db.products || []).map((p) => {
    if (!belongsToStore(p, storeId) || !deltaMap.has(p.id)) return p;
    const delta = deltaMap.get(p.id);
    const currentQty = Math.max(0, Number(p.quantity) || 0);
    const preTotalQty = alreadyAdjustedTotal ? Math.max(0, currentQty - delta) : currentQty;
    const nextStock = normalizeBranchStock({ ...p, quantity: preTotalQty }, branches);
    const nextBranchQty = Math.max(0, (Number(nextStock[targetBranch]) || 0) + delta);
    if (nextBranchQty > 0) nextStock[targetBranch] = nextBranchQty;
    else delete nextStock[targetBranch];

    return {
      ...p,
      quantity: alreadyAdjustedTotal ? currentQty : Math.max(0, currentQty + delta),
      branchStock: nextStock,
    };
  });
  if (!localDb) {
    writeLocalDb(db);
  }
}
