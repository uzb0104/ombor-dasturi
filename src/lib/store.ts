import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ALL_PERMISSIONS } from "./constants";
import { createAuthSlice } from "./store/authSlice";
import { createCatalogSlice } from "./store/catalogSlice";
import { createOpsSlice } from "./store/opsSlice";
import { createSalesSlice } from "./store/salesSlice";
import type { StoreState } from "./store/types";

export type { StoreState } from "./store/types";

export const useStore = create<StoreState>()(
  persist(
    (...a) => ({
      ...createAuthSlice(...a),
      ...createCatalogSlice(...a),
      ...createSalesSlice(...a),
      ...createOpsSlice(...a),
    }),
    {
      name: "autoerp-pro-v2",
      // Version 8: Biznes ma'lumotlari localStorage keshdan olib tashlandi.
      // Faqat UI sozlamalari va sessiya saqlanadi.
      // Barcha biznes ma'lumotlari har doim Supabase backendidan yuklanadi.
      version: 8,
      partialize: (s) => ({
        user: s.user,
        activeStoreId: s.activeStoreId,
        theme: s.theme,
        simpleMode: s.simpleMode,
        businessType: s.businessType,
        warehouse: s.warehouse,
        vehicleFilter: s.vehicleFilter,
        sidebarOpen: s.sidebarOpen,
        usdRate: s.usdRate,
        usdRateMode: s.usdRateMode,
        cbuRate: s.cbuRate,
      }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      migrate: (persisted: any) => {
        if (!persisted) return persisted;
        if (persisted.user) {
          if (!persisted.user.permissions || persisted.user.permissions.length === 0) {
            persisted.user.permissions = ALL_PERMISSIONS;
          }
          if (persisted.user.role === "Admin" || persisted.user.role === "SuperAdmin") {
            persisted.user.permissions = ALL_PERMISSIONS;
          }
        }
        return persisted;
      },
    },
  ),
);
