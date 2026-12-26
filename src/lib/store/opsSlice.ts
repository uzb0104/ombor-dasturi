import { DEFAULT_BRANCHES, DEFAULT_CATEGORIES } from "../constants";
import { auditApi, employeesApi, expensesApi, incomingApi, transfersApi } from "../api";
import { normalizeBranchStock } from "../branch-stock";
import { syncApi } from "../api-sync";
import { tr } from "../i18n";
import type { AuditEntry, IncomingStock, Product } from "../types";
import type { OpsSlice, SliceCreator } from "./types";

function adjustProductBranchStock(
  products: Product[],
  productId: string,
  delta: number,
  branch: string,
  branches: readonly string[],
): Product[] {
  if (!delta) return products;
  const targetBranch = branch || branches[0] || "Asosiy ombor";
  return products.map((p) => {
    if (p.id !== productId) return p;
    const nextStock = normalizeBranchStock(p, branches);
    const nextBranchQty = Math.max(0, (Number(nextStock[targetBranch]) || 0) + delta);
    if (nextBranchQty > 0) nextStock[targetBranch] = nextBranchQty;
    else delete nextStock[targetBranch];
    return {
      ...p,
      quantity: Math.max(0, (Number(p.quantity) || 0) + delta),
      branchStock: nextStock,
    };
  });
}

export const createOpsSlice: SliceCreator<OpsSlice> = (set, get) => {
  const resync = () => {
    void get().loadFromBackend();
  };

  return {
    employees: [],
    expenses: [],
    incoming: [],
    transfers: [],
    transfersTableMissing: false,
    auditLog: [],

    // ─── XODIMLAR ───
    addEmployee: (e) => {
      set({ employees: [e, ...get().employees] });
      syncApi(employeesApi.create(e), { onFail: resync });
      get().logAudit({
        action: "create",
        entity: "employee",
        entityId: e.id,
        summary: `${tr("Xodim", "Сотрудник")}: ${e.name} (${e.role})`,
      });
    },

    updateEmployee: (id, e) => {
      set({ employees: get().employees.map((x) => (x.id === id ? { ...x, ...e } : x)) });
      syncApi(employeesApi.update(id, e), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "employee",
        entityId: id,
        summary: tr("Xodim yangilandi", "Сотрудник обновлён"),
      });
    },

    deleteEmployee: (id, reason) => {
      const prev = get().employees.find((x) => x.id === id);
      set({ employees: get().employees.filter((x) => x.id !== id) });
      syncApi(employeesApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "employee",
        entityId: id,
        summary: `${tr("Xodim o'chirildi", "Сотрудник удалён")}: ${prev?.name}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    // ─── XARAJATLAR ───
    addExpense: (e) => {
      set({ expenses: [e, ...get().expenses] });
      syncApi(expensesApi.create(e), { onFail: resync });
      get().logAudit({
        action: "create",
        entity: "expense",
        entityId: e.id,
        summary: `${tr("Xarajat", "Расход")}: ${e.category} — ${e.amount.toLocaleString()} ${tr("so'm", "сум")}`,
      });
    },

    updateExpense: (id, e) => {
      set({ expenses: get().expenses.map((x) => (x.id === id ? { ...x, ...e } : x)) });
      syncApi(expensesApi.update(id, e), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "expense",
        entityId: id,
        summary: tr("Xarajat yangilandi", "Расход обновлён"),
      });
    },

    deleteExpense: (id, reason) => {
      const prev = get().expenses.find((x) => x.id === id);
      set({ expenses: get().expenses.filter((x) => x.id !== id) });
      syncApi(expensesApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "expense",
        entityId: id,
        summary: `${tr("Xarajat o'chirildi", "Расход удалён")}: ${prev?.category}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    // ─── KIRIMLAR ───
    addIncoming: (i) => {
      const branches = get().branches;
      const activeBr = get().activeBranch;
      const incBranch =
        i.branch || (activeBr && activeBr !== "all" ? activeBr : branches[0] || "Asosiy ombor");
      const itemStatus = i.status || "pending";
      const fullItem: IncomingStock = { ...i, branch: incBranch, status: itemStatus };

      let products = get().products;
      if (itemStatus === "applied") {
        products = adjustProductBranchStock(
          products,
          fullItem.productId,
          fullItem.qty,
          incBranch,
          branches,
        );
      }

      set({ incoming: [fullItem, ...get().incoming], products });
      syncApi(incomingApi.create(fullItem), { onFail: resync });

      const prod = get().products.find((p) => p.id === fullItem.productId);
      get().logAudit({
        action: "create",
        entity: "incoming",
        entityId: fullItem.id,
        summary:
          itemStatus === "pending"
            ? `${tr("Kirim qoralama (kutilmoqda)", "Черновик поступления (ожидает)")}: ${prod?.name || ""} +${fullItem.qty} ${tr("dona", "шт.")}`
            : `${tr("Kirim", "Поступление")}: ${prod?.name || ""} +${fullItem.qty} ${tr("dona", "шт.")}`,
      });
    },

    updateIncoming: (id, updates) => {
      const oldInc = get().incoming.find((x) => x.id === id);
      if (!oldInc) return;

      const branches = get().branches;
      const newInc = { ...oldInc, ...updates };
      const oldBranch = oldInc.branch || branches[0] || "Asosiy ombor";
      const newBranch = newInc.branch || oldBranch;
      let products = get().products;
      const oldIsApplied = oldInc.status !== "pending";
      const newIsApplied = newInc.status !== "pending";

      if (oldIsApplied && newIsApplied) {
        if (oldInc.productId === newInc.productId && oldBranch === newBranch) {
          products = adjustProductBranchStock(
            products,
            newInc.productId,
            newInc.qty - oldInc.qty,
            newBranch,
            branches,
          );
        } else {
          products = adjustProductBranchStock(
            products,
            oldInc.productId,
            -oldInc.qty,
            oldBranch,
            branches,
          );
          products = adjustProductBranchStock(
            products,
            newInc.productId,
            newInc.qty,
            newBranch,
            branches,
          );
        }
      } else if (!oldIsApplied && newIsApplied) {
        products = adjustProductBranchStock(
          products,
          newInc.productId,
          newInc.qty,
          newBranch,
          branches,
        );
      } else if (oldIsApplied && !newIsApplied) {
        products = adjustProductBranchStock(
          products,
          oldInc.productId,
          -oldInc.qty,
          oldBranch,
          branches,
        );
      }

      set({
        incoming: get().incoming.map((x) => (x.id === id ? newInc : x)),
        products,
      });

      syncApi(incomingApi.update(id, updates), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "incoming",
        entityId: id,
        summary: tr("Kirim tahrirlandi", "Поступление отредактировано"),
      });
    },

    deleteIncoming: (id, reason) => {
      const inc = get().incoming.find((x) => x.id === id);
      if (!inc) return;

      const branches = get().branches;
      let products = get().products;
      if (inc.status !== "pending") {
        products = adjustProductBranchStock(
          products,
          inc.productId,
          -inc.qty,
          inc.branch || branches[0] || "Asosiy ombor",
          branches,
        );
      }

      set({ incoming: get().incoming.filter((x) => x.id !== id), products });
      syncApi(incomingApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "incoming",
        entityId: id,
        summary: `${tr("Kirim bekor qilindi", "Поступление отменено")}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    applyIncomingToProducts: (ids) => {
      if (!ids || ids.length === 0) return;
      const idSet = new Set(ids);
      const branches = get().branches;
      const currentIncoming = get().incoming;
      let updatedProducts = get().products;

      const toApply = currentIncoming.filter(
        (inc) => idSet.has(inc.id) && inc.status === "pending",
      );
      if (toApply.length === 0) return;

      const priceUpdates: Record<
        string,
        { buyPrice: number; buyPriceUsd?: number; currency?: "UZS" | "USD" }
      > = {};

      toApply.forEach((inc) => {
        updatedProducts = adjustProductBranchStock(
          updatedProducts,
          inc.productId,
          inc.qty,
          inc.branch || branches[0] || "Asosiy ombor",
          branches,
        );
        if (inc.buyPrice > 0) {
          priceUpdates[inc.productId] = {
            buyPrice: inc.buyPrice,
            buyPriceUsd: inc.buyPriceUsd,
            currency: inc.currency,
          };
        }
      });

      updatedProducts = updatedProducts.map((p) => {
        const priceInfo = priceUpdates[p.id];
        if (!priceInfo) return p;
        return {
          ...p,
          buyPrice: priceInfo.buyPrice,
          ...(priceInfo.buyPriceUsd !== undefined ? { buyPriceUsd: priceInfo.buyPriceUsd } : {}),
          ...(priceInfo.currency ? { currency: priceInfo.currency } : {}),
        };
      });

      const updatedIncoming = currentIncoming.map((inc) => {
        if (idSet.has(inc.id) && inc.status === "pending") {
          return { ...inc, status: "applied" as const };
        }
        return inc;
      });

      set({ products: updatedProducts, incoming: updatedIncoming });
      syncApi(incomingApi.applyBatch(ids), { onFail: resync });

      toApply.forEach((inc) => {
        const p = updatedProducts.find((x) => x.id === inc.productId);
        get().logAudit({
          action: "update",
          entity: "incoming",
          entityId: inc.id,
          summary: `${tr("Tovar bazasiga qo'shildi", "Добавлено в базу товаров")}: ${p?.name || ""} (+${inc.qty} ${tr("dona", "шт.")})`,
        });
      });
    },

    // ─── FILIALLAR O'RTASIDA KO'CHIRISH (/transfers) ───
    loadTransfers: async () => {
      const res = await transfersApi.getAll();
      set({
        transfers: res.transfers || [],
        transfersTableMissing: Boolean(res.tableMissing),
      });
    },

    createTransfer: async (payload) => {
      const res = await transfersApi.create(payload);
      const updatedMap = new Map((res.updatedProducts || []).map((p) => [p.id, p]));
      set({
        transfers: [res.transfer, ...get().transfers],
        products:
          updatedMap.size > 0
            ? get().products.map((p) => updatedMap.get(p.id) || p)
            : get().products,
      });
      const totalUnits = res.transfer.items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
      get().logAudit({
        action: "create",
        entity: "transfer",
        entityId: res.transfer.id,
        summary: `${tr("Ko'chirish", "Перемещение")} (${res.transfer.status}): ${res.transfer.fromBranch} → ${res.transfer.toBranch} (${res.transfer.items.length} ${tr("xil", "поз.")}, ${totalUnits} ${tr("dona", "шт.")})`,
      });
      return res.transfer;
    },

    confirmTransfer: async (id) => {
      const res = await transfersApi.confirm(id);
      const updatedMap = new Map((res.updatedProducts || []).map((p) => [p.id, p]));
      set({
        transfers: get().transfers.map((t) => (t.id === id ? res.transfer : t)),
        products:
          updatedMap.size > 0
            ? get().products.map((p) => updatedMap.get(p.id) || p)
            : get().products,
      });
      get().logAudit({
        action: "update",
        entity: "transfer",
        entityId: id,
        summary: `${tr("Ko'chirish tasdiqlandi", "Перемещение подтверждено")}: ${res.transfer.fromBranch} → ${res.transfer.toBranch}`,
      });
      return res.transfer;
    },

    cancelTransfer: async (id) => {
      const res = await transfersApi.cancel(id);
      const updatedMap = new Map((res.updatedProducts || []).map((p) => [p.id, p]));
      set({
        transfers: get().transfers.map((t) => (t.id === id ? res.transfer : t)),
        products:
          updatedMap.size > 0
            ? get().products.map((p) => updatedMap.get(p.id) || p)
            : get().products,
      });
      get().logAudit({
        action: "update",
        entity: "transfer",
        entityId: id,
        summary: `${tr("Ko'chirish bekor qilindi", "Перемещение отменено")}: ${res.transfer.fromBranch} → ${res.transfer.toBranch}`,
      });
      return res.transfer;
    },

    deleteTransfer: async (id, reason) => {
      const prev = get().transfers.find((t) => t.id === id);
      const res = await transfersApi.delete(id, reason);
      const updatedMap = new Map((res.updatedProducts || []).map((p) => [p.id, p]));
      set({
        transfers: get().transfers.filter((t) => t.id !== id),
        products:
          updatedMap.size > 0
            ? get().products.map((p) => updatedMap.get(p.id) || p)
            : get().products,
      });
      if (prev) {
        get().logAudit({
          action: "delete",
          entity: "transfer",
          entityId: id,
          summary: `${tr("Ko'chirish hujjati o'chirildi", "Документ перемещения удалён")}: ${prev.fromBranch} → ${prev.toBranch}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
        });
      }
    },

    // ─── AUDIT LOG ───
    logAudit: (e) => {
      const u = get().user;
      if (u?.role === "SuperAdmin" && !get().activeStoreId) {
        return;
      }
      const entry: AuditEntry = {
        id: `aud_${Math.random().toString(36).slice(2, 9)}`,
        ts: new Date().toISOString(),
        userId: u?.id || "system",
        userName: u?.name || tr("Tizim", "Система"),
        ...e,
      };
      const log = [entry, ...get().auditLog].slice(0, 2000);
      set({ auditLog: log });
      syncApi(auditApi.log(entry), { silent: true });
    },

    clearAudit: (reason) => {
      set({ auditLog: [] });
      syncApi(auditApi.clear(reason), { onFail: resync });
    },

    resetData: () => {
      set({
        products: [],
        customers: [],
        suppliers: [],
        employees: [],
        sales: [],
        expenses: [],
        incoming: [],
        categories: [...DEFAULT_CATEGORIES],
        vehicleBrands: [],
        branches: [...DEFAULT_BRANCHES],
        transfers: [],
        transfersTableMissing: false,
        returns: [],
        returnsTableMissing: false,
        auditLog: [],
        debtPayments: [],
      });
    },
  };
};
