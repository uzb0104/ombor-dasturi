import {
  getCached,
  isSupabaseConfigured,
  readLocalDb,
  setCached,
  supabaseClient,
  writeLocalDb,
} from "../lib/db.js";
import { toFeProduct, toFeSale } from "../lib/mappers.js";
import { belongsToBranch, belongsToStore, storeCacheKey } from "../lib/tenant.js";
import { normalizeBranchStock } from "../lib/branchStock.js";
import {
  aggregateItems,
  clearReturnCaches,
  computeReturnCalculations,
  getStoreBranches,
  isBranchStockColMissing,
  isReturnsTableMissing,
  sendReturnAlert,
  toFeReturn,
} from "./returns/helpers.js";
import { deleteReturnDoc } from "./returns/deleteReturn.js";

export { toFeReturn, deleteReturnDoc };

export async function listReturns(storeId, activeBranch = null) {
  const filterByBranch = (list) => list.filter((r) => belongsToBranch(r, activeBranch));
  const cacheKey = storeCacheKey(storeId, "returns");
  const cached = await getCached(cacheKey);
  if (cached) return { returns: filterByBranch(cached) };

  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("sale_returns")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });
    if (error) {
      if (isReturnsTableMissing(error)) {
        return { returns: [], tableMissing: true };
      }
      throw error;
    }
    const returns = (data || []).map(toFeReturn);
    await setCached(cacheKey, returns);
    return { returns: filterByBranch(returns) };
  }

  const db = readLocalDb();
  const returns = (db.sale_returns || [])
    .filter((x) => belongsToStore(x, storeId))
    .map(toFeReturn)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  await setCached(cacheKey, returns);
  return { returns: filterByBranch(returns) };
}

export async function createReturnDoc(storeId, user, payload, callerBranch = null) {
  const {
    id: bodyId,
    saleId,
    branch: requestedBranch,
    date,
    paymentMethod = "Naqd",
    reason = "",
    items: rawItems,
  } = payload;

  const returnId = bodyId || `ret_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const docDate = date || nowIso.split("T")[0];
  const reqItems = aggregateItems(rawItems);

  const branches = await getStoreBranches(storeId);
  const targetBranch = callerBranch || requestedBranch?.trim() || branches[0] || "Asosiy ombor";

  let sale = null;
  let priorReturns = [];
  let customer = null;
  const productMap = new Map();

  if (isSupabaseConfigured) {
    const { data: saleRow, error: saleErr } = await supabaseClient
      .from("sales")
      .select("*")
      .eq("id", saleId)
      .eq("store_id", storeId)
      .maybeSingle();
    if (saleErr) throw saleErr;
    if (!saleRow) return { status: 404, error: "Sotuv topilmadi" };
    if (callerBranch && (saleRow.branch || "Asosiy ombor") !== callerBranch) {
      return { status: 403, error: "Boshqa filial sotuvi bo'yicha vozvrat kiritish ruxsati yo'q" };
    }

    const { data: saleItemRows, error: itemErr } = await supabaseClient
      .from("sale_items")
      .select("*")
      .eq("sale_id", saleId);
    if (itemErr) throw itemErr;
    sale = toFeSale(saleRow, saleItemRows || []);

    const { data: prevRetRows, error: prevErr } = await supabaseClient
      .from("sale_returns")
      .select("*")
      .eq("store_id", storeId)
      .eq("sale_id", saleId);
    if (prevErr) {
      if (isReturnsTableMissing(prevErr)) {
        return {
          status: 400,
          error:
            "Supabase bazasida sale_returns jadvali topilmadi. Avval 10_returns_and_telegram.sql migratsiyasini ishga tushiring.",
        };
      }
      throw prevErr;
    }
    priorReturns = (prevRetRows || []).map(toFeReturn);

    const prodIds = reqItems.map((x) => x.productId);
    const { data: prodRows } = await supabaseClient
      .from("products")
      .select("*")
      .eq("store_id", storeId)
      .in("id", prodIds);
    for (const p of prodRows || []) productMap.set(p.id, toFeProduct(p));

    if (sale.customerId) {
      const { data: custRow } = await supabaseClient
        .from("customers")
        .select("*")
        .eq("id", sale.customerId)
        .eq("store_id", storeId)
        .maybeSingle();
      customer = custRow;
    }
  } else {
    const db = readLocalDb();
    sale = (db.sales || []).find((s) => s.id === saleId && belongsToStore(s, storeId));
    if (!sale) return { status: 404, error: "Sotuv topilmadi" };
    if (callerBranch && !belongsToBranch(sale, callerBranch)) {
      return { status: 403, error: "Boshqa filial sotuvi bo'yicha vozvrat kiritish ruxsati yo'q" };
    }

    priorReturns = (db.sale_returns || [])
      .filter((r) => belongsToStore(r, storeId) && (r.saleId || r.sale_id) === saleId)
      .map(toFeReturn);

    for (const p of db.products || []) {
      if (belongsToStore(p, storeId)) productMap.set(p.id, p);
    }
    if (sale.customerId) {
      customer = (db.customers || []).find(
        (c) => c.id === sale.customerId && belongsToStore(c, storeId),
      );
    }
  }

  const calc = computeReturnCalculations(sale, priorReturns, reqItems, productMap, customer);
  if (!calc.ok) return calc;

  const {
    finalItems,
    totalRefund,
    newSaleTotal,
    profitReduction,
    newSaleProfit,
    newSalePaid,
    customerDebt,
    debtReduction,
  } = calc;

  const customerName = customer?.name || "Umumiy mijoz";
  const updatedProducts = [];
  let updatedSale = null;
  let updatedCustomer = null;

  if (isSupabaseConfigured) {
    for (const it of finalItems) {
      const prod = productMap.get(it.productId);
      if (!prod) continue;
      const nextQty = Number(prod.quantity || 0) + it.qty;
      const nextBs = normalizeBranchStock(prod, branches);
      nextBs[targetBranch] = (nextBs[targetBranch] || 0) + it.qty;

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

    const { data: savedSale, error: updSaleErr } = await supabaseClient
      .from("sales")
      .update({ total: newSaleTotal, profit: newSaleProfit, paid: newSalePaid })
      .eq("id", saleId)
      .eq("store_id", storeId)
      .select()
      .single();
    if (updSaleErr) throw updSaleErr;
    updatedSale = toFeSale(
      savedSale,
      (sale.items || []).map((x) => ({
        product_id: x.productId,
        product_name: x.productName,
        qty: x.qty,
        price: x.price,
        buy_price: x.buyPrice,
      })),
    );

    if (customer) {
      const nextCustDebt = Math.max(0, customerDebt - debtReduction);
      const nextCustTotal = Math.max(0, Number(customer.total_purchases || 0) - totalRefund);
      const { data: savedCust } = await supabaseClient
        .from("customers")
        .update({ debt: nextCustDebt, total_purchases: nextCustTotal })
        .eq("id", customer.id)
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

    const { data: retRow, error: retErr } = await supabaseClient
      .from("sale_returns")
      .insert([
        {
          id: returnId,
          store_id: storeId,
          sale_id: saleId,
          customer_id: sale.customerId || null,
          customer_name: customerName,
          branch: targetBranch,
          date: docDate,
          items: finalItems,
          total_refund: totalRefund,
          profit_reduction: profitReduction,
          debt_reduction: debtReduction,
          payment_method: paymentMethod,
          reason: reason.trim(),
          created_by_id: user?.id || "",
          created_by_name: user?.name || "",
        },
      ])
      .select()
      .single();
    if (retErr) throw retErr;

    await clearReturnCaches(storeId);
    sendReturnAlert(storeId, user?.name, saleId, targetBranch, totalRefund, reason);
    return {
      status: 200,
      data: { ret: toFeReturn(retRow), updatedSale, updatedProducts, updatedCustomer },
    };
  }

  const db = readLocalDb();
  if (!db.sale_returns) db.sale_returns = [];

  for (const it of finalItems) {
    const idx = (db.products || []).findIndex(
      (p) => p.id === it.productId && belongsToStore(p, storeId),
    );
    if (idx !== -1) {
      const prod = db.products[idx];
      const nextBs = normalizeBranchStock(prod, branches);
      nextBs[targetBranch] = (nextBs[targetBranch] || 0) + it.qty;
      db.products[idx] = {
        ...prod,
        quantity: Number(prod.quantity || 0) + it.qty,
        branchStock: nextBs,
      };
      updatedProducts.push(db.products[idx]);
    }
  }

  const saleIdx = (db.sales || []).findIndex((s) => s.id === saleId && belongsToStore(s, storeId));
  if (saleIdx !== -1) {
    db.sales[saleIdx] = {
      ...db.sales[saleIdx],
      total: newSaleTotal,
      profit: newSaleProfit,
      paid: newSalePaid,
    };
    updatedSale = db.sales[saleIdx];
  }

  if (sale.customerId) {
    const custIdx = (db.customers || []).findIndex(
      (c) => c.id === sale.customerId && belongsToStore(c, storeId),
    );
    if (custIdx !== -1) {
      const c = db.customers[custIdx];
      db.customers[custIdx] = {
        ...c,
        debt: Math.max(0, (Number(c.debt) || 0) - debtReduction),
        totalPurchases: Math.max(0, (Number(c.totalPurchases) || 0) - totalRefund),
      };
      updatedCustomer = db.customers[custIdx];
    }
  }

  const newReturn = {
    id: returnId,
    storeId,
    saleId,
    customerId: sale.customerId || null,
    customerName,
    branch: targetBranch,
    date: docDate,
    items: finalItems,
    totalRefund,
    profitReduction,
    debtReduction,
    paymentMethod,
    reason: reason.trim(),
    createdById: user?.id || "",
    createdByName: user?.name || "",
    createdAt: nowIso,
  };
  db.sale_returns.unshift(newReturn);
  writeLocalDb(db);

  await clearReturnCaches(storeId);
  sendReturnAlert(storeId, user?.name, saleId, targetBranch, totalRefund, reason);
  return {
    status: 200,
    data: { ret: toFeReturn(newReturn), updatedSale, updatedProducts, updatedCustomer },
  };
}
