import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "../../lib/db.js";
import { toFeProduct, toFeSale } from "../../lib/mappers.js";
import { belongsToStore } from "../../lib/tenant.js";
import { normalizeBranchStock } from "../../lib/branchStock.js";
import {
  clearReturnCaches,
  getStoreBranches,
  isBranchStockColMissing,
  toFeReturn,
} from "./helpers.js";

export async function deleteReturnDoc(storeId, id, callerBranch = null) {
  let existing = null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("sale_returns")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (error) throw error;
    existing = toFeReturn(data);
  } else {
    const db = readLocalDb();
    const found = (db.sale_returns || []).find((r) => r.id === id && belongsToStore(r, storeId));
    existing = toFeReturn(found);
  }

  if (!existing) return { status: 404, error: "Qaytarish hujjati topilmadi" };
  if (callerBranch && existing.branch !== callerBranch) {
    return { status: 403, error: "Boshqa filial qaytarish hujjatini o'chirish mumkin emas" };
  }

  const branches = await getStoreBranches(storeId);
  const updatedProducts = [];
  let updatedSale = null;
  let updatedCustomer = null;

  if (isSupabaseConfigured) {
    for (const it of existing.items || []) {
      const { data: prodRow } = await supabaseClient
        .from("products")
        .select("*")
        .eq("id", it.productId)
        .eq("store_id", storeId)
        .maybeSingle();
      if (prodRow) {
        const prod = toFeProduct(prodRow);
        const nextQty = Math.max(0, Number(prod.quantity || 0) - Number(it.qty || 0));
        const nextBs = normalizeBranchStock(prod, branches);
        const branchNext = Math.max(0, Number(nextBs[existing.branch] || 0) - Number(it.qty || 0));
        if (branchNext > 0) nextBs[existing.branch] = branchNext;
        else delete nextBs[existing.branch];

        let updRes = await supabaseClient
          .from("products")
          .update({ quantity: nextQty, branch_stock: nextBs })
          .eq("id", prod.id)
          .eq("store_id", storeId)
          .select()
          .single();
        if (updRes.error && isBranchStockColMissing(updRes.error)) {
          updRes = await supabaseClient
            .from("products")
            .update({ quantity: nextQty })
            .eq("id", prod.id)
            .eq("store_id", storeId)
            .select()
            .single();
        }
        if (!updRes.error && updRes.data) updatedProducts.push(toFeProduct(updRes.data));
      }
    }

    const { data: saleRow } = await supabaseClient
      .from("sales")
      .select("*")
      .eq("id", existing.saleId)
      .eq("store_id", storeId)
      .maybeSingle();
    if (saleRow) {
      const nextSaleTotal = Number(saleRow.total || 0) + existing.totalRefund;
      const nextPaid =
        saleRow.payment_type === "Qarz"
          ? Number(saleRow.paid || 0)
          : Math.min(nextSaleTotal, Number(saleRow.paid || 0) + existing.totalRefund);
      const { data: savedSale } = await supabaseClient
        .from("sales")
        .update({
          total: nextSaleTotal,
          profit: Number(saleRow.profit || 0) + existing.profitReduction,
          paid: nextPaid,
        })
        .eq("id", existing.saleId)
        .eq("store_id", storeId)
        .select()
        .single();
      if (savedSale) {
        const { data: saleItems } = await supabaseClient
          .from("sale_items")
          .select("*")
          .eq("sale_id", existing.saleId);
        updatedSale = toFeSale(savedSale, saleItems || []);
      }
    }

    if (existing.customerId) {
      const { data: custRow } = await supabaseClient
        .from("customers")
        .select("*")
        .eq("id", existing.customerId)
        .eq("store_id", storeId)
        .maybeSingle();
      if (custRow) {
        const { data: savedCust } = await supabaseClient
          .from("customers")
          .update({
            debt: Number(custRow.debt || 0) + existing.debtReduction,
            total_purchases: Number(custRow.total_purchases || 0) + existing.totalRefund,
          })
          .eq("id", existing.customerId)
          .eq("store_id", storeId)
          .select()
          .single();
        if (savedCust) {
          updatedCustomer = {
            id: savedCust.id,
            name: savedCust.name,
            phone: savedCust.phone,
            address: savedCust.address,
            vehicle: savedCust.vehicle,
            totalPurchases: Number(savedCust.total_purchases || 0),
            debt: Number(savedCust.debt || 0),
          };
        }
      }
    }

    await supabaseClient.from("sale_returns").delete().eq("id", id).eq("store_id", storeId);
  } else {
    const db = readLocalDb();
    for (const it of existing.items || []) {
      const idx = (db.products || []).findIndex(
        (p) => p.id === it.productId && belongsToStore(p, storeId),
      );
      if (idx !== -1) {
        const prod = db.products[idx];
        const nextBs = normalizeBranchStock(prod, branches);
        const branchNext = Math.max(0, (nextBs[existing.branch] || 0) - Number(it.qty || 0));
        if (branchNext > 0) nextBs[existing.branch] = branchNext;
        else delete nextBs[existing.branch];
        db.products[idx] = {
          ...prod,
          quantity: Math.max(0, Number(prod.quantity || 0) - Number(it.qty || 0)),
          branchStock: nextBs,
        };
        updatedProducts.push(db.products[idx]);
      }
    }

    const saleIdx = (db.sales || []).findIndex(
      (s) => s.id === existing.saleId && belongsToStore(s, storeId),
    );
    if (saleIdx !== -1) {
      const curSale = db.sales[saleIdx];
      const nextSaleTotal = Number(curSale.total || 0) + existing.totalRefund;
      const nextPaid =
        curSale.paymentType === "Qarz"
          ? Number(curSale.paid || 0)
          : Math.min(nextSaleTotal, Number(curSale.paid || 0) + existing.totalRefund);
      db.sales[saleIdx] = {
        ...curSale,
        total: nextSaleTotal,
        profit: Number(curSale.profit || 0) + existing.profitReduction,
        paid: nextPaid,
      };
      updatedSale = db.sales[saleIdx];
    }

    if (existing.customerId) {
      const custIdx = (db.customers || []).findIndex(
        (c) => c.id === existing.customerId && belongsToStore(c, storeId),
      );
      if (custIdx !== -1) {
        const c = db.customers[custIdx];
        db.customers[custIdx] = {
          ...c,
          debt: Number(c.debt || 0) + existing.debtReduction,
          totalPurchases: Number(c.totalPurchases || 0) + existing.totalRefund,
        };
        updatedCustomer = db.customers[custIdx];
      }
    }

    db.sale_returns = (db.sale_returns || []).filter(
      (r) => !(r.id === id && belongsToStore(r, storeId)),
    );
    writeLocalDb(db);
  }

  await clearReturnCaches(storeId);
  return {
    status: 200,
    data: { success: true, updatedSale, updatedProducts, updatedCustomer },
  };
}
