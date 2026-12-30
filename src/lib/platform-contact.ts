import type { PlatformContactSettings, PlatformHolidayConfig } from "./types";

export const DEFAULT_HOLIDAY_CONFIG: PlatformHolidayConfig = {
  tickerEnabled: false,
  tickerBadge: "",
  tickerSticker: "❄️",
  tickerTextUz: "",
  tickerTextRu: "",
  tickerLink: "",
  tickerTone: "emerald",
  tickerSpeed: "normal",
  effect: "snow",
  effectDensity: "light",
  scope: "all",
};

export const EMPTY_PLATFORM_CONTACT: PlatformContactSettings = {
  supportPhone: "",
  supportTelegram: "",
  workingHours: "",
  paymentCardNumber: "",
  paymentCardHolder: "",
  paymentBankName: "",
  paymentNote: "",
  holidayConfig: { ...DEFAULT_HOLIDAY_CONFIG },
  updatedBy: "",
  updatedAt: null,
};

export function normalizeTelegramHref(raw: string | null | undefined): string | null {
  const val = String(raw || "").trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) return val;
  if (/^t\.me\//i.test(val)) return `https://${val}`;
  const clean = val.replace(/^@+/, "");
  return clean ? `https://t.me/${clean}` : null;
}

export function formatTelegramDisplay(raw: string | null | undefined): string {
  const val = String(raw || "").trim();
  if (!val) return "";
  const match = val.match(/(?:https?:\/\/)?t\.me\/([^/?#]+)/i);
  if (match?.[1]) return `@${match[1]}`;
  return val.startsWith("@") ? val : `@${val}`;
}

export function normalizeTelHref(raw: string | null | undefined): string | null {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}

export function hasPlatformSupportContact(
  c: Partial<PlatformContactSettings> | null | undefined,
): boolean {
  if (!c) return false;
  return Boolean(
    c.supportPhone?.trim() || c.supportTelegram?.trim() || c.paymentCardNumber?.trim(),
  );
}
