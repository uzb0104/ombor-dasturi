import type { StoreBusinessType } from "@/lib/constants";
import type { SaasPaymentStatus } from "@/lib/types";

export function isExpiredDate(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return false;
  const d = new Date(expiresAt);
  if (Number.isNaN(d.getTime())) return false;
  d.setHours(23, 59, 59, 999);
  return d.getTime() < Date.now();
}

export function addMonthsIso(months: number): string {
  const d = new Date(Date.now() + 5 * 3600000);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().split("T")[0];
}

export const SAAS_AUDIT_LABELS: Record<string, { label: string; cls: string }> = {
  login: { label: "Kirish", cls: "bg-muted text-foreground" },
  create_store: {
    label: "Do'kon yaratildi",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  update_store: { label: "Do'kon tahrirlandi", cls: "bg-primary/15 text-primary" },
  activate_store: {
    label: "Faollashtirildi",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  block_store: {
    label: "Bloklandi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  delete_store: {
    label: "Do'kon o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  reset_user_password: {
    label: "Parol tiklandi",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  toggle_store_user: { label: "Xodim holati", cls: "bg-primary/15 text-primary" },
  create_payment: {
    label: "To'lov qabul",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  update_payment: {
    label: "To'lov holati",
    cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  grant_grace: {
    label: "Imtiyoz berildi",
    cls: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  },
  revoke_grace: {
    label: "Imtiyoz bekor",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  delete_payment: {
    label: "To'lov o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  create_announcement: { label: "Yangi e'lon", cls: "bg-primary/15 text-primary" },
  update_announcement: { label: "E'lon tahrirlandi", cls: "bg-primary/15 text-primary" },
  delete_announcement: {
    label: "E'lon o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  update_plan: { label: "Tarif yangilandi", cls: "bg-primary/15 text-primary" },
  update_ticket: {
    label: "Murojaat javobi",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  delete_ticket: {
    label: "Murojaat o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  update_telegram_platform: {
    label: "Platforma Telegram bot",
    cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
};

export interface StoreCreateFormState {
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  plan: string;
  businessType: StoreBusinessType;
  maxUsers: number;
  maxBranches: number;
  allowedModules: string[] | null;
  expiresAt: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export interface StoreEditFormState {
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  plan: string;
  businessType: StoreBusinessType;
  maxUsers: number;
  maxBranches: number;
  allowedModules: string[] | null;
  expiresAt: string;
  active: boolean;
  note: string;
}

export interface PaymentFormState {
  storeId: string;
  plan: string;
  months: number;
  amount: number;
  paymentMethod: "Naqd" | "Karta" | "O'tkazma";
  paidAt: string;
  billingMonth: string;
  status: SaasPaymentStatus;
  extendSubscription: boolean;
  note: string;
}

export interface AnnouncementFormState {
  title: string;
  message: string;
  severity: "info" | "warning" | "urgent";
  targetStoreId: string;
  expiresAt: string;
}

export interface PlanFormState {
  label: string;
  monthlyPrice: number;
  maxUsers: number;
  maxBranches: number;
  description: string;
  modules: string[];
}
