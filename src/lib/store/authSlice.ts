import { toast } from "sonner";
import {
  ALL_PERMISSIONS,
  DEFAULT_RECEIPT_SUBTITLES,
  DEFAULT_RECEIPT_TEMPLATE,
  fetchCbuRate,
  getDefaultReceiptSubtitle,
  getDefaultReceiptTemplate,
  hasRoutePermission,
} from "../constants";
import {
  apiDemoLogin,
  apiGetMe,
  apiLogin,
  apiLogout,
  auditApi,
  branchesApi,
  categoriesApi,
  customersApi,
  debtPaymentsApi,
  employeesApi,
  expensesApi,
  getToken,
  incomingApi,
  incomingCategoriesApi,
  ordersApi,
  productsApi,
  returnsApi,
  salesApi,
  setActiveBranch,
  setActiveStoreId,
  settingsApi,
  storesApi,
  suppliersApi,
  transfersApi,
  usedBatteriesApi,
  usersApi,
  vehicleBrandsApi,
} from "../api";
import { formatApiError, syncApi } from "../api-sync";
import type { AuthSlice, SliceCreator } from "./types";

let sessionRestorePromise: Promise<void> | null = null;

const EMPTY_TENANT_STATE = {
  products: [],
  customers: [],
  suppliers: [],
  employees: [],
  sales: [],
  expenses: [],
  incoming: [],
  debtPayments: [],
  categories: [],
  incomingCategories: [],
  vehicleBrands: [],
  branches: [],
  transfers: [],
  transfersTableMissing: false,
  returns: [],
  returnsTableMissing: false,
  auditLog: [],
  appUsers: [],
  usedBatteries: [],
  receiptTemplate: { ...DEFAULT_RECEIPT_TEMPLATE },
  sellerCommissions: {},
  customerOrders: [],
  _loading: false,
  _initialized: false,
};

export const createAuthSlice: SliceCreator<AuthSlice> = (set, get) => {
  const resync = () => {
    void get().loadFromBackend();
  };

  return {
    user: null,
    appUsers: [],
    stores: [],
    activeStoreId: null,
    activeBranch: "all",
    _loading: false,
    _initialized: false,

    loadStores: async () => {
      if (get().user?.role !== "SuperAdmin") return;
      try {
        const stores = await storesApi.getAll();
        set({ stores });
      } catch (err) {
        toast.error(formatApiError(err));
      }
    },

    switchActiveStore: async (storeId) => {
      setActiveStoreId(storeId);
      setActiveBranch(null);
      if (!storeId) {
        set({
          ...EMPTY_TENANT_STATE,
          activeStoreId: null,
          activeBranch: "all",
        });
        return;
      }
      set({ ...EMPTY_TENANT_STATE, activeStoreId: storeId, activeBranch: "all" });
      await get().loadFromBackend();
    },

    switchActiveBranch: async (branch) => {
      const locked = get().user?.branch;
      if (locked) return;
      const next = branch && branch !== "all" ? branch : "all";
      setActiveBranch(next === "all" ? null : next);
      set({ activeBranch: next });
      await get().loadFromBackend();
    },

    createStore: async (payload) => {
      const created = await storesApi.create(payload);
      set({ stores: [created, ...get().stores] });
      return created;
    },

    updateStore: async (id, updates) => {
      const updated = await storesApi.update(id, updates);
      set({
        stores: get().stores.map((s) => (s.id === id ? { ...s, ...updated } : s)),
      });
      return updated;
    },

    deleteStore: async (id) => {
      await storesApi.delete(id);
      set({ stores: get().stores.filter((s) => s.id !== id) });
      if (get().activeStoreId === id) {
        setActiveStoreId(null);
        set({ activeStoreId: null });
      }
    },

    // ─── AUTH: Backend JWT bilan ───
    login: async (email, password) => {
      try {
        setActiveStoreId(null);
        const data = await apiLogin(email, password);
        const perms = data.user.role === "Admin" ? ALL_PERMISSIONS : data.user.permissions || [];
        const lockedBranch = data.user.branch || null;
        setActiveBranch(lockedBranch);
        set({
          ...EMPTY_TENANT_STATE,
          user: { ...data.user, permissions: perms },
          activeStoreId: null,
          activeBranch: lockedBranch || "all",
        });
        if (data.user.role === "SuperAdmin") {
          set({ _initialized: true });
          await get().loadStores();
        } else {
          get().logAudit({
            action: "login",
            entity: "session",
            summary: `${data.user.name} tizimga kirdi`,
          });
          await get().loadFromBackend();
        }
        return true;
      } catch (err: unknown) {
        const status =
          typeof err === "object" && err !== null && "status" in err
            ? Number((err as { status?: number }).status)
            : undefined;
        if (status === 403 || !status || status >= 500) {
          throw err;
        }
        return false;
      }
    },

    demoLogin: async () => {
      setActiveStoreId(null);
      const data = await apiDemoLogin();
      const perms = ALL_PERMISSIONS;
      setActiveBranch(null);
      set({
        ...EMPTY_TENANT_STATE,
        user: { ...data.user, permissions: perms },
        activeStoreId: null,
        activeBranch: "all",
      });
      await get().loadFromBackend();
      return true;
    },

    logout: () => {
      get().logAudit({
        action: "logout",
        entity: "session",
        summary: `${get().user?.name || ""} tizimdan chiqdi`,
      });
      apiLogout();
      setActiveStoreId(null);
      setActiveBranch(null);
      set({
        ...EMPTY_TENANT_STATE,
        user: null,
        activeStoreId: null,
        activeBranch: "all",
        stores: [],
      });
    },

    // Sahifa yangilanganda sessiyani tiklash
    restoreSession: async () => {
      const token = getToken();
      if (!token) return;
      if (!sessionRestorePromise) {
        sessionRestorePromise = (async () => {
          try {
            const currentActiveStore = get().activeStoreId;
            setActiveStoreId(currentActiveStore);
            const data = await apiGetMe();
            const perms =
              data.user.role === "Admin" ? ALL_PERMISSIONS : data.user.permissions || [];
            const lockedBranch = data.user.branch || null;
            const nextBranch = lockedBranch || get().activeBranch || "all";
            setActiveBranch(nextBranch === "all" ? null : nextBranch);
            set({ user: { ...data.user, permissions: perms }, activeBranch: nextBranch });
            if (data.user.role !== "SuperAdmin") {
              setActiveStoreId(null);
              set({ activeStoreId: null });
              await get().loadFromBackend();
            } else {
              await get().loadStores();
              if (get().activeStoreId) {
                await get().loadFromBackend();
              } else {
                set({ _initialized: true });
              }
            }
          } catch (err: unknown) {
            const status =
              typeof err === "object" && err !== null && "status" in err
                ? Number((err as { status?: number }).status)
                : undefined;
            if (status === 401 || status === 403) {
              apiLogout();
              setActiveStoreId(null);
              setActiveBranch(null);
              set({ user: null, activeStoreId: null, activeBranch: "all" });
            }
          }
        })();
      }
      try {
        await sessionRestorePromise;
      } finally {
        sessionRestorePromise = null;
      }
    },

    // ─── BACKENDDAN MA'LUMOTLARNI YUKLASH ───
    loadFromBackend: async () => {
      if (get()._loading) return;
      if (get().user?.role === "SuperAdmin" && !get().activeStoreId) {
        set({ _loading: false, _initialized: true });
        return;
      }
      set({ _loading: true });
      const currentUser = get().user;
      const currentStoreId = get().activeStoreId;
      const can = (path: string) => hasRoutePermission(currentUser, path, currentStoreId);
      const isAdminOrSuper = currentUser?.role === "Admin" || currentUser?.role === "SuperAdmin";
      try {
        const [
          products,
          customers,
          suppliers,
          employees,
          sales,
          expenses,
          incoming,
          debtPayments,
          categories,
          incomingCategories,
          vehicleBrands,
          branches,
          transfersRes,
          returnsRes,
          auditLog,
          appUsers,
          usedBatteries,
          appSettings,
        ] = await Promise.all([
          can("/products")
            ? productsApi
                .getAll()
                .then((items) => (Array.isArray(items) ? items : []))
                .catch(() => (Array.isArray(get().products) ? get().products : []))
            : Promise.resolve([]),
          customersApi.getAll().catch(() => get().customers),
          suppliersApi.getAll().catch(() => get().suppliers),
          employeesApi.getAll().catch(() => get().employees),
          can("/sales") ? salesApi.getAll().catch(() => get().sales) : Promise.resolve([]),
          expensesApi.getAll().catch(() => get().expenses),
          can("/incoming") ? incomingApi.getAll().catch(() => get().incoming) : Promise.resolve([]),
          can("/debts")
            ? debtPaymentsApi.getAll().catch(() => get().debtPayments)
            : Promise.resolve([]),
          categoriesApi.getAll().catch(() => get().categories),
          incomingCategoriesApi.getAll().catch(() => get().incomingCategories),
          vehicleBrandsApi.getAll().catch(() => get().vehicleBrands),
          branchesApi.getAll().catch(() => get().branches),
          can("/transfers")
            ? transfersApi
                .getAll()
                .catch(() => ({ transfers: get().transfers, tableMissing: false }))
            : Promise.resolve({ transfers: [], tableMissing: false }),
          can("/returns")
            ? returnsApi.getAll().catch(() => ({ returns: get().returns, tableMissing: false }))
            : Promise.resolve({ returns: [], tableMissing: false }),
          isAdminOrSuper && can("/audit")
            ? auditApi.getAll().catch(() => get().auditLog)
            : Promise.resolve([]),
          isAdminOrSuper ? usersApi.getAll().catch(() => get().appUsers) : Promise.resolve([]),
          usedBatteriesApi.getAll().catch(() => get().usedBatteries),
          settingsApi.get().catch(() => null),
        ]);
        set({
          products,
          customers,
          suppliers,
          employees,
          sales,
          expenses,
          incoming,
          debtPayments,
          categories: (categories || [])
            .slice()
            .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
          incomingCategories: (Array.isArray(incomingCategories) ? incomingCategories : [])
            .slice()
            .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
          vehicleBrands: (vehicleBrands || [])
            .slice()
            .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
          branches,
          transfers: transfersRes?.transfers || [],
          transfersTableMissing: Boolean(transfersRes?.tableMissing),
          returns: returnsRes?.returns || [],
          returnsTableMissing: Boolean(returnsRes?.tableMissing),
          auditLog,
          appUsers,
          usedBatteries,
          ...(appSettings
            ? {
                usdRate: appSettings.usdRate > 0 ? appSettings.usdRate : get().usdRate,
                usdRateMode: appSettings.usdRateMode,
                cbuRate: appSettings.cbuRate ?? get().cbuRate,
                simpleMode:
                  appSettings.simpleMode !== undefined
                    ? Boolean(appSettings.simpleMode)
                    : get().simpleMode,
                businessType: appSettings.businessType || get().businessType,
                sellerCommissions: appSettings.sellerCommissions || get().sellerCommissions,
                customerOrders: Array.isArray(appSettings.customerOrders)
                  ? appSettings.customerOrders
                  : get().customerOrders,
                receiptTemplate: appSettings.receiptTemplate
                  ? {
                      ...getDefaultReceiptTemplate(appSettings.businessType || get().businessType),
                      ...appSettings.receiptTemplate,
                    }
                  : get().receiptTemplate,
              }
            : {}),
          _loading: false,
          _initialized: true,
        });
        void get().fetchLiveUsdRate();
      } catch (err) {
        set({ _loading: false });
        toast.error(err instanceof Error ? err.message : "Ma'lumotlarni yuklab bo'lmadi");
      }
    },

    addAppUser: async (u) => {
      const id = `usr_${Math.random().toString(36).slice(2, 9)}`;
      const newUser = { ...u, id };
      try {
        const created = await usersApi.create(newUser);
        set({ appUsers: [created || newUser, ...get().appUsers] });
        get().logAudit({
          action: "create",
          entity: "user",
          entityId: id,
          summary: `Yangi foydalanuvchi: ${u.name} (${u.role})`,
        });
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Foydalanuvchi qo'shilmadi");
        return false;
      }
    },

    updateAppUser: async (id, u) => {
      const prev = get().appUsers.find((x) => x.id === id);
      try {
        const updated = await usersApi.update(id, u);
        set({
          appUsers: get().appUsers.map((x) => (x.id === id ? { ...x, ...(updated || u) } : x)),
        });
        get().logAudit({
          action: "update",
          entity: "user",
          entityId: id,
          summary: `Foydalanuvchi yangilandi: ${prev?.name}`,
        });
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Foydalanuvchi yangilanmadi");
        return false;
      }
    },

    deleteAppUser: (id, reason) => {
      const prev = get().appUsers.find((x) => x.id === id);
      set({ appUsers: get().appUsers.filter((x) => x.id !== id) });
      syncApi(usersApi.delete(id, reason), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "user",
        entityId: id,
        summary: `Foydalanuvchi o'chirildi: ${prev?.name}${reason ? ` (Sabab: ${reason})` : ""}`,
      });
    },

    updateProfile: async (data) => {
      const u = get().user;
      if (!u) return false;
      const name = data.name;
      const email = u.branch ? u.email : (data.email || u.email).trim().toLowerCase();
      try {
        await usersApi.update(u.id, u.branch ? { name } : { name, email });
        set({ user: { ...u, name, email } });
        set({
          appUsers: get().appUsers.map((x) => (x.id === u.id ? { ...x, name, email } : x)),
        });
        get().logAudit({
          action: "update",
          entity: "profile",
          summary: `Profil yangilandi: ${name} (${email})`,
        });
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Profil yangilanmadi");
        return false;
      }
    },

    changePassword: async (currentPassword, newPassword) => {
      const u = get().user;
      if (!u) return false;
      try {
        await usersApi.update(u.id, { password: newPassword, oldPassword: currentPassword });
        get().logAudit({
          action: "update",
          entity: "security",
          summary: `Parol o'zgartirildi`,
        });
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Parol o'zgartirilmadi");
        return false;
      }
    },

    theme: "light",
    toggleTheme: () => {
      const next = get().theme === "light" ? "dark" : "light";
      set({ theme: next });
      if (typeof document !== "undefined")
        document.documentElement.classList.toggle("dark", next === "dark");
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
        summary: `Yangi buyurtma (Zakaz): ${order.customerName} — ${order.total.toLocaleString()} so'm`,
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
        summary: `Buyurtma yangilandi (${updates.status || "tahrir"})`,
      });
    },

    deleteCustomerOrder: async (id) => {
      set({ customerOrders: get().customerOrders.filter((o) => o.id !== id) });
      syncApi(ordersApi.delete(id), { onFail: resync });
      get().logAudit({
        action: "delete",
        entity: "order",
        entityId: id,
        summary: `Buyurtma o'chirildi (${id})`,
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
};
