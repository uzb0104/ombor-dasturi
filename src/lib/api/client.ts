// ─────────────── BACKEND API CLIENT CORE ───────────────
// Token, X-Store-Id, umumiy fetch wrapper va Auth endpointlari.

import type {
  DemoRequest,
  PlatformContactSettings,
  SaasAnnouncement,
  SaasPlanConfig,
  SaasTicket,
  SaasTicketCategory,
  SessionUser,
} from "../types";
import { tr } from "../i18n";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5001";

let activeStoreIdOverride: string | null = null;
let activeBranchOverride: string | null = null;

export function getActiveStoreId(): string | null {
  return activeStoreIdOverride;
}

export function setActiveStoreId(storeId: string | null): void {
  activeStoreIdOverride = storeId;
}

export function getActiveBranch(): string | null {
  return activeBranchOverride;
}

export function setActiveBranch(branch: string | null): void {
  activeBranchOverride = branch && branch !== "all" ? branch : null;
}

export function getToken(): string | null {
  return localStorage.getItem("autoerp_token");
}

export function setToken(token: string): void {
  localStorage.setItem("autoerp_token", token);
}

export function removeToken(): void {
  localStorage.removeItem("autoerp_token");
}

type ApiError = Error & { status?: number };

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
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
  if (activeBranchOverride) {
    headers["X-Branch"] = activeBranchOverride;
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
      const error = new Error(
        tr(
          "Server javob bermayapti. Iltimos qayta urinib ko'ring.",
          "Сервер не отвечает. Пожалуйста, попробуйте ещё раз.",
        ),
      ) as ApiError;
      error.status = 0;
      throw error;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export function createCrudApi<T>(resource: string) {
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
    delete: (id: string, reason?: string) =>
      request<{ success: boolean }>(`/api/${resource}/${id}`, {
        method: "DELETE",
        ...(reason ? { body: JSON.stringify({ reason }) } : {}),
      }),
  };
}

export function createStringCrudApi(resource: string) {
  return {
    getAll: () => request<string[]>(`/api/${resource}`),
    create: (name: string) =>
      request<{ name: string }>(`/api/${resource}`, {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    update: (oldName: string, newName: string) =>
      request<{ name: string }>(`/api/${resource}/${encodeURIComponent(oldName)}`, {
        method: "PUT",
        body: JSON.stringify({ name: newName }),
      }),
    delete: (name: string, reason?: string) =>
      request<{ success: boolean }>(`/api/${resource}/${encodeURIComponent(name)}`, {
        method: "DELETE",
        ...(reason ? { body: JSON.stringify({ reason }) } : {}),
      }),
  };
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

export async function apiDemoLogin() {
  const data = await request<{ token: string; user: SessionUser }>("/api/auth/demo-login", {
    method: "POST",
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

export async function apiGetPlatformContact() {
  return request<PlatformContactSettings>("/api/auth/platform-contact");
}

export async function apiSubmitDemoRequest(payload: {
  name: string;
  phone: string;
  storeName?: string;
  branchesCount?: number;
  plan?: string;
  note?: string;
}) {
  return request<{ success: boolean; request: DemoRequest }>("/api/auth/demo-request", {
    method: "POST",
    body: JSON.stringify(payload),
  });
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
