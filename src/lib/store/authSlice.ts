import { toast } from "sonner";
import {
  ALL_PERMISSIONS,
  DEFAULT_RECEIPT_TEMPLATE,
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
import { tr } from "../i18n";
import { createSettingsSlice } from "./settingsSlice";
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
            summary: `${data.user.name} ${tr("tizimga kirdi", "вошёл в систему")}`,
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
        summary: `${get().user?.name || ""} ${tr("tizimdan chiqdi", "вышел из системы")}`,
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
      if (!token) {
        if (get().user) {
          setActiveStoreId(null);
          setActiveBranch(null);
          set({
            ...EMPTY_TENANT_STATE,
            user: null,
            activeStoreId: null,
            activeBranch: "all",
            stores: [],
          });
        }
        return;
      }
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
        toast.error(
          err instanceof Error
            ? err.message
            : tr("Ma'lumotlarni yuklab bo'lmadi", "Не удалось загрузить данные"),
        );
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
          summary: `${tr("Yangi foydalanuvchi", "Новый пользователь")}: ${u.name} (${u.role})`,
        });
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : tr("Foydalanuvchi qo'shilmadi", "Не удалось добавить пользователя"),
        );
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
          summary: `${tr("Foydalanuvchi yangilandi", "Пользователь обновлён")}: ${prev?.name}`,
        });
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : tr("Foydalanuvchi yangilanmadi", "Не удалось обновить пользователя"),
        );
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
        summary: `${tr("Foydalanuvchi o'chirildi", "Пользователь удалён")}: ${prev?.name}${reason ? ` (${tr("Sabab", "Причина")}: ${reason})` : ""}`,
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
          summary: `${tr("Profil yangilandi", "Профиль обновлён")}: ${name} (${email})`,
        });
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : tr("Profil yangilanmadi", "Не удалось обновить профиль"),
        );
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
          summary: tr("Parol o'zgartirildi", "Пароль изменён"),
        });
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : tr("Parol o'zgartirilmadi", "Не удалось изменить пароль"),
        );
        return false;
      }
    },

    ...createSettingsSlice(set, get, resync),
  };
};
