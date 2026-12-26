import { isRuLang } from "@/lib/i18n";
import type { SaasPayment, SaasPaymentStatus, StoreTenant } from "@/lib/types";
import { isExpiredDate } from "./stores-constants";

const UZ_MONTHS_SHORT = [
  "Yan",
  "Fev",
  "Mar",
  "Apr",
  "May",
  "Iyn",
  "Iyl",
  "Avg",
  "Sen",
  "Okt",
  "Noy",
  "Dek",
];

const RU_MONTHS_SHORT = [
  "Янв",
  "Фев",
  "Мар",
  "Апр",
  "Май",
  "Июн",
  "Июл",
  "Авг",
  "Сен",
  "Окт",
  "Ноя",
  "Дек",
];

export type ScheduleCellStatus =
  | "paid"
  | "partial"
  | "pending"
  | "grace"
  | "overdue"
  | "upcoming"
  | "free";

export interface ScheduleMonthCell {
  ym: string;
  label: string;
  status: ScheduleCellStatus;
  paidAmount: number;
  pendingAmount: number;
  expectedAmount: number;
  matchingPayments: SaasPayment[];
}

export function getTashkentDateStr(offsetDays = 0): string {
  const d = new Date(Date.now() + 5 * 3600000);
  if (offsetDays !== 0) d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function getTashkentMonthStr(date = new Date()): string {
  return new Date(date.getTime() + 5 * 3600000).toISOString().slice(0, 7);
}

export function shiftMonthStr(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function buildMonthRange(centerYm: string, pastCount = 3, futureCount = 2): string[] {
  const list: string[] = [];
  for (let i = -pastCount; i <= futureCount; i += 1) {
    list.push(shiftMonthStr(centerYm, i));
  }
  return list;
}

export function formatMonthShortUz(ym: string, isRu = isRuLang()): string {
  const parts = String(ym || "").split("-");
  if (parts.length < 2) return ym;
  const yearShort = parts[0].slice(-2);
  const idx = Number(parts[1]) - 1;
  const name = (isRu ? RU_MONTHS_SHORT : UZ_MONTHS_SHORT)[idx] || parts[1];
  return `${name} '${yearShort}`;
}

export function doesPaymentCoverMonth(payment: SaasPayment, targetYm: string): boolean {
  const st = payment.status || "To'langan";
  if (st === "Bekor qilingan") return false;
  const baseYm = String(payment.billingMonth || payment.paidAt || "").slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(baseYm)) return false;
  const span = Math.max(1, Number(payment.months ?? 1));
  const [y, m] = baseYm.split("-").map(Number);
  const [ty, tm] = targetYm.split("-").map(Number);
  const diff = (ty - y) * 12 + (tm - m);
  return diff >= 0 && diff < span;
}

export function isStoreGraceActive(store: StoreTenant): boolean {
  return Boolean(
    store.active &&
    isExpiredDate(store.expiresAt) &&
    store.graceUntil &&
    !isExpiredDate(store.graceUntil),
  );
}

export function computeStoreMonthCell(
  store: StoreTenant,
  storePayments: SaasPayment[],
  ym: string,
  expectedAmount: number,
  currentYm = getTashkentMonthStr(),
): ScheduleMonthCell {
  const matchingPayments = storePayments.filter((p) => doesPaymentCoverMonth(p, ym));
  let paidAmount = 0;
  let pendingAmount = 0;
  let hasFullPaidFlag = false;
  let hasPartialFlag = false;

  for (const p of matchingPayments) {
    const st = p.status || "To'langan";
    const span = Math.max(1, Number(p.months ?? 1));
    const perMonthAmt = Number(p.amount || 0) / span;
    if (st === "To'langan") {
      paidAmount += perMonthAmt;
      hasFullPaidFlag = true;
    } else if (st === "Qisman") {
      paidAmount += perMonthAmt;
      hasPartialFlag = true;
    } else if (st === "Kutilmoqda") {
      pendingAmount += perMonthAmt;
    }
  }

  const label = formatMonthShortUz(ym);
  const base: Omit<ScheduleMonthCell, "status"> = {
    ym,
    label,
    paidAmount: Math.round(paidAmount),
    pendingAmount: Math.round(pendingAmount),
    expectedAmount,
    matchingPayments,
  };

  if (expectedAmount === 0 || store.id === "store_demo_zapzap") {
    return { ...base, status: hasFullPaidFlag ? "paid" : "free" };
  }

  if (hasFullPaidFlag || (expectedAmount > 0 && paidAmount >= expectedAmount)) {
    return { ...base, status: "paid" };
  }
  if (hasPartialFlag || paidAmount > 0) {
    return { ...base, status: "partial" };
  }
  if (pendingAmount > 0) {
    return { ...base, status: "pending" };
  }

  const createdYm = String(store.createdAt || "").slice(0, 7);
  if (createdYm && /^\d{4}-\d{2}$/.test(createdYm) && ym < createdYm) {
    return { ...base, status: "upcoming" };
  }

  if (ym === currentYm && isStoreGraceActive(store)) {
    return { ...base, status: "grace" };
  }

  if (ym <= currentYm) {
    // Agar muddati hali tugamagan bo'lsa (masalan yangi oyga o'tishda oldindan uzaytirilgan) -> kelgusi / faol
    const expiryYm = store.expiresAt ? String(store.expiresAt).slice(0, 7) : "";
    if (!store.expiresAt || (expiryYm >= ym && !isExpiredDate(store.expiresAt))) {
      return { ...base, status: ym === currentYm ? "pending" : "paid" };
    }
    if (isStoreGraceActive(store)) {
      return { ...base, status: "grace" };
    }
    return { ...base, status: "overdue" };
  }

  return { ...base, status: "upcoming" };
}

export const SCHEDULE_CELL_TONE: Record<ScheduleCellStatus, { label: string; cls: string }> = {
  paid: {
    label: "To'langan",
    cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  partial: {
    label: "Qisman",
    cls: "border-amber-500/45 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  pending: {
    label: "Kutilmoqda",
    cls: "border-sky-500/45 bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  grace: {
    label: "Imtiyozli",
    cls: "border-indigo-500/45 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  },
  overdue: {
    label: "Kechikkan",
    cls: "border-red-500/45 bg-red-500/15 text-red-700 dark:text-red-300",
  },
  upcoming: {
    label: "Oldinda",
    cls: "border-border/70 bg-muted/40 text-muted-foreground",
  },
  free: {
    label: "Bepul",
    cls: "border-border/50 bg-muted/20 text-muted-foreground",
  },
};

export function getScheduleCellLabel(status: ScheduleCellStatus, isRu = isRuLang()): string {
  switch (status) {
    case "paid":
      return isRu ? "Оплачено" : "To'langan";
    case "partial":
      return isRu ? "Частично" : "Qisman";
    case "pending":
      return isRu ? "Ожидается" : "Kutilmoqda";
    case "grace":
      return isRu ? "Льгота" : "Imtiyozli";
    case "overdue":
      return isRu ? "Просрочено" : "Kechikkan";
    case "upcoming":
      return isRu ? "Впереди" : "Oldinda";
    case "free":
      return isRu ? "Бесплатно" : "Bepul";
  }
}

export function getPaymentStatusBadgeMeta(
  status?: SaasPaymentStatus,
  isRu = isRuLang(),
): {
  label: string;
  className: string;
} {
  switch (status) {
    case "Qisman":
      return {
        label: isRu ? "Частично" : "Qisman",
        className: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
      };
    case "Kutilmoqda":
      return {
        label: isRu ? "Ожидается" : "Kutilmoqda",
        className: "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300",
      };
    case "Bekor qilingan":
      return {
        label: isRu ? "Отменено" : "Bekor qilingan",
        className: "border-border bg-muted text-muted-foreground line-through",
      };
    default:
      return {
        label: isRu ? "Оплачено" : "To'langan",
        className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
      };
  }
}
