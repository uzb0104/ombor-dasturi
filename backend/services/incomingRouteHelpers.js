import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  fetchAllSupabaseRows,
} from "../lib/db.js";
import { toFeIncoming, toDbIncoming } from "../lib/mappers.js";
import { belongsToStore, belongsToBranch, storeCacheKey } from "../lib/tenant.js";
import { applyBranchStockDelta, isBranchColMissing } from "../lib/branchDb.js";
import { formatSomPlain, notifyStoreOperation } from "../lib/storeActivity.js";
import { escapeTgHtml } from "../lib/telegram.js";
import { clearIncomingCaches, syncAppliedIncomingEdit } from "./incomingService.js";

/** Lists store incoming records filtered by active branch. */
export async function listIncomingForStore(storeId, activeBranch) {
  const cacheKey = storeCacheKey(storeId, "incoming");
  const cached = await getCached(cacheKey);
  if (cached) return cached.filter((x) => belongsToBranch(x, activeBranch));

  if (isSupabaseConfigured) {
    const { data, error } = await fetchAllSupabaseRows((from, to) =>
      supabaseClient
        .from("incoming")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .range(from, to),
    );
    if (error) throw error;
    const mapped = (data || []).map(toFeIncoming);
    await setCached(cacheKey, mapped);
    return mapped.filter((x) => belongsToBranch(x, activeBranch));
  }

  const db = readLocalDb();
  const filtered = (db.incoming || [])
    .filter((x) => belongsToStore(x, storeId))
    .map((x) => ({ ...x, branch: x.branch || "Asosiy ombor" }));
  await setCached(cacheKey, filtered);
  return filtered.filter((x) => belongsToBranch(x, activeBranch));
}

function notifyIncomingOp(storeId, reqUser, title, icon, item, branchOverride = "") {
  notifyStoreOperation(storeId, reqUser, {
    icon,
    title,
    branch: item.branch || branchOverride,
    lines: [
      `🔢 Miqdor: <b>${Number(item.qty || 0)} dona</b>`,
      `💰 Summa: <b>${formatSomPlain(Number(item.qty || 0) * Number(item.buyPrice || 0))}</b>`,
      item.invoice ? `🧾 Nakladnoy: <code>${escapeTgHtml(item.invoice)}</code>` : "",
    ],
  });
}

/** Creates an incoming stock record (pending or immediately applied). */
export async function createIncomingRecord({ storeId, branch, incoming, reqUser }) {
  if (isSupabaseConfigured) {
    let savedData = null;
    if (incoming.status === "applied") {
      const dbObj = { ...toDbIncoming(incoming), store_id: storeId };
      const { error: transactionError } = await supabaseClient.rpc("create_incoming_atomic", {
        p_incoming: dbObj,
      });
      if (transactionError) throw transactionError;
      try {
        await supabaseClient
          .from("incoming")
          .update({ branch })
          .eq("id", incoming.id)
          .eq("store_id", storeId);
      } catch {
        // branch ustuni yo'q bo'lsa
      }
      await applyBranchStockDelta(
        storeId,
        branch,
        { [incoming.productId]: Number(incoming.qty || 0) },
        { alreadyAdjustedTotal: true },
      );
      const { data, error } = await supabaseClient
        .from("incoming")
        .select("*")
        .eq("id", incoming.id)
        .single();
      if (error) throw error;
      savedData = data;
    } else {
      const dbObj = { ...toDbIncoming(incoming), store_id: storeId };
      let { data, error } = await supabaseClient.from("incoming").insert(dbObj).select().single();
      if (error && (error.code === "42703" || error.code === "PGRST204")) {
        delete dbObj.status;
        delete dbObj.buy_price_usd;
        delete dbObj.currency;
        if (isBranchColMissing(error)) delete dbObj.branch;
        const retry = await supabaseClient.from("incoming").insert(dbObj).select().single();
        if (retry.error) throw retry.error;
        data = retry.data;
      } else if (error) {
        throw error;
      }
      savedData = data;
    }

    await clearIncomingCaches(storeId);
    const feItem = toFeIncoming(savedData);
    if (incoming.status) feItem.status = incoming.status;
    notifyIncomingOp(storeId, reqUser, "Yangi kirim kiritildi", "📥", feItem, branch);
    return feItem;
  }

  const db = readLocalDb();
  if (!db.incoming) db.incoming = [];
  if (incoming.status === "applied") {
    await applyBranchStockDelta(
      storeId,
      branch,
      { [incoming.productId]: Number(incoming.qty || 0) },
      { alreadyAdjustedTotal: false, localDb: db },
    );
  }
  db.incoming.unshift(incoming);
  writeLocalDb(db);
  await clearIncomingCaches(storeId);
  notifyIncomingOp(storeId, reqUser, "Yangi kirim kiritildi", "📥", incoming, branch);
  return incoming;
}

/** Updates an incoming stock record and synchronizes inventory deltas if applied. */
export async function updateIncomingRecord({ storeId, id, callerBranch, updates, reqUser }) {
  if (isSupabaseConfigured) {
    const { data: oldInc, error: selectErr } = await supabaseClient
      .from("incoming")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (selectErr || !oldInc) return { status: 404, error: "Kirim topilmadi" };
    if (callerBranch && (oldInc.branch || "Asosiy ombor") !== callerBranch) {
      return { status: 403, error: "Boshqa filial kirimini tahrirlash ruxsati yo'q" };
    }

    const oldFe = toFeIncoming(oldInc);
    const dbObj = toDbIncoming(updates);
    delete dbObj.id;
    let { data: updatedInc, error: updateErr } = await supabaseClient
      .from("incoming")
      .update(dbObj)
      .eq("id", id)
      .eq("store_id", storeId)
      .select()
      .single();
    if (updateErr && (updateErr.code === "42703" || updateErr.code === "PGRST204")) {
      delete dbObj.status;
      delete dbObj.buy_price_usd;
      delete dbObj.currency;
      const retry = await supabaseClient
        .from("incoming")
        .update(dbObj)
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (retry.error) throw retry.error;
      updatedInc = retry.data;
    } else if (updateErr) {
      throw updateErr;
    }

    const newFe = toFeIncoming(updatedInc);
    await syncAppliedIncomingEdit(storeId, oldFe, newFe);
    await clearIncomingCaches(storeId);
    notifyIncomingOp(storeId, reqUser, "Kirim tahrirlandi", "✏️", newFe);
    return { status: 200, data: newFe };
  }

  const db = readLocalDb();
  const oldIdx = (db.incoming || []).findIndex((x) => x.id === id && belongsToStore(x, storeId));
  if (oldIdx === -1) return { status: 404, error: "Kirim topilmadi" };

  const oldFe = db.incoming[oldIdx];
  if (callerBranch && !belongsToBranch(oldFe, callerBranch)) {
    return { status: 403, error: "Boshqa filial kirimini tahrirlash ruxsati yo'q" };
  }
  const newFe = {
    ...oldFe,
    ...updates,
    branch: updates.branch || oldFe.branch || "Asosiy ombor",
    storeId,
  };

  await syncAppliedIncomingEdit(storeId, oldFe, newFe, db);
  db.incoming[oldIdx] = newFe;
  writeLocalDb(db);
  await clearIncomingCaches(storeId);
  notifyIncomingOp(storeId, reqUser, "Kirim tahrirlandi", "✏️", newFe);
  return { status: 200, data: newFe };
}

/** Deletes an incoming record and reverts inventory if already applied. */
export async function deleteIncomingRecord({ storeId, id, callerBranch }) {
  if (isSupabaseConfigured) {
    const { data: inc } = await supabaseClient
      .from("incoming")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (!inc) return { status: 404, error: "Kirim topilmadi" };
    if (callerBranch && (inc.branch || "Asosiy ombor") !== callerBranch) {
      return { status: 403, error: "Boshqa filial kirimini o'chirish ruxsati yo'q" };
    }

    const feInc = toFeIncoming(inc);
    if (feInc.status !== "pending") {
      await supabaseClient.rpc("decrement_product_qty", {
        p_id: feInc.productId,
        p_qty: feInc.qty,
      });
      await applyBranchStockDelta(
        storeId,
        feInc.branch || "Asosiy ombor",
        { [feInc.productId]: -feInc.qty },
        { alreadyAdjustedTotal: true },
      );
    }

    await supabaseClient.from("incoming").delete().eq("id", id).eq("store_id", storeId);
    await clearIncomingCaches(storeId);
    return { status: 200, data: feInc };
  }

  const db = readLocalDb();
  const inc = (db.incoming || []).find((x) => x.id === id && belongsToStore(x, storeId));
  if (!inc) return { status: 404, error: "Kirim topilmadi" };
  if (callerBranch && !belongsToBranch(inc, callerBranch)) {
    return { status: 403, error: "Boshqa filial kirimini o'chirish ruxsati yo'q" };
  }

  if (inc.status !== "pending") {
    await applyBranchStockDelta(
      storeId,
      inc.branch || "Asosiy ombor",
      { [inc.productId]: -inc.qty },
      { alreadyAdjustedTotal: false, localDb: db },
    );
  }

  db.incoming = db.incoming.filter((x) => !(x.id === id && belongsToStore(x, storeId)));
  writeLocalDb(db);
  await clearIncomingCaches(storeId);
  return { status: 200, data: inc };
}
