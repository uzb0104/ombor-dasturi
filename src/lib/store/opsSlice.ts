import { DEFAULT_BRANCHES, DEFAULT_CATEGORIES } from "../constants";
import { auditApi, employeesApi, expensesApi, incomingApi, transfersApi } from "../api";
import { syncApi } from "../api-sync";
import type { AuditEntry, IncomingStock } from "../types";
import type { OpsSlice, SliceCreator } from "./types";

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
        summary: `Xodim: ${e.name} (${e.role})`,
      });
    },

    updateEmployee: (id, e) => {
      set({ employees: get().employees.map((x) => (x.id === id ? { ...x, ...e } : x)) });
      syncApi(employeesApi.update(id, e), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "employee",
        entityId: id,
        summary: `Xodim yangilandi`,
      });
    },

    deleteEmployee: (id) => {
      const prev = get().employees.find((x) => x.id === id);
      set({ employees: get().employees.filter((x) => x.id !== id) });
      syncApi(employeesApi.delete(id), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "employee",
        entityId: id,
        summary: `Xodim o'chirildi: ${prev?.name}`,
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
        summary: `Xarajat: ${e.category} — ${e.amount.toLocaleString()} so'm`,
      });
    },

    updateExpense: (id, e) => {
      set({ expenses: get().expenses.map((x) => (x.id === id ? { ...x, ...e } : x)) });
      syncApi(expensesApi.update(id, e), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "expense",
        entityId: id,
        summary: `Xarajat yangilandi`,
      });
    },

    deleteExpense: (id) => {
      const prev = get().expenses.find((x) => x.id === id);
      set({ expenses: get().expenses.filter((x) => x.id !== id) });
      syncApi(expensesApi.delete(id), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "expense",
        entityId: id,
        summary: `Xarajat o'chirildi: ${prev?.category}`,
      });
    },

    // ─── KIRIMLAR ───
    addIncoming: (i) => {
      const itemStatus = i.status || "pending";
      const fullItem: IncomingStock = { ...i, status: itemStatus };

      let products = get().products;
      if (itemStatus === "applied") {
        products = products.map((p) =>
          p.id === fullItem.productId ? { ...p, quantity: p.quantity + fullItem.qty } : p,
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
            ? `Kirim qoralama (kutilmoqda): ${prod?.name || ""} +${fullItem.qty} dona`
            : `Kirim: ${prod?.name || ""} +${fullItem.qty} dona`,
      });
    },

    updateIncoming: (id, updates) => {
      const oldInc = get().incoming.find((x) => x.id === id);
      if (!oldInc) return;

      const newInc = { ...oldInc, ...updates };
      let products = get().products;
      const oldIsApplied = oldInc.status !== "pending";
      const newIsApplied = newInc.status !== "pending";

      if (oldIsApplied && newIsApplied) {
        if (oldInc.productId === newInc.productId) {
          const qtyDiff = newInc.qty - oldInc.qty;
          products = products.map((p) =>
            p.id === newInc.productId ? { ...p, quantity: Math.max(0, p.quantity + qtyDiff) } : p,
          );
        } else {
          products = products.map((p) => {
            if (p.id === oldInc.productId)
              return { ...p, quantity: Math.max(0, p.quantity - oldInc.qty) };
            if (p.id === newInc.productId) return { ...p, quantity: p.quantity + newInc.qty };
            return p;
          });
        }
      } else if (!oldIsApplied && newIsApplied) {
        products = products.map((p) =>
          p.id === newInc.productId ? { ...p, quantity: p.quantity + newInc.qty } : p,
        );
      } else if (oldIsApplied && !newIsApplied) {
        products = products.map((p) =>
          p.id === oldInc.productId ? { ...p, quantity: Math.max(0, p.quantity - oldInc.qty) } : p,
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
        summary: `Kirim tahrirlandi`,
      });
    },

    deleteIncoming: (id) => {
      const inc = get().incoming.find((x) => x.id === id);
      if (!inc) return;

      let products = get().products;
      if (inc.status !== "pending") {
        products = products.map((p) =>
          p.id === inc.productId ? { ...p, quantity: Math.max(0, p.quantity - inc.qty) } : p,
        );
      }

      set({ incoming: get().incoming.filter((x) => x.id !== id), products });
      syncApi(incomingApi.delete(id), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "incoming",
        entityId: id,
        summary: `Kirim bekor qilindi`,
      });
    },

    applyIncomingToProducts: (ids) => {
      if (!ids || ids.length === 0) return;
      const idSet = new Set(ids);
      const currentIncoming = get().incoming;
      const currentProducts = get().products;

      const toApply = currentIncoming.filter(
        (inc) => idSet.has(inc.id) && inc.status === "pending",
      );
      if (toApply.length === 0) return;

      const qtyDeltas: Record<string, number> = {};
      const priceUpdates: Record<
        string,
        { buyPrice: number; buyPriceUsd?: number; currency?: "UZS" | "USD" }
      > = {};

      toApply.forEach((inc) => {
        qtyDeltas[inc.productId] = (qtyDeltas[inc.productId] || 0) + inc.qty;
        if (inc.buyPrice > 0) {
          priceUpdates[inc.productId] = {
            buyPrice: inc.buyPrice,
            buyPriceUsd: inc.buyPriceUsd,
            currency: inc.currency,
          };
        }
      });

      const updatedProducts = currentProducts.map((p) => {
        const addQty = qtyDeltas[p.id];
        const priceInfo = priceUpdates[p.id];
        if (addQty !== undefined || priceInfo !== undefined) {
          return {
            ...p,
            quantity: (p.quantity || 0) + (addQty || 0),
            ...(priceInfo
              ? {
                  buyPrice: priceInfo.buyPrice,
                  ...(priceInfo.buyPriceUsd !== undefined
                    ? { buyPriceUsd: priceInfo.buyPriceUsd }
                    : {}),
                  ...(priceInfo.currency ? { currency: priceInfo.currency } : {}),
                }
              : {}),
          };
        }
        return p;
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
          summary: `Tovar bazasiga qo'shildi: ${p?.name || ""} (+${inc.qty} dona)`,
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
        summary: `Ko'chirish (${res.transfer.status}): ${res.transfer.fromBranch} → ${res.transfer.toBranch} (${res.transfer.items.length} xil, ${totalUnits} dona)`,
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
        summary: `Ko'chirish tasdiqlandi: ${res.transfer.fromBranch} → ${res.transfer.toBranch}`,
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
        summary: `Ko'chirish bekor qilindi: ${res.transfer.fromBranch} → ${res.transfer.toBranch}`,
      });
      return res.transfer;
    },

    deleteTransfer: async (id) => {
      const prev = get().transfers.find((t) => t.id === id);
      const res = await transfersApi.delete(id);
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
          summary: `Ko'chirish hujjati o'chirildi: ${prev.fromBranch} → ${prev.toBranch}`,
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
        userName: u?.name || "Tizim",
        ...e,
      };
      const log = [entry, ...get().auditLog].slice(0, 2000);
      set({ auditLog: log });
      syncApi(auditApi.log(entry), { silent: true });
    },

    clearAudit: () => {
      set({ auditLog: [] });
      syncApi(auditApi.clear(), { onFail: resync });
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
