// ─────────────── BACKEND API CLIENT ───────────────
// Barcha REST API so'rovlarini markazlashtirgan yordamchi modul.
// JWT tokenni localStorage-da saqlaydi va har bir so'rovga Authorization header qo'shadi.

import type {
  Product,
  Customer,
  Supplier,
  Employee,
  Sale,
  Expense,
  IncomingStock,
  AppUser,
  SessionUser,
  DebtPayment,
  PriceHistoryEntry,
  AuditEntry,
  UsedBatteryEntry,
  StoreTenant,
  StoreDetails,
  StoreEmployeeSummary,
  SaasPayment,
  SaasPaymentsResponse,
  SaasAnnouncement,
  SaasAnnouncementsResponse,
  SaasAuditLogsResponse,
  SaasPlanConfig,
  SaasPlansResponse,
  SaasTicket,
  SaasTicketsResponse,
  SaasTicketCategory,
  SaasTicketStatus,
} from "./types";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5001";

let activeStoreIdOverride: string | null = null;

export function getActiveStoreId(): string | null {
  return activeStoreIdOverride;
}

export function setActiveStoreId(storeId: string | null): void {
  activeStoreIdOverride = storeId;
}

// ─── Token boshqaruvi ───
export function getToken(): string | null {
  return localStorage.getItem("autoerp_token");
}

export function setToken(token: string): void {
  localStorage.setItem("autoerp_token", token);
}

export function removeToken(): void {
  localStorage.removeItem("autoerp_token");
}

// ─── Umumiy fetch yordamchisi ───
type ApiError = Error & { status?: number };

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (activeStoreIdOverride) {
    headers["X-Store-Id"] = activeStoreIdOverride;
  }

  const cleanBase = API_BASE.replace(/\/$/, "");
  const cleanPath = path.replace(/^\//, "");
  const url = `${cleanBase}/${cleanPath}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = (await res.json().catch(() => ({ error: res.statusText }))) as {
        error?: string;
      };
      const error = new Error(body.error || `HTTP ${res.status}`) as ApiError;
      error.status = res.status;
      throw error;
    }

    return res.json() as Promise<T>;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      const error = new Error("Server javob bermayapti. Iltimos qayta urinib ko'ring.") as ApiError;
      error.status = 0;
      throw error;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

// ─── AUTH ───
export async function apiLogin(email: string, password: string) {
  const data = await request<{ token: string; user: SessionUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setToken(data.token);
  return data;
}

export async function apiGetMe() {
  return request<{ user: SessionUser }>("/api/auth/me");
}

export async function apiGetPublicStats() {
  return request<{ products: number; customers: number; vehicleBrands: number }>(
    "/api/auth/public-stats",
  );
}

export async function apiGetActiveAnnouncements() {
  return request<SaasAnnouncement[]>("/api/auth/announcements");
}

export async function apiGetAuthPlans() {
  return request<SaasPlanConfig[]>("/api/auth/plans");
}

export async function apiGetStoreTickets() {
  return request<SaasTicket[]>("/api/auth/tickets");
}

export async function apiCreateStoreTicket(payload: {
  category: SaasTicketCategory;
  subject: string;
  message: string;
}) {
  return request<SaasTicket>("/api/auth/tickets", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiLogout() {
  removeToken();
}

// ─── CRUD yordamchi generator ───
function createCrudApi<T>(resource: string) {
  return {
    getAll: () => request<T[]>(`/api/${resource}`),
    create: (item: Partial<T>) =>
      request<T>(`/api/${resource}`, {
        method: "POST",
        body: JSON.stringify(item),
      }),
    update: (id: string, updates: Partial<T>) =>
      request<T>(`/api/${resource}/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      }),
    delete: (id: string) =>
      request<{ success: boolean }>(`/api/${resource}/${id}`, {
        method: "DELETE",
      }),
  };
}

// ─── RESURS API-LARI ───
export const productsApi = {
  ...createCrudApi<Product>("products"),
  getPage: (
    params: {
      page?: number;
      limit?: number;
      search?: string;
      category?: string;
      vehicle?: string;
    } = {},
  ) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== "") query.set(key, String(value));
    });
    return request<{ items: Product[]; page: number; limit: number; total: number; pages: number }>(
      `/api/products?${query.toString()}`,
    );
  },
  importBulk: (items: unknown[]) =>
    request<{ created: number; failed: number; errors: { name?: string; error: string }[] }>(
      "/api/products/import",
      { method: "POST", body: JSON.stringify({ items }) },
    ),
  priceHistory: (productId: string) =>
    request<PriceHistoryEntry[]>(`/api/products/${productId}/price-history`),
};

export const priceHistoryApi = {
  getAll: (productId?: string) =>
    request<PriceHistoryEntry[]>(
      `/api/products/price-history${productId ? `?productId=${productId}` : ""}`,
    ),
};

export const customersApi = createCrudApi<Customer>("customers");
export const suppliersApi = createCrudApi<Supplier>("suppliers");
export const employeesApi = createCrudApi<Employee>("employees");
export const expensesApi = createCrudApi<Expense>("expenses");
export const usedBatteriesApi = createCrudApi<UsedBatteryEntry>("used-batteries");

export const salesApi = {
  getAll: () => request<Sale[]>("/api/sales"),
  create: (sale: Omit<Sale, "id">) =>
    request<Sale>("/api/sales", {
      method: "POST",
      body: JSON.stringify(sale),
    }),
  update: (id: string, updates: Partial<Sale>) =>
    request<Sale>(`/api/sales/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/api/sales/${id}`, {
      method: "DELETE",
    }),
};

export const incomingApi = {
  getAll: () => request<IncomingStock[]>("/api/incoming"),
  create: (item: Omit<IncomingStock, "id">) =>
    request<IncomingStock>("/api/incoming", {
      method: "POST",
      body: JSON.stringify(item),
    }),
  update: (id: string, updates: Partial<IncomingStock>) =>
    request<IncomingStock>(`/api/incoming/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/api/incoming/${id}`, {
      method: "DELETE",
    }),
  applyBatch: (ids: string[]) =>
    request<{ success: boolean; count: number }>("/api/incoming/apply-batch", {
      method: "POST",
      body: JSON.stringify({ ids }),
    }),
};

export const debtPaymentsApi = {
  getAll: () => request<DebtPayment[]>("/api/debt-payments"),
  create: (payment: Omit<DebtPayment, "id">) =>
    request<DebtPayment>("/api/debt-payments", {
      method: "POST",
      body: JSON.stringify(payment),
    }),
};

export const usersApi = {
  getAll: () => request<AppUser[]>("/api/users"),
  create: (user: Omit<AppUser, "id">) =>
    request<AppUser>("/api/users", {
      method: "POST",
      body: JSON.stringify(user),
    }),
  update: (id: string, updates: Partial<AppUser>) =>
    request<AppUser>(`/api/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/api/users/${id}`, {
      method: "DELETE",
    }),
};

export const categoriesApi = {
  getAll: () => request<string[]>("/api/categories"),
  create: (name: string) =>
    request<{ name: string }>("/api/categories", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  update: (oldName: string, newName: string) =>
    request<{ name: string }>(`/api/categories/${encodeURIComponent(oldName)}`, {
      method: "PUT",
      body: JSON.stringify({ name: newName }),
    }),
  delete: (name: string) =>
    request<{ success: boolean }>(`/api/categories/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),
};

export const incomingCategoriesApi = {
  getAll: () => request<string[]>("/api/incoming-categories"),
  create: (name: string) =>
    request<{ name: string }>("/api/incoming-categories", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  update: (oldName: string, newName: string) =>
    request<{ name: string }>(`/api/incoming-categories/${encodeURIComponent(oldName)}`, {
      method: "PUT",
      body: JSON.stringify({ name: newName }),
    }),
  delete: (name: string) =>
    request<{ success: boolean }>(`/api/incoming-categories/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),
};

export const vehicleBrandsApi = {
  getAll: () => request<string[]>("/api/vehicle-brands"),
  create: (name: string) =>
    request<{ name: string }>("/api/vehicle-brands", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  update: (oldName: string, newName: string) =>
    request<{ name: string }>(`/api/vehicle-brands/${encodeURIComponent(oldName)}`, {
      method: "PUT",
      body: JSON.stringify({ name: newName }),
    }),
  delete: (name: string) =>
    request<{ success: boolean }>(`/api/vehicle-brands/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),
};

export const branchesApi = {
  getAll: () => request<string[]>("/api/branches"),
  create: (name: string) =>
    request<{ name: string }>("/api/branches", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  update: (oldName: string, newName: string) =>
    request<{ name: string }>(`/api/branches/${encodeURIComponent(oldName)}`, {
      method: "PUT",
      body: JSON.stringify({ name: newName }),
    }),
  delete: (name: string) =>
    request<{ success: boolean }>(`/api/branches/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),
};

export const auditApi = {
  getAll: () => request<AuditEntry[]>("/api/audit-logs"),
  log: (entry: Omit<AuditEntry, "id" | "ts" | "userId" | "userName">) =>
    request<AuditEntry>("/api/audit-logs", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  clear: () =>
    request<{ success: boolean }>("/api/audit-logs", {
      method: "DELETE",
    }),
};

export type AppSettingsPayload = {
  usdRate: number;
  usdRateMode: "manual" | "cbu";
  cbuRate: number | null;
};

export const settingsApi = {
  get: () => request<AppSettingsPayload>("/api/settings"),
  update: (updates: Partial<AppSettingsPayload>) =>
    request<AppSettingsPayload>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
};

export type CreateStorePayload = {
  name: string;
  ownerName?: string;
  phone?: string;
  address?: string;
  active?: boolean;
  maxUsers?: number;
  expiresAt?: string | null;
  plan?: string;
  allowedModules?: string[] | null;
  note?: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
};

export type CreateSaasPaymentPayload = {
  amount: number;
  months?: number;
  plan?: string;
  paymentMethod?: "Naqd" | "Karta" | "O'tkazma";
  paidAt?: string;
  note?: string;
  extendSubscription?: boolean;
};

export type CreateSaasAnnouncementPayload = {
  title: string;
  message: string;
  severity?: "info" | "warning" | "urgent";
  targetStoreId?: string | null;
  expiresAt?: string | null;
  active?: boolean;
};

export const storesApi = {
  getAll: () => request<StoreTenant[]>("/api/stores"),
  getDetails: (id: string) => request<StoreDetails>(`/api/stores/${id}/details`),
  getPayments: (storeId?: string) =>
    request<SaasPaymentsResponse>(
      storeId
        ? `/api/stores/payments?storeId=${encodeURIComponent(storeId)}`
        : "/api/stores/payments",
    ),
  createPayment: (storeId: string, payload: CreateSaasPaymentPayload) =>
    request<{ payment: SaasPayment; store: StoreTenant }>(`/api/stores/${storeId}/payments`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deletePayment: (paymentId: string) =>
    request<{ success: boolean }>(`/api/stores/payments/${paymentId}`, {
      method: "DELETE",
    }),
  getAnnouncements: () => request<SaasAnnouncementsResponse>("/api/stores/announcements"),
  createAnnouncement: (payload: CreateSaasAnnouncementPayload) =>
    request<SaasAnnouncement>("/api/stores/announcements", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAnnouncement: (annId: string, updates: Partial<CreateSaasAnnouncementPayload>) =>
    request<SaasAnnouncement>(`/api/stores/announcements/${annId}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  deleteAnnouncement: (annId: string) =>
    request<{ success: boolean }>(`/api/stores/announcements/${annId}`, {
      method: "DELETE",
    }),
  getAuditLogs: () => request<SaasAuditLogsResponse>("/api/stores/audit-logs"),
  clearAuditLogs: () =>
    request<{ success: boolean }>("/api/stores/audit-logs", {
      method: "DELETE",
    }),
  getPlans: () => request<SaasPlansResponse>("/api/stores/plans"),
  updatePlan: (
    planId: string,
    payload: {
      label?: string;
      monthlyPrice: number;
      maxUsers: number;
      description?: string;
      modules: string[];
    },
  ) =>
    request<SaasPlanConfig>(`/api/stores/plans/${planId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getTickets: () => request<SaasTicketsResponse>("/api/stores/tickets"),
  updateTicket: (ticketId: string, payload: { status?: SaasTicketStatus; adminReply?: string }) =>
    request<SaasTicket>(`/api/stores/tickets/${ticketId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteTicket: (ticketId: string) =>
    request<{ success: boolean }>(`/api/stores/tickets/${ticketId}`, {
      method: "DELETE",
    }),
  create: (payload: CreateStorePayload) =>
    request<StoreTenant>("/api/stores", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, updates: Partial<StoreTenant>) =>
    request<StoreTenant>(`/api/stores/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  updateUser: (storeId: string, userId: string, payload: { password?: string; active?: boolean }) =>
    request<StoreEmployeeSummary>(`/api/stores/${storeId}/users/${userId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/api/stores/${id}`, {
      method: "DELETE",
    }),
};
