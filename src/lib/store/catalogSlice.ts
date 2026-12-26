import { DEFAULT_BRANCHES, DEFAULT_CATEGORIES, DEFAULT_INCOMING_CATEGORIES } from "../constants";
import {
  branchesApi,
  categoriesApi,
  incomingCategoriesApi,
  productsApi,
  usedBatteriesApi,
  vehicleBrandsApi,
} from "../api";
import { syncApi } from "../api-sync";
import { tr } from "../i18n";
import type { Product } from "../types";
import type { CatalogSlice, SliceCreator } from "./types";

export const createCatalogSlice: SliceCreator<CatalogSlice> = (set, get) => {
  const resync = () => {
    void get().loadFromBackend();
  };

  return {
    products: [],
    categories: [...DEFAULT_CATEGORIES],
    incomingCategories: [...DEFAULT_INCOMING_CATEGORIES],
    vehicleBrands: [],
    branches: [...DEFAULT_BRANCHES],
    usedBatteries: [
      {
        id: "ub_1",
        date: "2026-09-25T10:15:00.000Z",
        type: "kirim",
        customerName: "Alijon Valiyev",
        batteryType: "60 Ah",
        weightKg: 15,
        totalAmount: 180000,
        note: "Yangi 60A akkumulyator sotib olganda topshirildi",
      },
      {
        id: "ub_2",
        date: "2026-09-26T14:30:00.000Z",
        type: "kirim",
        customerName: "Sardor Rahimov",
        batteryType: "75 Ah",
        weightKg: 18,
        totalAmount: 220000,
        note: "75Ah eski akkumulyator topshirildi",
      },
      {
        id: "ub_3",
        date: "2026-09-28T09:00:00.000Z",
        type: "chiqim",
        factoryName: "Jizzax Akkumulyator Zavodi",
        weightKg: 250,
        pricePerKg: 12500,
        totalAmount: 3125000,
        paymentMethod: "O'tkazma",
        status: "To'langan",
        note: "Zavodga 250kg lom topshirildi",
      },
    ],

    addUsedBattery: (b) => {
      set({ usedBatteries: [b, ...(get().usedBatteries || [])] });
      syncApi(usedBatteriesApi.create(b), { onFail: resync });
      get().logAudit({
        action: "create",
        entity: "used_battery",
        entityId: b.id,
        summary: `${tr("Eski akkumulyator", "Старый аккумулятор")} ${
          b.type === "kirim"
            ? tr("qabul qilindi", "принят")
            : tr("zavodga topshirildi", "сдан на завод")
        }: ${b.weightKg} ${tr("kg", "кг")}`,
      });
    },

    updateUsedBattery: (id, b) => {
      set({
        usedBatteries: (get().usedBatteries || []).map((x) => (x.id === id ? { ...x, ...b } : x)),
      });
      syncApi(usedBatteriesApi.update(id, b), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "used_battery",
        entityId: id,
        summary: tr("Eski akkumulyator yozuvi yangilandi", "Запись старого аккумулятора обновлена"),
      });
    },

    deleteUsedBattery: (id, reason) => {
      set({
        usedBatteries: (get().usedBatteries || []).filter((x) => x.id !== id),
      });
      syncApi(usedBatteriesApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "used_battery",
        entityId: id,
        summary: `${tr("Eski akkumulyator yozuvi o'chirildi", "Запись старого аккумулятора удалена")}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    // ─── TOVARLAR (OPTIMISTIC + BACKEND) ───
    addProduct: (p) => {
      set({ products: [p, ...get().products] });
      syncApi(productsApi.create(p), {
        onFail: resync,
        onSuccess: (savedProduct: Product) => {
          const current = get().products;
          if (savedProduct.id !== p.id) {
            // Backend mavjud (name, vehicle) tovarga qo'shib yubordi — vaqtinchalik dublikatni olib tashlaymiz
            const withoutTemp = current.filter((product) => product.id !== p.id);
            const hasSaved = withoutTemp.some((product) => product.id === savedProduct.id);
            set({
              products: hasSaved
                ? withoutTemp.map((product) =>
                    product.id === savedProduct.id ? savedProduct : product,
                  )
                : [savedProduct, ...withoutTemp],
            });
          } else {
            set({
              products: current.map((product) =>
                product.id === savedProduct.id ? savedProduct : product,
              ),
            });
          }
        },
      });
      get().logAudit({
        action: "create",
        entity: "product",
        entityId: p.id,
        summary: `${tr("Tovar qo'shildi", "Товар добавлен")}: ${p.name}`,
      });
    },

    updateProduct: (id, p) => {
      const prev = get().products.find((x) => x.id === id);
      set({ products: get().products.map((x) => (x.id === id ? { ...x, ...p } : x)) });
      syncApi(productsApi.update(id, p), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "product",
        entityId: id,
        summary: `${tr("Tovar yangilandi", "Товар обновлён")}: ${prev?.name}`,
      });
    },

    deleteProduct: (id, reason) => {
      const prev = get().products.find((x) => x.id === id);
      set({ products: get().products.filter((x) => x.id !== id) });
      syncApi(productsApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "product",
        entityId: id,
        summary: `${tr("Tovar o'chirildi", "Товар удалён")}: ${prev?.name}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
      });
    },

    // ─── KATEGORIYALAR ───
    addCategory: (c) => {
      const name = c.trim();
      if (!name || get().categories.includes(name)) return;
      const next = [...get().categories, name].sort((a, b) =>
        a.localeCompare(b, "uz", { sensitivity: "base" }),
      );
      set({ categories: next });
      syncApi(categoriesApi.create(name), { onFail: resync });
    },

    updateCategory: (oldName, newName) => {
      const n = newName.trim();
      if (!n) return;
      const next = get()
        .categories.map((c) => (c === oldName ? n : c))
        .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
      set({
        categories: next,
        products: get().products.map((p) => (p.category === oldName ? { ...p, category: n } : p)),
      });
      syncApi(categoriesApi.update(oldName, n), { onFail: resync });
    },

    deleteCategory: (c, reason) => {
      set({ categories: get().categories.filter((x) => x !== c) });
      syncApi(categoriesApi.delete(c, reason), { onFail: resync });
    },

    // ─── KIRIM KATEGORIYALARI ───
    addIncomingCategory: (c) => {
      const name = c.trim();
      if (!name || get().incomingCategories.includes(name)) return;
      const next = [...get().incomingCategories, name].sort((a, b) =>
        a.localeCompare(b, "uz", { sensitivity: "base" }),
      );
      set({ incomingCategories: next });
      syncApi(incomingCategoriesApi.create(name), { onFail: resync });
    },

    updateIncomingCategory: (oldName, newName) => {
      const n = newName.trim();
      if (!n) return;
      const next = get()
        .incomingCategories.map((c) => (c === oldName ? n : c))
        .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
      set({ incomingCategories: next });
      syncApi(incomingCategoriesApi.update(oldName, n), { onFail: resync });
    },

    deleteIncomingCategory: (c, reason) => {
      set({ incomingCategories: get().incomingCategories.filter((x) => x !== c) });
      syncApi(incomingCategoriesApi.delete(c, reason), { onFail: resync });
    },

    // ─── MASHINA BRENDLARI ───
    addVehicleBrand: (b) => {
      const n = b.trim();
      if (!n || get().vehicleBrands.includes(n)) return;
      set({ vehicleBrands: [...get().vehicleBrands, n] });
      syncApi(vehicleBrandsApi.create(n), { onFail: resync });
    },

    updateVehicleBrand: (oldName, newName) => {
      const n = newName.trim();
      if (!n) return;
      set({
        vehicleBrands: get().vehicleBrands.map((b) => (b === oldName ? n : b)),
        products: get().products.map((p) => {
          const hasInVehicles = p.vehicles && p.vehicles.includes(oldName);
          const hasInVehicleStr = p.vehicle && p.vehicle.includes(oldName);
          if (!hasInVehicles && !hasInVehicleStr && p.vehicle !== oldName) return p;

          const nextVehicles = (p.vehicles || (p.vehicle ? p.vehicle.split(/,\s*/) : [])).map(
            (v) => (v === oldName ? n : v),
          );
          return {
            ...p,
            vehicles: nextVehicles,
            vehicle: nextVehicles.join(", "),
          };
        }),
        customers: get().customers.map((c) => (c.vehicle === oldName ? { ...c, vehicle: n } : c)),
      });
      syncApi(vehicleBrandsApi.update(oldName, n), { onFail: resync });
    },

    deleteVehicleBrand: (b, reason) => {
      set({
        vehicleBrands: get().vehicleBrands.filter((x) => x !== b),
        products: get().products.map((p) => {
          const hasInVehicles = p.vehicles && p.vehicles.includes(b);
          const hasInVehicleStr = p.vehicle && p.vehicle.includes(b);
          if (!hasInVehicles && !hasInVehicleStr) return p;

          const nextVehicles = (p.vehicles || (p.vehicle ? p.vehicle.split(/,\s*/) : [])).filter(
            (v) => v !== b,
          );
          return {
            ...p,
            vehicles: nextVehicles,
            vehicle: nextVehicles.join(", "),
          };
        }),
      });
      syncApi(vehicleBrandsApi.delete(b, reason), { onFail: resync });
    },

    // ─── FILIALLAR ───
    addBranch: (b) => {
      const n = b.trim();
      if (!n || get().branches.includes(n)) return;
      set({ branches: [...get().branches, n] });
      syncApi(branchesApi.create(n), { onFail: resync });
    },

    updateBranch: (oldName, newName) => {
      const n = newName.trim();
      if (!n) return;
      set({
        branches: get().branches.map((x) => (x === oldName ? n : x)),
        products: get().products.map((p) => {
          if (!p.branchStock || !(oldName in p.branchStock)) return p;
          const nextBs = { ...p.branchStock };
          nextBs[n] = (Number(nextBs[n]) || 0) + (Number(nextBs[oldName]) || 0);
          delete nextBs[oldName];
          return { ...p, branchStock: nextBs };
        }),
      });
      if (get().warehouse === oldName) set({ warehouse: n });
      syncApi(branchesApi.update(oldName, n), { onFail: resync });
    },

    deleteBranch: (b, reason) => {
      if (get().branches.length <= 1) return;
      set({ branches: get().branches.filter((x) => x !== b) });
      if (get().warehouse === b) set({ warehouse: get().branches[0] });
      syncApi(branchesApi.delete(b, reason), { onFail: resync });
    },
  };
};
