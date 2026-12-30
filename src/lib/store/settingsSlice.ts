import {
  DEFAULT_RECEIPT_SUBTITLES,
  DEFAULT_RECEIPT_TEMPLATE,
  fetchCbuRate,
  getDefaultReceiptSubtitle,
} from "../constants";
import { ordersApi, settingsApi } from "../api";
import { syncApi } from "../api-sync";
import { tr } from "../i18n";
import type { AuthSlice, SliceCreator } from "./types";

type StoreSet = Parameters<SliceCreator<unknown>>[0];
type StoreGet = Parameters<SliceCreator<unknown>>[1];

type SettingsSliceKeys =
  | "theme"
  | "toggleTheme"
  | "snowEnabled"
  | "toggleSnow"
  | "simpleMode"
  | "setSimpleMode"
  | "businessType"
  | "setBusinessType"
  | "sidebarOpen"
  | "toggleSidebar"
  | "warehouse"
  | "setWarehouse"
  | "vehicleFilter"
  | "setVehicleFilter"
  | "usdRate"
  | "usdRateMode"
  | "cbuRate"
  | "receiptTemplate"
  | "sellerCommissions"
  | "customerOrders"
  | "setReceiptTemplate"
  | "setSellerCommission"
  | "createCustomerOrder"
  | "updateCustomerOrder"
  | "deleteCustomerOrder"
  | "setUsdRate"
  | "setUsdRateMode"
  | "fetchLiveUsdRate";

export function createSettingsSlice(
  set: StoreSet,
  get: StoreGet,
  resync: () => void,
): Pick<AuthSlice, SettingsSliceKeys> {
  return {
    theme: "light",
    toggleTheme: () => {
      const next = get().theme === "light" ? "dark" : "light";
      set({ theme: next });
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", next === "dark");
      }
    },
    snowEnabled: true,
    toggleSnow: () => {
      set({ snowEnabled: !get().snowEnabled });
    },
    simpleMode: false,
    setSimpleMode: (enabled: boolean) => {
      set({ simpleMode: enabled });
      const role = get().user?.role;
      if (role === "Admin" || role === "SuperAdmin") {
        syncApi(settingsApi.update({ simpleMode: enabled }));
      }
    },
    businessType: "auto",
    setBusinessType: (bt) => {
      const curTpl = get().receiptTemplate;
      const defaultSubs = Object.values(DEFAULT_RECEIPT_SUBTITLES) as string[];
      const shouldUpdateSub =
        !curTpl.headerSubtitle.trim() || defaultSubs.includes(curTpl.headerSubtitle);
      const nextTpl = shouldUpdateSub
        ? { ...curTpl, headerSubtitle: getDefaultReceiptSubtitle(bt) }
        : curTpl;
      set({ businessType: bt, receiptTemplate: nextTpl });
      const role = get().user?.role;
      if (role === "Admin" || role === "SuperAdmin") {
        syncApi(
          settingsApi.update({
            businessType: bt,
            ...(shouldUpdateSub ? { receiptTemplate: nextTpl } : {}),
          }),
        );
      }
    },
    sidebarOpen: true,
    toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
    warehouse: "Asosiy ombor",
    setWarehouse: (w) => set({ warehouse: w }),
    vehicleFilter: "all",
    setVehicleFilter: (v) => set({ vehicleFilter: v }),
    usdRate: 12835,
    usdRateMode: "manual",
    cbuRate: null,
    receiptTemplate: { ...DEFAULT_RECEIPT_TEMPLATE },
    sellerCommissions: {},
    customerOrders: [],

    setReceiptTemplate: (tpl) => {
      const merged = { ...DEFAULT_RECEIPT_TEMPLATE, ...tpl };
      set({ receiptTemplate: merged });
      const role = get().user?.role;
      if (role === "Admin" || role === "SuperAdmin") {
        syncApi(settingsApi.update({ receiptTemplate: merged }));
      }
    },

    setSellerCommission: (employeeId, pct) => {
      const cleanPct = Math.min(100, Math.max(0, Number(Number(pct).toFixed(2)) || 0));
      const next = { ...get().sellerCommissions, [employeeId]: cleanPct };
      if (cleanPct === 0) delete next[employeeId];
      set({ sellerCommissions: next });
      const role = get().user?.role;
      if (role === "Admin" || role === "SuperAdmin") {
        syncApi(settingsApi.update({ sellerCommissions: next }));
      }
    },

    createCustomerOrder: async (order) => {
      set({ customerOrders: [order, ...get().customerOrders] });
      syncApi(ordersApi.create(order), { onFail: resync });
      get().logAudit({
        action: "create",
        entity: "order",
        entityId: order.id,
        summary: `${tr("Yangi buyurtma (Zakaz)", "Новый заказ")}: ${order.customerName} — ${order.total.toLocaleString()} ${tr("so'm", "сум")}`,
      });
    },

    updateCustomerOrder: async (id, updates) => {
      set({
        customerOrders: get().customerOrders.map((o) => (o.id === id ? { ...o, ...updates } : o)),
      });
      syncApi(ordersApi.update(id, updates), { onFail: resync });
      get().logAudit({
        action: "update",
        entity: "order",
        entityId: id,
        summary: `${tr("Buyurtma yangilandi", "Заказ обновлён")} (${updates.status || tr("tahrir", "правка")})`,
      });
    },

    deleteCustomerOrder: async (id) => {
      set({ customerOrders: get().customerOrders.filter((o) => o.id !== id) });
      syncApi(ordersApi.delete(id), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "order",
        entityId: id,
        summary: `${tr("Buyurtma o'chirildi", "Заказ удалён")} (${id})`,
      });
    },

    setUsdRate: (rate: number) => {
      const validRate = rate > 0 ? rate : 12835;
      set({ usdRate: validRate, usdRateMode: "manual" });
      const role = get().user?.role;
      if (role === "Admin" || role === "SuperAdmin") {
        syncApi(settingsApi.update({ usdRate: validRate, usdRateMode: "manual" }));
      }
    },

    setUsdRateMode: (mode: "manual" | "cbu") => {
      const role = get().user?.role;
      const canSync = role === "Admin" || role === "SuperAdmin";
      if (mode === "cbu") {
        const cbu = get().cbuRate;
        if (cbu && cbu > 0) {
          set({ usdRateMode: "cbu", usdRate: cbu });
          if (canSync) {
            syncApi(settingsApi.update({ usdRateMode: "cbu", usdRate: cbu, cbuRate: cbu }));
          }
        } else {
          set({ usdRateMode: "cbu" });
          if (canSync) {
            syncApi(settingsApi.update({ usdRateMode: "cbu" }));
          }
          void get().fetchLiveUsdRate();
        }
      } else {
        set({ usdRateMode: "manual" });
        if (canSync) {
          syncApi(settingsApi.update({ usdRateMode: "manual", usdRate: get().usdRate }));
        }
      }
    },

    fetchLiveUsdRate: async () => {
      const liveRate = await fetchCbuRate();
      if (liveRate && liveRate > 0) {
        const isCbu = get().usdRateMode === "cbu";
        set((state) => ({
          cbuRate: liveRate,
          usdRate: state.usdRateMode === "cbu" ? liveRate : state.usdRate,
        }));
        const role = get().user?.role;
        if (role === "Admin" || role === "SuperAdmin") {
          syncApi(
            settingsApi.update({
              cbuRate: liveRate,
              ...(isCbu ? { usdRate: liveRate } : {}),
            }),
            { silent: true },
          );
        }
        return liveRate;
      }
      return null;
    },
  };
}
