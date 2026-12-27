import { toast } from "sonner";
import { customersApi, debtPaymentsApi, returnsApi, salesApi, suppliersApi } from "../api";
import { normalizeBranchStock } from "../branch-stock";
import { formatApiError, syncApi } from "../api-sync";
import { tr } from "../i18n";
import type { SalesSlice, SliceCreator } from "./types";

export const createSalesSlice: SliceCreator<SalesSlice> = (set, get) => {
  const resync = () => {
    void get().loadFromBackend();
  };

  return {
    customers: [],
    suppliers: [],
    sales: [],
    debtPayments: [],
    returns: [],
    returnsTableMissing: false,

    // ─── MIJOZLAR ───
    addCustomer: (c) => {
      set({ customers: [c, ...get().customers] });
      syncApi(customersApi.create(c), { onFail: resync });
      get().logAudit({
        action: "create",
        entity: "customer",
        entityId: c.id,
        summary: `${tr("Mijoz qo'shildi", "Клиент добавлен")}: ${c.name}`,
      });
    },

    updateCustomer: (id, c) => {
      set({ customers: get().customers.map((x) => (x.id === id ? { ...x, ...c } : x)) });
      syncApi(customersApi.update(id, c), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "customer",
        entityId: id,
        summary: tr("Mijoz yangilandi", "Клиент обновлён"),
      });
    },

    deleteCustomer: (id, reason) => {
      const prev = get().customers.find((x) => x.id === id);
      set({ customers: get().customers.filter((x) => x.id !== id) });
      syncApi(customersApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "customer",
        entityId: id,
        summary: `${tr("Mijoz o'chirildi", "Клиент удалён")}: ${prev?.name}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    // ─── YETKAZIB BERUVCHILAR ───
    addSupplier: (s) => {
      set({ suppliers: [s, ...get().suppliers] });
      syncApi(suppliersApi.create(s), { onFail: resync });
      get().logAudit({
        action: "create",
        entity: "supplier",
        entityId: s.id,
        summary:
          s.debt > 0
            ? `${tr("Ta'minotchidan qarzga tovar", "Закуп в долг у поставщика")}: ${s.name} — ${s.debt.toLocaleString()} ${tr("so'm", "сум")}`
            : `${tr("Yetkazib beruvchi", "Поставщик")}: ${s.name}`,
      });
    },

    addSupplierCredit: (id, payload) => {
      const target = get().suppliers.find((x) => x.id === id);
      const desc = [payload.product?.trim(), payload.note?.trim()].filter(Boolean).join(" — ");
      set({
        suppliers: get().suppliers.map((x) =>
          x.id === id
            ? {
                ...x,
                debt: Math.max(0, (Number(x.debt) || 0) + payload.amount),
                deliveredProduct: desc || x.deliveredProduct,
                deliveredQuantity:
                  payload.quantity !== undefined ? payload.quantity : x.deliveredQuantity,
              }
            : x,
        ),
      });
      syncApi(suppliersApi.addDebt(id, payload), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "supplier",
        entityId: id,
        summary: `${tr("Ta'minotchidan qarzga tovar", "Закуп в долг у поставщика")}: ${target?.name || id} +${payload.amount.toLocaleString()} ${tr("so'm", "сум")}${desc ? ` (${desc})` : ""}`,
      });
    },

    updateSupplier: (id, s) => {
      set({ suppliers: get().suppliers.map((x) => (x.id === id ? { ...x, ...s } : x)) });
      syncApi(suppliersApi.update(id, s), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "supplier",
        entityId: id,
        summary: tr("Yetkazib beruvchi yangilandi", "Поставщик обновлён"),
      });
    },

    deleteSupplier: (id, reason) => {
      const prev = get().suppliers.find((x) => x.id === id);
      set({ suppliers: get().suppliers.filter((x) => x.id !== id) });
      syncApi(suppliersApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "supplier",
        entityId: id,
        summary: `${tr("Yetkazib beruvchi o'chirildi", "Поставщик удалён")}: ${prev?.name}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    // ─── SOTUVLAR ───
    addSale: (s) => {
      const branches = get().branches;
      const activeBr = get().activeBranch;
      const saleBranch =
        s.branch || (activeBr && activeBr !== "all" ? activeBr : branches[0] || "Asosiy ombor");
      const saleWithBranch = { ...s, branch: saleBranch };
      const products = get().products.map((p) => {
        const item = saleWithBranch.items.find((i) => i.productId === p.id);
        if (!item) return p;
        const nextStock = normalizeBranchStock(p, branches);
        const curBr = nextStock[saleBranch] || 0;
        const nextBr = Math.max(0, curBr - item.qty);
        if (nextBr > 0) nextStock[saleBranch] = nextBr;
        else delete nextStock[saleBranch];
        return {
          ...p,
          quantity: Math.max(0, p.quantity - item.qty),
          branchStock: nextStock,
        };
      });
      const customers = get().customers.map((c) => {
        if (c.id !== saleWithBranch.customerId) return c;
        const debtDelta =
          saleWithBranch.paymentType === "Qarz"
            ? Math.max(0, saleWithBranch.total - (saleWithBranch.paid || 0))
            : 0;
        return {
          ...c,
          debt: c.debt + debtDelta,
          totalPurchases: c.totalPurchases + saleWithBranch.total,
        };
      });
      set({ sales: [saleWithBranch, ...get().sales], products, customers });
      syncApi(salesApi.create(saleWithBranch), { onFail: resync });
      get().logAudit({
        action: "create",
        entity: "sale",
        entityId: saleWithBranch.id,
        summary: `${tr("Sotuv", "Продажа")} (${saleBranch}): ${saleWithBranch.total.toLocaleString()} ${tr("so'm", "сум")} (${saleWithBranch.paymentType})`,
      });
    },

    updateSale: (id, updates) => {
      const oldSale = get().sales.find((x) => x.id === id);
      if (!oldSale) return;

      const newSale = { ...oldSale, ...updates };
      const branches = get().branches;
      const oldBranch = oldSale.branch || branches[0] || "Asosiy ombor";
      const newBranch = newSale.branch || oldBranch;

      let products = get().products;
      products = products.map((p) => {
        const oldItem = oldSale.items.find((oi) => oi.productId === p.id);
        if (!oldItem) return p;
        const nextStock = normalizeBranchStock(p, branches);
        nextStock[oldBranch] = (nextStock[oldBranch] || 0) + oldItem.qty;
        return { ...p, quantity: p.quantity + oldItem.qty, branchStock: nextStock };
      });
      const activeItems = newSale.items;
      products = products.map((p) => {
        const newItem = activeItems.find((ni) => ni.productId === p.id);
        if (!newItem) return p;
        const nextStock = normalizeBranchStock(p, branches);
        const curBr = nextStock[newBranch] || 0;
        const nextBr = Math.max(0, curBr - newItem.qty);
        if (nextBr > 0) nextStock[newBranch] = nextBr;
        else delete nextStock[newBranch];
        return { ...p, quantity: Math.max(0, p.quantity - newItem.qty), branchStock: nextStock };
      });

      let customers = get().customers;
      if (oldSale.customerId) {
        customers = customers.map((c) => {
          if (c.id !== oldSale.customerId) return c;
          const oldDebtDelta =
            oldSale.paymentType === "Qarz" ? Math.max(0, oldSale.total - (oldSale.paid || 0)) : 0;
          return {
            ...c,
            debt: Math.max(0, c.debt - oldDebtDelta),
            totalPurchases: Math.max(0, c.totalPurchases - oldSale.total),
          };
        });
      }
      if (newSale.customerId) {
        customers = customers.map((c) => {
          if (c.id !== newSale.customerId) return c;
          const newDebtDelta =
            newSale.paymentType === "Qarz" ? Math.max(0, newSale.total - (newSale.paid || 0)) : 0;
          return {
            ...c,
            debt: c.debt + newDebtDelta,
            totalPurchases: c.totalPurchases + newSale.total,
          };
        });
      }

      set({
        sales: get().sales.map((x) => (x.id === id ? newSale : x)),
        products,
        customers,
      });

      syncApi(salesApi.update(id, updates), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "sale",
        entityId: id,
        summary: `${tr("Sotuv yangilandi", "Продажа обновлена")}: ${newSale.total.toLocaleString()} ${tr("so'm", "сум")}`,
      });
    },

    deleteSale: (id, reason) => {
      const s = get().sales.find((x) => x.id === id);
      if (!s) return;
      const branches = get().branches;
      const saleBranch = s.branch || branches[0] || "Asosiy ombor";
      const products = get().products.map((p) => {
        const item = s.items.find((i) => i.productId === p.id);
        if (!item) return p;
        const nextStock = normalizeBranchStock(p, branches);
        nextStock[saleBranch] = (nextStock[saleBranch] || 0) + item.qty;
        return { ...p, quantity: p.quantity + item.qty, branchStock: nextStock };
      });
      const customers = get().customers.map((c) => {
        if (c.id !== s.customerId) return c;
        const debtDelta = s.paymentType === "Qarz" ? Math.max(0, s.total - (s.paid || 0)) : 0;
        return {
          ...c,
          debt: Math.max(0, c.debt - debtDelta),
          totalPurchases: Math.max(0, c.totalPurchases - s.total),
        };
      });
      set({ sales: get().sales.filter((x) => x.id !== id), products, customers });
      syncApi(salesApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "sale",
        entityId: id,
        summary: `${tr("Sotuv bekor qilindi", "Продажа отменена")}: ${s.total.toLocaleString()} ${tr("so'm", "сум")}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    // ─── QARZ TO'LOVLARI ───
    addDebtPayment: (p) => {
      const customers = get().customers.map((c) => {
        if (p.type === "customer" && c.id === p.targetId) {
          return { ...c, debt: Math.max(0, c.debt - p.amount) };
        }
        return c;
      });
      const suppliers = get().suppliers.map((s) => {
        if (p.type === "supplier" && s.id === p.targetId) {
          return { ...s, debt: Math.max(0, s.debt - p.amount) };
        }
        return s;
      });
      set({ debtPayments: [p, ...get().debtPayments], customers, suppliers });

      debtPaymentsApi
        .create(p)
        .then(() => {
          Promise.all([customersApi.getAll(), suppliersApi.getAll()])
            .then(([updatedCustomers, updatedSuppliers]) => {
              set({ customers: updatedCustomers, suppliers: updatedSuppliers });
            })
            .catch(resync);
        })
        .catch((err) => {
          toast.error(formatApiError(err));
          resync();
        });

      get().logAudit({
        action: "create",
        entity: "debt_payment",
        entityId: p.id,
        summary: `${tr("Qarz to'lovi", "Оплата долга")}: ${p.targetName} — ${p.amount.toLocaleString()} ${tr("so'm", "сум")} (${p.paymentMethod})`,
      });
    },

    // ─── VOZVRAT / TOVAR QAYTARISH (/returns) ───
    loadReturns: async () => {
      const res = await returnsApi.getAll();
      set({
        returns: res.returns || [],
        returnsTableMissing: Boolean(res.tableMissing),
      });
    },

    createReturn: async (payload) => {
      const res = await returnsApi.create(payload);
      const updatedMap = new Map((res.updatedProducts || []).map((p) => [p.id, p]));
      set({
        returns: [res.ret, ...get().returns],
        sales: res.updatedSale
          ? get().sales.map((s) => (s.id === res.updatedSale!.id ? res.updatedSale! : s))
          : get().sales,
        products:
          updatedMap.size > 0
            ? get().products.map((p) => updatedMap.get(p.id) || p)
            : get().products,
        customers: res.updatedCustomer
          ? get().customers.map((c) =>
              c.id === res.updatedCustomer!.id ? res.updatedCustomer! : c,
            )
          : get().customers,
      });
      get().logAudit({
        action: "create",
        entity: "return",
        entityId: res.ret.id,
        summary: `${tr("Vozvrat", "Возврат")} (${res.ret.saleId}): ${res.ret.items.length} ${tr("xil tovar", "поз. товара")}, ${res.ret.totalRefund.toLocaleString("uz-UZ")} ${tr("so'm", "сум")} (${res.ret.branch})`,
      });
      return res.ret;
    },

    deleteReturn: async (id, reason) => {
      const prev = get().returns.find((r) => r.id === id);
      const res = await returnsApi.delete(id, reason);
      const updatedMap = new Map((res.updatedProducts || []).map((p) => [p.id, p]));
      set({
        returns: get().returns.filter((r) => r.id !== id),
        sales: res.updatedSale
          ? get().sales.map((s) => (s.id === res.updatedSale!.id ? res.updatedSale! : s))
          : get().sales,
        products:
          updatedMap.size > 0
            ? get().products.map((p) => updatedMap.get(p.id) || p)
            : get().products,
        customers: res.updatedCustomer
          ? get().customers.map((c) =>
              c.id === res.updatedCustomer!.id ? res.updatedCustomer! : c,
            )
          : get().customers,
      });
      if (prev) {
        get().logAudit({
          action: "delete",
          entity: "return",
          entityId: id,
          summary: `${tr("Vozvrat bekor qilindi/o'chirildi", "Возврат отменён/удалён")}: ${prev.id} (${prev.saleId})${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
        });
      }
    },
  };
};
