import type {
  AppUser,
  AuditEntry,
  CustomerOrder,
  DemoRequest,
  DemoRequestStatus,
  DemoRequestsResponse,
  Employee,
  Expense,
  PlatformContactResponse,
  PlatformContactSettings,
  ReceiptTemplate,
  SaasAnnouncement,
  SaasAnnouncementsResponse,
  SaasAuditLogsResponse,
  SaasExpiryRemindersResponse,
  SaasPayment,
  SaasPaymentStatus,
  SaasPaymentsResponse,
  SaasPlanConfig,
  SaasPlansResponse,
  SaasTicket,
  SaasTicketsResponse,
  SaasTicketStatus,
  StoreDetails,
  StoreEmployeeSummary,
  StoreTenant,
  TelegramConfig,
  TelegramConfigResponse,
  TelegramPlatformInfo,
  TelegramSupportMessage,
  TelegramSupportThread,
} from "../types";
import { createCrudApi, getToken, request } from "./client";

export const employeesApi = createCrudApi<Employee>("employees");
export const expensesApi = createCrudApi<Expense>("expenses");

export const usersApi = {
  getAll: () => request<AppUser[]>("/api/users"),
  getSuperAdmins: () => request<AppUser[]>("/api/users/superadmins"),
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
  delete: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/api/users/${id}`, {
      method: "DELETE",
      ...(reason ? { body: JSON.stringify({ reason }) } : {}),
    }),
};

export const auditApi = {
  getAll: () => request<AuditEntry[]>("/api/audit-logs"),
  log: (entry: Omit<AuditEntry, "id" | "ts" | "userId" | "userName">) =>
    request<AuditEntry>("/api/audit-logs", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  clear: (reason?: string) =>
    request<{ success: boolean }>("/api/audit-logs", {
      method: "DELETE",
      ...(reason ? { body: JSON.stringify({ reason }) } : {}),
    }),
};

export type AppSettingsPayload = {
  usdRate: number;
  usdRateMode: "manual" | "cbu";
  cbuRate: number | null;
  simpleMode?: boolean;
  businessType?: "auto" | "construction" | "general";
  sellerCommissions?: Record<string, number>;
  customerOrders?: CustomerOrder[];
  receiptTemplate?: ReceiptTemplate;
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
  maxBranches?: number;
  expiresAt?: string | null;
  plan?: string;
  businessType?: "auto" | "construction" | "general";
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
  billingMonth?: string;
  status?: SaasPaymentStatus;
  note?: string;
  extendSubscription?: boolean;
};

export type UpdateSaasPaymentPayload = {
  status?: SaasPaymentStatus;
  amount?: number;
  billingMonth?: string;
  note?: string;
  extendSubscription?: boolean;
};

export type GrantStoreGracePayload = {
  graceUntil?: string | null;
  days?: number;
  graceNote?: string;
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
  updatePayment: (paymentId: string, payload: UpdateSaasPaymentPayload) =>
    request<{ payment: SaasPayment; store: StoreTenant | null }>(
      `/api/stores/payments/${paymentId}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    ),
  deletePayment: (paymentId: string) =>
    request<{ success: boolean }>(`/api/stores/payments/${paymentId}`, {
      method: "DELETE",
    }),
  grantGrace: (storeId: string, payload: GrantStoreGracePayload) =>
    request<StoreTenant>(`/api/stores/${storeId}/grace`, {
      method: "POST",
      body: JSON.stringify(payload),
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
      maxBranches?: number;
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
  getDemoRequests: () => request<DemoRequestsResponse>("/api/stores/demo-requests"),
  updateDemoRequestStatus: (id: string, status: DemoRequestStatus) =>
    request<DemoRequest>(`/api/stores/demo-requests/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),
  deleteDemoRequest: (id: string) =>
    request<{ success: boolean }>(`/api/stores/demo-requests/${id}`, {
      method: "DELETE",
    }),
  getPlatformTelegram: () => request<TelegramPlatformInfo>("/api/stores/telegram-platform"),
  updatePlatformTelegram: (payload: {
    botToken?: string;
    webhookBaseUrl?: string;
    disableWebhook?: boolean;
  }) =>
    request<TelegramPlatformInfo>("/api/stores/telegram-platform", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getSupportThreads: () =>
    request<{
      threads: TelegramSupportThread[];
      totalUnread: number;
      tableMissing?: boolean;
    }>("/api/stores/support-chat/threads"),
  getSupportMessages: (chatId: string) =>
    request<{
      thread: TelegramSupportThread | null;
      messages: TelegramSupportMessage[];
      tableMissing?: boolean;
    }>(`/api/stores/support-chat/threads/${encodeURIComponent(chatId)}`),
  replySupportThread: (chatId: string, text: string) =>
    request<{
      message: TelegramSupportMessage;
      thread: TelegramSupportThread;
      delivered: boolean;
      deliveryError?: string;
    }>(`/api/stores/support-chat/threads/${encodeURIComponent(chatId)}/reply`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  updateSupportThreadStatus: (chatId: string, status: "open" | "closed") =>
    request<{ thread: TelegramSupportThread }>(
      `/api/stores/support-chat/threads/${encodeURIComponent(chatId)}/status`,
      { method: "PUT", body: JSON.stringify({ status }) },
    ),
  deleteSupportThread: (chatId: string) =>
    request<{ success: boolean }>(
      `/api/stores/support-chat/threads/${encodeURIComponent(chatId)}`,
      { method: "DELETE" },
    ),
  fetchSupportPhotoUrl: async (fileId: string): Promise<string | null> => {
    const token = getToken();
    const base = (import.meta.env.VITE_API_URL || "http://localhost:5001").replace(/\/$/, "");
    const res = await fetch(`${base}/api/stores/support-chat/photo/${encodeURIComponent(fileId)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
  getPlatformContact: () => request<PlatformContactResponse>("/api/stores/platform-contact"),
  updatePlatformContact: (payload: PlatformContactSettings) =>
    request<PlatformContactResponse>("/api/stores/platform-contact", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getExpiryReminders: (days?: number) =>
    request<SaasExpiryRemindersResponse>(
      days ? `/api/stores/expiry-reminders?days=${days}` : "/api/stores/expiry-reminders",
    ),
  updateExpiryReminders: (payload: { enabled: boolean; days: number }) =>
    request<SaasExpiryRemindersResponse>("/api/stores/expiry-reminders", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  sendExpiryReminders: (storeId?: string) =>
    request<{
      ok: boolean;
      sentCount: number;
      skippedCount: number;
      sent: Array<{ storeId: string; storeName: string; daysLeft: number }>;
      skipped: Array<{ storeId: string; storeName: string; reason: string }>;
    }>("/api/stores/expiry-reminders/send", {
      method: "POST",
      body: JSON.stringify(storeId ? { storeId } : {}),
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
  resetDemo: () =>
    request<{ success: boolean; storeId: string }>("/api/stores/demo/reset", {
      method: "POST",
    }),
};

export const telegramApi = {
  getConfig: () => request<TelegramConfigResponse>("/api/telegram/config"),
  updateConfig: (payload: Partial<TelegramConfig>) =>
    request<{ config: TelegramConfig }>("/api/telegram/config", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  generateConnectLink: () =>
    request<{
      ok: boolean;
      connectCode: string;
      botUsername: string;
      hasPlatformBot: boolean;
      deepLink: string | null;
    }>("/api/telegram/connect-link", { method: "POST" }),
  checkConnect: () =>
    request<{ connected: boolean; config: TelegramConfig }>("/api/telegram/check-connect", {
      method: "POST",
    }),
  disconnect: () =>
    request<{ config: TelegramConfig }>("/api/telegram/disconnect", { method: "POST" }),
  test: (payload?: { botToken?: string; chatId?: string }) =>
    request<{ success: boolean }>("/api/telegram/test", {
      method: "POST",
      body: JSON.stringify(payload || {}),
    }),
  sendDaily: (date?: string) =>
    request<{ success: boolean; preview: string }>("/api/telegram/send-daily", {
      method: "POST",
      body: JSON.stringify(date ? { date } : {}),
    }),
};
