import { isRuLang, tr } from "./i18n";

// Uzbek labels and constants
export const DEFAULT_VEHICLE_BRANDS = [] as const;
export const VEHICLE_BRANDS = DEFAULT_VEHICLE_BRANDS; // backward compat
export type VehicleBrand = string;

export const ACCESSORY_CATEGORIES = [
  "Aksessuarlar",
  "Chehollar",
  "Poliklar",
  "Aromatizator",
  "Chiroqlar (LED)",
  "Videoregistrator",
  "Yuvish vositalari",
] as const;

export const CONSTRUCTION_CATEGORIES = [
  "Santexnika",
  "Elektr jihozlari",
  "Bo'yoq va Laklar",
  "Quruq aralashmalar",
  "Mix va Samorezlar",
  "Instrumentlar",
  "Kabel va Simlar",
  "Kafel va Laminat",
  "Eshik va Deraza",
  "Boshqa",
] as const;

export const GENERAL_CATEGORIES = [
  "Asosiy tovarlar",
  "Aksessuarlar",
  "Elektronika",
  "Asbob-uskunalar",
  "Boshqa",
] as const;

export type StoreBusinessType = "auto" | "construction" | "general";

export const BUSINESS_TYPE_LABELS: Record<StoreBusinessType, string> = {
  auto: "Avto-zapchast / Aksesuar",
  construction: "Qurilish mollari",
  general: "Umumiy savdo",
};

const BUSINESS_TYPE_LABELS_RU: Record<StoreBusinessType, string> = {
  auto: "Автозапчасти и аксессуары",
  construction: "Стройматериалы",
  general: "Общая торговля",
};

export function getBusinessTypeLabel(
  businessType?: string | null,
  isRu: boolean = isRuLang(),
): string {
  const key = (
    businessType === "construction" || businessType === "general" ? businessType : "auto"
  ) as StoreBusinessType;
  return isRu ? BUSINESS_TYPE_LABELS_RU[key] : BUSINESS_TYPE_LABELS[key];
}

export const PRODUCT_UNITS = [
  "dona",
  "metr",
  "kg",
  "m²",
  "qop",
  "litr",
  "pachka",
  "rulon",
  "komplekt",
] as const;

export const PRODUCT_UNITS_BY_BUSINESS: Record<StoreBusinessType, readonly string[]> = {
  auto: ["dona", "dona/pachka", "komplekt", "litr"],
  construction: PRODUCT_UNITS,
  general: ["dona", "dona/pachka", "komplekt", "kg", "litr", "metr", "pachka"],
};

/** Returns measurement units relevant to the store's active business type. */
export function getProductUnitsForBusiness(
  businessType?: StoreBusinessType | null,
): readonly string[] {
  if (businessType === "construction" || businessType === "general") {
    return PRODUCT_UNITS_BY_BUSINESS[businessType];
  }
  return PRODUCT_UNITS_BY_BUSINESS.auto;
}

export function getProductUnit(
  product?: { attributes?: { unit?: string | null } | null } | null,
): string {
  const u = product?.attributes?.unit;
  return typeof u === "string" && u.trim() ? u.trim() : "dona";
}

const UNIT_RU_MAP: Record<string, string> = {
  dona: "шт.",
  "dona/pachka": "шт./пачка",
  metr: "м",
  kg: "кг",
  "m²": "м²",
  qop: "мешок",
  litr: "л",
  pachka: "пачка",
  rulon: "рулон",
  komplekt: "компл.",
};

/** Returns localized display label for a stored measurement unit value. */
export function formatUnit(unit?: string | null, isRu: boolean = isRuLang()): string {
  const raw = typeof unit === "string" && unit.trim() ? unit.trim() : "dona";
  if (!isRu) return raw;
  return UNIT_RU_MAP[raw] || raw;
}

export const DEFAULT_CATEGORIES = [
  "Akkumulyator",
  "Dvigatel",
  "Shinalar (Balon)",
  ...ACCESSORY_CATEGORIES,
] as const;
export const CATEGORIES = DEFAULT_CATEGORIES;
export type Category = string;

export const DEFAULT_BRANCHES = ["Asosiy ombor", "Filial 1", "Filial 2"] as const;
export const WAREHOUSES = DEFAULT_BRANCHES; // backward compat
export type Warehouse = string;

export const ROLES = ["Admin", "Sotuvchi", "Omborchi"] as const;
export type Role = (typeof ROLES)[number];

export type SaasPlanName = "Free" | "Mini" | "Start" | "Pro" | "Business";

export const SAAS_PLANS: Record<
  SaasPlanName,
  {
    label: string;
    maxUsers: number;
    maxBranches: number;
    monthlyPrice: number;
    description: string;
    modules: string[];
  }
> = {
  Free: {
    label: "Bepul (7 kun)",
    maxUsers: 1,
    maxBranches: 1,
    monthlyPrice: 0,
    description: "7 kun bepul sinov · Faqat Omborxona va Tovarlar",
    modules: ["/inventory", "/products", "/categories"],
  },
  Mini: {
    label: "Mini (Oddiy)",
    maxUsers: 1,
    maxBranches: 1,
    monthlyPrice: 75000,
    description: "Kichik va aksesuar do'konlar · Oddiy tushunarli rejim",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/sales",
      "/debts",
      "/suppliers",
    ],
  },
  Start: {
    label: "Start",
    maxUsers: 2,
    maxBranches: 1,
    monthlyPrice: 200000,
    description: "2 tagacha xodim · Ombor, Kirim va Sotuv",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/incoming-categories",
      "/sales",
    ],
  },
  Pro: {
    label: "Pro",
    maxUsers: 5,
    maxBranches: 3,
    monthlyPrice: 350000,
    description: "5 tagacha xodim · + Qarzdorlik va Hisobotlar",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/incoming-categories",
      "/sales",
      "/returns",
      "/transfers",
      "/inventory-check",
      "/shifts",
      "/debts",
      "/suppliers",
      "/reports",
    ],
  },
  Business: {
    label: "Business",
    maxUsers: 10,
    maxBranches: 15,
    monthlyPrice: 600000,
    description: "10 tagacha xodim · Barcha modullar + Audit jurnali",
    modules: [
      "/dashboard",
      "/inventory",
      "/products",
      "/categories",
      "/incoming",
      "/incoming-categories",
      "/sales",
      "/returns",
      "/transfers",
      "/inventory-check",
      "/shifts",
      "/debts",
      "/suppliers",
      "/reports",
      "/telegram",
      "/audit",
    ],
  },
};

export const DEFAULT_INCOMING_CATEGORIES: readonly string[] = [] as const;

const SAAS_PLANS_RU: Record<string, { label: string; description: string }> = {
  Free: {
    label: "Бесплатный (7 дней)",
    description: "7 дней бесплатно · Только Склад и Товары",
  },
  Mini: {
    label: "Mini (Простой)",
    description: "Небольшие магазины и аксессуары · Простой режим",
  },
  Start: {
    label: "Start",
    description: "До 2 сотрудников · Склад, Приход и Продажи",
  },
  Pro: {
    label: "Pro",
    description: "До 5 сотрудников · + Долги и Отчёты",
  },
  Business: {
    label: "Business",
    description: "До 10 сотрудников · Все модули + Журнал аудита",
  },
};

export function getSaasPlanLabel(
  planId: string,
  fallbackLabel?: string,
  isRu: boolean = isRuLang(),
): string {
  if (isRu && SAAS_PLANS_RU[planId]) return SAAS_PLANS_RU[planId].label;
  return fallbackLabel || SAAS_PLANS[planId as SaasPlanName]?.label || planId;
}

export function getSaasPlanDescription(
  planId: string,
  fallbackDesc?: string,
  isRu: boolean = isRuLang(),
): string {
  if (isRu && SAAS_PLANS_RU[planId]) return SAAS_PLANS_RU[planId].description;
  return fallbackDesc || SAAS_PLANS[planId as SaasPlanName]?.description || "";
}

export const NAV = [
  { to: "/stores", labelKey: "nav.stores", icon: "Store" },
  { to: "/dashboard", labelKey: "nav.dashboard", icon: "LayoutDashboard" },
  {
    to: "/inventory",
    labelKey: "nav.inventory",
    icon: "Warehouse",
    children: [
      { to: "/products", labelKey: "nav.products", icon: "Package" },
      { to: "/categories", labelKey: "nav.categories", icon: "Tags" },
      { to: "/transfers", labelKey: "nav.transfers", icon: "ArrowLeftRight" },
      { to: "/inventory-check", labelKey: "nav.inventoryCheck", icon: "ClipboardCheck" },
      // { to: "/used-batteries", labelKey: "nav.usedBatteries", icon: "BatteryCharging" },
    ],
  },
  {
    to: "/incoming",
    labelKey: "nav.incoming",
    icon: "PackagePlus",
    children: [{ to: "/incoming-categories", labelKey: "nav.incomingCategories", icon: "MapPin" }],
  },
  {
    to: "/sales",
    labelKey: "nav.sales",
    icon: "ShoppingCart",
    children: [
      { to: "/shifts", labelKey: "nav.shifts", icon: "Calculator" },
      { to: "/returns", labelKey: "nav.returns", icon: "RotateCcw" },
      { to: "/debts", labelKey: "nav.debts", icon: "Wallet" },
      { to: "/suppliers", labelKey: "nav.supplierDebts", icon: "Truck" },
    ],
  },
  // Kelajakda ochish uchun komentga olindi:
  // { to: "/customers", labelKey: "nav.customers", icon: "Users" },
  // { to: "/employees", labelKey: "nav.employees", icon: "UserCog" },
  // { to: "/expenses", labelKey: "nav.expenses", icon: "Receipt" },
  { to: "/reports", labelKey: "nav.reports", icon: "BarChart3" },
  { to: "/telegram", labelKey: "nav.telegram", icon: "Send" },
  { to: "/settings", labelKey: "nav.settings", icon: "Settings" },
] as const;

type NavItem = {
  to: string;
  labelKey: string;
  icon: string;
  children?: readonly { to: string; labelKey: string; icon: string }[];
};

const flatNavItems: { to: string; labelKey: string }[] = [];
(NAV as readonly NavItem[]).forEach((item) => {
  flatNavItems.push({ to: item.to, labelKey: item.labelKey });
  if (item.children) {
    item.children.forEach((child) => {
      flatNavItems.push({ to: child.to, labelKey: child.labelKey });
    });
  }
});

export const PLAN_MODULES = flatNavItems
  .filter((n) => n.to !== "/settings" && n.to !== "/stores" && n.to !== "/barcode")
  .map((n) => ({
    path: n.to,
    labelKey: n.labelKey,
  }));
export const ALL_PLAN_MODULES = PLAN_MODULES.map((m) => m.path);

export const SALES_SUB_PERMISSIONS = ["/sales:pos", "/sales:orders", "/sales:history"] as const;

const SALES_MODULE_ENTRIES: { path: string; planPath?: string; labelKey: string }[] = [
  { path: "/sales:pos", planPath: "/sales", labelKey: "nav.salesPos" },
  { path: "/sales:orders", planPath: "/sales", labelKey: "nav.salesOrders" },
  { path: "/sales:history", planPath: "/sales", labelKey: "nav.salesHistory" },
];

export const PERMISSION_MODULES: { path: string; planPath?: string; labelKey: string }[] =
  PLAN_MODULES.flatMap((n) =>
    n.path === "/sales" ? SALES_MODULE_ENTRIES : [{ path: n.path, labelKey: n.labelKey }],
  );
export const ALL_PERMISSIONS = PERMISSION_MODULES.map((m) => m.path);

export function resolveDefaultUserRoute(
  user:
    | { role?: string; permissions?: string[]; storeAllowedModules?: string[] | null }
    | null
    | undefined,
  activeStoreId?: string | null,
): string {
  if (!user) return "/login";
  if (user.role === "SuperAdmin" && !activeStoreId) return "/stores";
  if (
    (user.role === "Admin" || user.permissions?.includes("/dashboard")) &&
    hasRoutePermission(user, "/dashboard", activeStoreId)
  ) {
    return "/dashboard";
  }
  const firstPerm = (user.permissions || []).find((p) => {
    const target = p.startsWith("/sales:") ? "/sales" : p;
    return hasRoutePermission(user, target, activeStoreId);
  });
  if (firstPerm) {
    return firstPerm.startsWith("/sales:") ? "/sales" : firstPerm;
  }
  return "/settings";
}

export function expandLegacySalesPermissions(perms: string[] | undefined | null): string[] {
  const list = Array.isArray(perms) ? perms : [];
  const hasScoped = list.some((p) => p.startsWith("/sales:"));
  if (list.includes("/sales") && !hasScoped) {
    return [...list.filter((p) => p !== "/sales"), ...SALES_SUB_PERMISSIONS];
  }
  return list;
}

export const SAAS_PERMISSION_MODULES = [
  { key: "saas:dashboard", label: "Dashboard (Statistika)" },
  { key: "saas:stores", label: "Do'konlar boshqaruvi" },
  { key: "saas:payments", label: "Obuna to'lovlari va Eslatmalar" },
  { key: "saas:announcements", label: "E'lonlar" },
  { key: "saas:audit", label: "SaaS Audit jurnali" },
  { key: "saas:tickets", label: "Murojaatlar va Demo arizalar" },
  { key: "saas:plans", label: "Tariflar va Telegram bot" },
  { key: "saas:settings", label: "Sozlamalar (Jamoa va Rekvizitlar)" },
] as const;

const SAAS_PERMISSION_LABELS_RU: Record<string, string> = {
  "saas:dashboard": "Dashboard (Статистика)",
  "saas:stores": "Управление магазинами",
  "saas:payments": "Оплаты подписок и Напоминания",
  "saas:announcements": "Объявления",
  "saas:audit": "Журнал аудита SaaS",
  "saas:tickets": "Обращения и Демо-заявки",
  "saas:plans": "Тарифы и Telegram-бот",
  "saas:settings": "Настройки (Команда и Реквизиты)",
};

export function getSaasPermLabel(key: string, isRu: boolean = isRuLang()): string {
  if (isRu && SAAS_PERMISSION_LABELS_RU[key]) return SAAS_PERMISSION_LABELS_RU[key];
  return SAAS_PERMISSION_MODULES.find((m) => m.key === key)?.label || key;
}

export const ALL_SAAS_PERMISSIONS = SAAS_PERMISSION_MODULES.map((m) => m.key);

export function hasSaasPermission(
  user: { role?: string; permissions?: string[] } | null | undefined,
  perm: string,
): boolean {
  if (!user || user.role !== "SuperAdmin") return false;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  const hasScopedSaas = perms.some((p) => p.startsWith("saas:"));
  if (!hasScopedSaas) return true;
  return perms.includes(perm);
}

function matchRouteList(list: string[], routePath: string): boolean {
  if (routePath.startsWith("/report-day")) {
    return list.includes("/reports");
  }
  if (routePath.startsWith("/barcode")) {
    return list.includes("/products");
  }
  if (routePath === "/suppliers" || routePath.startsWith("/suppliers/")) {
    return list.includes("/suppliers") || list.includes("/debts");
  }
  if (routePath === "/sales" || routePath.startsWith("/sales/")) {
    return list.includes("/sales") || list.some((p) => p.startsWith("/sales:"));
  }
  return list.some((p) => routePath === p || routePath.startsWith(`${p}/`));
}

export function hasSalesTabPermission(
  user:
    | { role?: string; permissions?: string[]; storeAllowedModules?: string[] | null }
    | null
    | undefined,
  tab: "pos" | "orders" | "history",
  activeStoreId?: string | null,
): boolean {
  if (!hasRoutePermission(user, "/sales", activeStoreId)) return false;
  if (!user) return false;
  if (user.role === "Admin" || (user.role === "SuperAdmin" && Boolean(activeStoreId))) {
    return true;
  }
  const perms = user.permissions || [];
  if (perms.some((p) => p.startsWith("/sales:"))) {
    return perms.includes(`/sales:${tab}`);
  }
  return perms.includes("/sales");
}

export function hasRoutePermission(
  user:
    | { role?: string; permissions?: string[]; storeAllowedModules?: string[] | null }
    | null
    | undefined,
  routePath: string,
  activeStoreId?: string | null,
): boolean {
  if (!user) return false;
  if (routePath === "/stores" || routePath.startsWith("/stores/")) {
    return user.role === "SuperAdmin";
  }
  if (routePath === "/" || routePath === "/settings" || routePath.startsWith("/settings/")) {
    return true;
  }
  if (user.role === "SuperAdmin") {
    return Boolean(activeStoreId);
  }
  if (Array.isArray(user.storeAllowedModules)) {
    if (!matchRouteList(user.storeAllowedModules, routePath)) {
      return false;
    }
  }
  if (user.role === "Admin") return true;
  const perms = user.permissions || [];
  return matchRouteList(perms, routePath);
}

export const formatSom = (n: number) =>
  new Intl.NumberFormat("uz-UZ").format(Math.round(n)) + tr(" so'm", " сум");

export const formatUsd = (n: number) =>
  "$" +
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);

export const formatNumber = (n: number) => new Intl.NumberFormat("uz-UZ").format(n);

export const formatDate = (val: string | Date | number | undefined | null): string => {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

export function daysUntilExpiry(expiresAt: string | null | undefined): number | null {
  if (!expiresAt) return null;
  const d = new Date(expiresAt);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export const formatDateTime = (val: string | Date | number | undefined | null): string => {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
};

export const formatPriceBoth = (
  som: number,
  usd?: number,
  usdRate: number = 12835,
  currency?: "UZS" | "USD",
) => {
  const activeRate = usdRate > 0 ? usdRate : 12835;

  if (currency === "USD" || (usd !== undefined && usd > 0 && (!som || som === 0))) {
    const mainUsd = usd || 0;
    const calcSom = Math.round(mainUsd * activeRate);
    if (mainUsd <= 0) return formatSom(0);
    return `${formatUsd(mainUsd)} (${formatSom(calcSom)})`;
  }

  const mainSom = som || 0;
  const calcUsd =
    usd !== undefined && usd > 0
      ? usd
      : mainSom > 0
        ? Number((mainSom / activeRate).toFixed(2))
        : 0;
  if (calcUsd <= 0) return formatSom(mainSom);
  return `${formatSom(mainSom)} (${formatUsd(calcUsd)})`;
};

export function getEffectiveSellPrice(
  p: { sellPrice: number; sellPriceUsd?: number; currency?: string },
  usdRate: number = 12835,
): number {
  const activeRate = usdRate > 0 ? usdRate : 12835;
  if (p.currency === "USD" && p.sellPriceUsd !== undefined && p.sellPriceUsd > 0) {
    return Math.round(p.sellPriceUsd * activeRate);
  }
  return p.sellPrice || 0;
}

export function getEffectiveBuyPrice(
  p: { buyPrice: number; buyPriceUsd?: number; currency?: string },
  usdRate: number = 12835,
): number {
  const activeRate = usdRate > 0 ? usdRate : 12835;
  if (p.currency === "USD" && p.buyPriceUsd !== undefined && p.buyPriceUsd > 0) {
    return Math.round(p.buyPriceUsd * activeRate);
  }
  return p.buyPrice || 0;
}

export function getEffectiveWholesalePrice(
  p: {
    currency?: string;
    attributes?: { wholesalePrice?: number | null; wholesalePriceUsd?: number | null } | null;
  },
  usdRate: number = 12835,
): number {
  const activeRate = usdRate > 0 ? usdRate : 12835;
  const wsUsd = Number(p.attributes?.wholesalePriceUsd || 0);
  const wsUzs = Number(p.attributes?.wholesalePrice || 0);
  if (p.currency === "USD" && wsUsd > 0) {
    return Math.round(wsUsd * activeRate);
  }
  if (wsUzs > 0) return wsUzs;
  if (wsUsd > 0) return Math.round(wsUsd * activeRate);
  return 0;
}

export function canAccessCostAndExport(
  user: { role?: string; branch?: string | null } | null | undefined,
): boolean {
  if (!user) return false;
  return user.role === "SuperAdmin" || (user.role === "Admin" && !user.branch);
}

export const DEFAULT_RECEIPT_SUBTITLES: Record<StoreBusinessType, string> = {
  auto: "Avto ehtiyot qismlari & Akkumulyatorlar",
  construction: "Qurilish mollari & Xo'jalik tovarlari",
  general: "Sifatli mahsulotlar do'koni",
};

const DEFAULT_RECEIPT_SUBTITLES_RU: Record<StoreBusinessType, string> = {
  auto: "Автозапчасти и Аккумуляторы",
  construction: "Стройматериалы и Хозтовары",
  general: "Магазин качественных товаров",
};

export function getDefaultReceiptSubtitle(
  businessType?: StoreBusinessType | null,
  isRu: boolean = isRuLang(),
): string {
  const key = businessType === "construction" || businessType === "general" ? businessType : "auto";
  return isRu ? DEFAULT_RECEIPT_SUBTITLES_RU[key] : DEFAULT_RECEIPT_SUBTITLES[key];
}

export const DEFAULT_RECEIPT_TEMPLATE = {
  headerTitle: "",
  headerSubtitle: DEFAULT_RECEIPT_SUBTITLES.auto,
  address: "",
  phone: "",
  socialText: "",
  headerAlign: "center" as const,
  headerBold: true,
  headerItalic: false,
  headerSize: "lg" as const,
  fontFamily: "mono" as const,
  paperWidth: 80 as 80 | 58,
  bodyFontSize: 11,
  numberFontSize: 12,
  numbersBold: true,
  showBranch: true,
  showCustomer: true,
  showSeller: true,
  showChange: true,
  showBrandFooter: true,
  showQrCode: true,
  qrText: "",
  qrLabel: "",
  qrSize: "md" as const,
  footerTitle: "Xaridingiz uchun rahmat!",
  footerNote: "Kafolat — chek taqdim etilganda amal qiladi.",
  extraNote: "",
  footerAlign: "center" as const,
  footerBold: true,
  footerItalic: false,
};

export function getDefaultReceiptTemplate(
  businessType?: StoreBusinessType | null,
  isRu: boolean = isRuLang(),
) {
  return {
    ...DEFAULT_RECEIPT_TEMPLATE,
    headerSubtitle: getDefaultReceiptSubtitle(businessType, isRu),
    footerTitle: isRu ? "Спасибо за покупку!" : DEFAULT_RECEIPT_TEMPLATE.footerTitle,
    footerNote: isRu
      ? "Гарантия действует при предъявлении чека."
      : DEFAULT_RECEIPT_TEMPLATE.footerNote,
  };
}

export async function fetchCbuRate(): Promise<number | null> {
  try {
    const res = await fetch("https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/");
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data[0]?.Rate) {
      const rate = parseFloat(data[0].Rate);
      if (!isNaN(rate) && rate > 0) return rate;
    }
    return null;
  } catch {
    return null;
  }
}
