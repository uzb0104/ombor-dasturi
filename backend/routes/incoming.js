import express from "express";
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
import {
  getStoreId,
  getRequestBranch,
  getWriteBranch,
  getUserBranch,
  belongsToStore,
  belongsToBranch,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { applyBranchStockDelta, isBranchColMissing } from "../lib/branchDb.js";
import { validate, incomingSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";
import { escapeTgHtml } from "../lib/telegram.js";
import {
  applyIncomingBatch,
  clearIncomingCaches,
  syncAppliedIncomingEdit,
} from "../services/incomingService.js";

const router = express.Router();

// GET ALL INCOMING
router.get("/", authenticateToken, requirePermission("/incoming"), async (req, res) => {
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  const cacheKey = storeCacheKey(storeId, "incoming");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached.filter((x) => belongsToBranch(x, activeBranch)));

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
      return res.json(mapped.filter((x) => belongsToBranch(x, activeBranch)));
    }

    const db = readLocalDb();
    const filtered = (db.incoming || [])
      .filter((x) => belongsToStore(x, storeId))
      .map((x) => ({ ...x, branch: x.branch || "Asosiy ombor" }));
    await setCached(cacheKey, filtered);
    return res.json(filtered.filter((x) => belongsToBranch(x, activeBranch)));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST NEW INCOMING
router.post(
  "/",
  authenticateToken,
  requirePermission("/incoming"),
  validate(incomingSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    const branch = getWriteBranch(req);
    const i = withStoreId(
      {
        ...req.body,
        branch,
        id: req.body.id || `inc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        status: req.body.status || "pending",
      },
      storeId,
    );
    try {
      if (isSupabaseConfigured) {
        let savedData = null;
        if (i.status === "applied") {
          const dbObj = { ...toDbIncoming(i), store_id: storeId };
          const { error: transactionError } = await supabaseClient.rpc("create_incoming_atomic", {
            p_incoming: dbObj,
          });
          if (transactionError) throw transactionError;
          try {
            await supabaseClient
              .from("incoming")
              .update({ branch })
              .eq("id", i.id)
              .eq("store_id", storeId);
          } catch {
            // branch ustuni yo'q bo'lsa
          }
          await applyBranchStockDelta(
            storeId,
            branch,
            { [i.productId]: Number(i.qty || 0) },
            { alreadyAdjustedTotal: true },
          );
          const { data, error } = await supabaseClient
            .from("incoming")
            .select("*")
            .eq("id", i.id)
            .single();
          if (error) throw error;
          savedData = data;
        } else {
          const dbObj = { ...toDbIncoming(i), store_id: storeId };
          let { data, error } = await supabaseClient
            .from("incoming")
            .insert(dbObj)
            .select()
            .single();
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
        if (i.status) feItem.status = i.status;
        notifyStoreOperation(storeId, req.user, {
          icon: "📥",
          title: "Yangi kirim kiritildi",
          branch: feItem.branch || branch,
          lines: [
            `🔢 Miqdor: <b>${Number(feItem.qty || 0)} dona</b>`,
            `💰 Summa: <b>${formatSomPlain(Number(feItem.qty || 0) * Number(feItem.buyPrice || 0))}</b>`,
            feItem.invoice ? `🧾 Nakladnoy: <code>${escapeTgHtml(feItem.invoice)}</code>` : "",
          ],
        });
        return res.json(feItem);
      }

      const db = readLocalDb();
      if (!db.incoming) db.incoming = [];
      if (i.status === "applied") {
        await applyBranchStockDelta(
          storeId,
          branch,
          { [i.productId]: Number(i.qty || 0) },
          { alreadyAdjustedTotal: false, localDb: db },
        );
      }

      db.incoming.unshift(i);
      writeLocalDb(db);
      await clearIncomingCaches(storeId);
      notifyStoreOperation(storeId, req.user, {
        icon: "📥",
        title: "Yangi kirim kiritildi",
        branch: i.branch || branch,
        lines: [
          `🔢 Miqdor: <b>${Number(i.qty || 0)} dona</b>`,
          `💰 Summa: <b>${formatSomPlain(Number(i.qty || 0) * Number(i.buyPrice || 0))}</b>`,
          i.invoice ? `🧾 Nakladnoy: <code>${escapeTgHtml(i.invoice)}</code>` : "",
        ],
      });
      return res.json(i);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// POST APPLY BATCH (Tovarlar bazasiga o'tkazish / tasdiqlash)
router.post("/apply-batch", authenticateToken, requirePermission("/incoming"), async (req, res) => {
  const storeId = getStoreId(req);
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: "Kirim IDlari tanlanmagan" });
  }

  try {
    const count = await applyIncomingBatch(ids, req.user, storeId, getUserBranch(req));
    notifyStoreOperation(storeId, req.user, {
      icon: "✅",
      title: "Kirimlar omborga tasdiqlandi",
      branch: getUserBranch(req) || "",
      lines: [`📦 Tasdiqlangan kirimlar: <b>${count} ta</b>`],
    });
    res.json({ success: true, count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT EDIT INCOMING
router.put(
  "/:id",
  authenticateToken,
  requirePermission("/incoming"),
  validate(incomingSchema.partial()),
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    const updates = { ...req.body };
    if (callerBranch) updates.branch = callerBranch;

    try {
      if (isSupabaseConfigured) {
        const { data: oldInc, error: selectErr } = await supabaseClient
          .from("incoming")
          .select("*")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (selectErr || !oldInc) return res.status(404).json({ error: "Kirim topilmadi" });
        if (callerBranch && (oldInc.branch || "Asosiy ombor") !== callerBranch) {
          return res.status(403).json({ error: "Boshqa filial kirimini tahrirlash ruxsati yo'q" });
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
        notifyStoreOperation(storeId, req.user, {
          icon: "✏️",
          title: "Kirim tahrirlandi",
          branch: newFe.branch || "",
          lines: [
            `🔢 Miqdor: <b>${Number(newFe.qty || 0)} dona</b>`,
            `💰 Summa: <b>${formatSomPlain(Number(newFe.qty || 0) * Number(newFe.buyPrice || 0))}</b>`,
          ],
        });
        return res.json(newFe);
      }

      const db = readLocalDb();
      const oldIdx = (db.incoming || []).findIndex(
        (x) => x.id === id && belongsToStore(x, storeId),
      );
      if (oldIdx === -1) return res.status(404).json({ error: "Kirim topilmadi" });

      const oldFe = db.incoming[oldIdx];
      if (callerBranch && !belongsToBranch(oldFe, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial kirimini tahrirlash ruxsati yo'q" });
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
      notifyStoreOperation(storeId, req.user, {
        icon: "✏️",
        title: "Kirim tahrirlandi",
        branch: newFe.branch || "",
        lines: [
          `🔢 Miqdor: <b>${Number(newFe.qty || 0)} dona</b>`,
          `💰 Summa: <b>${formatSomPlain(Number(newFe.qty || 0) * Number(newFe.buyPrice || 0))}</b>`,
        ],
      });
      return res.json(newFe);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// DELETE INCOMING
router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/incoming"),
  requireDeleteReason,
  async (req, res) => {
    const { id } = req.params;
    const storeId = getStoreId(req);
    const callerBranch = getUserBranch(req);
    try {
      if (isSupabaseConfigured) {
        const { data: inc } = await supabaseClient
          .from("incoming")
          .select("*")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (!inc) return res.status(404).json({ error: "Kirim topilmadi" });
        if (callerBranch && (inc.branch || "Asosiy ombor") !== callerBranch) {
          return res.status(403).json({ error: "Boshqa filial kirimini o'chirish ruxsati yo'q" });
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
        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "incoming",
          entityId: id,
          label: feInc.invoice ? `Kirim (${feInc.invoice})` : `Kirim (${id})`,
          amount: Number(feInc.qty || 0) * Number(feInc.buyPrice || 0),
          branch: feInc.branch || "",
          extraLines: [`🔢 Miqdor: <b>${feInc.qty} dona</b>`],
        });
        return res.json({ success: true });
      }

      const db = readLocalDb();
      const inc = (db.incoming || []).find((x) => x.id === id && belongsToStore(x, storeId));
      if (!inc) return res.status(404).json({ error: "Kirim topilmadi" });
      if (callerBranch && !belongsToBranch(inc, callerBranch)) {
        return res.status(403).json({ error: "Boshqa filial kirimini o'chirish ruxsati yo'q" });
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
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "incoming",
        entityId: id,
        label: inc.invoice ? `Kirim (${inc.invoice})` : `Kirim (${id})`,
        amount: Number(inc.qty || 0) * Number(inc.buyPrice || 0),
        branch: inc.branch || "",
        extraLines: [`🔢 Miqdor: <b>${inc.qty} dona</b>`],
      });
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
