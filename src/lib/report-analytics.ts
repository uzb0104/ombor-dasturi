import type { Employee, Expense, Product, Sale, SaleReturn } from "./types";
import { getEffectiveBuyPrice, getProductUnit } from "./constants";
import { getProductBranchQty } from "./branch-stock";
import { tr } from "./i18n";

export type ReportPeriod = "today" | "week" | "month" | "year" | "custom" | "all";

export type ReportChartPoint = {
  key: string;
  date: string;
  sotuv: number;
  foyda: number;
  chegirma: number;
};

export type PaymentBreakdownItem = {
  type: Sale["paymentType"];
  count: number;
  total: number;
  sharePct: number;
};

export type BranchBreakdownItem = {
  branch: string;
  count: number;
  total: number;
  profit: number;
  sharePct: number;
};

export type SellerBreakdownItem = {
  sellerKey: string;
  name: string;
  count: number;
  total: number;
  avgCheck: number;
  profit: number;
  sharePct: number;
  commissionPct: number;
  bonusAmount: number;
};

export type ProductReportItem = {
  productId: string;
  name: string;
  vehicle: string;
  unit: string;
  totalQty: number;
  totalRevenue: number;
  totalProfit: number;
  totalBuyValue: number;
  marginPct: number;
};

export type StaleProductItem = {
  productId: string;
  name: string;
  category: string;
  unit: string;
  stockQty: number;
  buyPrice: number;
  frozenCapital: number;
  lastSaleDate: string | null;
  daysSinceLastSale: number | null;
};

export type FinancialSummary = {
  totalSales: number;
  totalProfit: number;
  marginPct: number;
  totalDiscount: number;
  totalExpense: number;
  totalReturnsRefund: number;
  totalReturnsProfitLoss: number;
  netOperatingProfit: number;
  txCount: number;
  avgCheck: number;
  itemsSold: number;
};

export function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getPeriodBounds(
  period: ReportPeriod,
  customFrom?: string,
  customTo?: string,
  now: Date = new Date(),
): { start: Date | null; end: Date | null } {
  if (period === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return { start, end: null };
  }
  if (period === "week") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return { start, end: null };
  }
  if (period === "month") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return { start, end: null };
  }
  if (period === "year") {
    return { start: new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0), end: null };
  }
  if (period === "custom") {
    const start = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
    const end = customTo ? new Date(`${customTo}T23:59:59.999`) : null;
    return {
      start: start && !Number.isNaN(start.getTime()) ? start : null,
      end: end && !Number.isNaN(end.getTime()) ? end : null,
    };
  }
  return { start: null, end: null };
}

export function filterRecordsByPeriodAndBranch<T extends { date: string; branch?: string }>(
  rows: T[],
  opts: {
    period: ReportPeriod;
    customFrom?: string;
    customTo?: string;
    branch?: string;
    defaultBranch?: string;
    now?: Date;
  },
): T[] {
  const { start, end } = getPeriodBounds(opts.period, opts.customFrom, opts.customTo, opts.now);
  const targetBranch = opts.branch && opts.branch !== "all" ? opts.branch : null;
  const fallbackBranch = opts.defaultBranch || "Asosiy ombor";

  return rows.filter((row) => {
    if (targetBranch) {
      const rowBranch = (row.branch || fallbackBranch).trim();
      if (rowBranch !== targetBranch) return false;
    }
    const d = new Date(row.date);
    if (Number.isNaN(d.getTime())) return false;
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });
}

export function computeFinancialSummary(
  sales: Sale[],
  expenses: Expense[],
  returns: SaleReturn[],
): FinancialSummary {
  const totalSales = sales.reduce((s, x) => s + (x.total || 0), 0);
  const totalProfit = sales.reduce((s, x) => s + (x.profit || 0), 0);
  const totalDiscount = sales.reduce((s, x) => s + (x.discount || 0), 0);
  const totalExpense = expenses.reduce((s, x) => s + (x.amount || 0), 0);
  const totalReturnsRefund = returns.reduce((s, x) => s + (x.totalRefund || 0), 0);
  const totalReturnsProfitLoss = returns.reduce((s, x) => s + (x.profitReduction || 0), 0);
  const itemsSold = sales.reduce(
    (s, x) => s + x.items.reduce((sum, item) => sum + (item.qty || 0), 0),
    0,
  );
  const txCount = sales.length;
  const avgCheck = txCount > 0 ? totalSales / txCount : 0;
  const marginPct = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;
  const netOperatingProfit = totalProfit - totalExpense - totalReturnsProfitLoss;

  return {
    totalSales,
    totalProfit,
    marginPct,
    totalDiscount,
    totalExpense,
    totalReturnsRefund,
    totalReturnsProfitLoss,
    netOperatingProfit,
    txCount,
    avgCheck,
    itemsSold,
  };
}

export function buildDailyTrendPoints(sales: Sale[]): ReportChartPoint[] {
  const map = new Map<string, ReportChartPoint>();
  for (const sale of sales) {
    const d = new Date(sale.date);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDateKey(d);
    const label = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    const entry = map.get(key) || {
      key,
      date: label,
      sotuv: 0,
      foyda: 0,
      chegirma: 0,
    };
    entry.sotuv += sale.total || 0;
    entry.foyda += sale.profit || 0;
    entry.chegirma += sale.discount || 0;
    map.set(key, entry);
  }
  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
}

export function buildPaymentBreakdown(sales: Sale[]): PaymentBreakdownItem[] {
  const grandTotal = sales.reduce((s, x) => s + (x.total || 0), 0);
  const map = new Map<Sale["paymentType"], { count: number; total: number }>();
  for (const sale of sales) {
    const cur = map.get(sale.paymentType) || { count: 0, total: 0 };
    cur.count += 1;
    cur.total += sale.total || 0;
    map.set(sale.paymentType, cur);
  }
  return Array.from(map.entries())
    .map(([type, data]) => ({
      type,
      count: data.count,
      total: data.total,
      sharePct: grandTotal > 0 ? (data.total / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function buildBranchBreakdown(
  sales: Sale[],
  defaultBranch: string = "Asosiy ombor",
): BranchBreakdownItem[] {
  const grandTotal = sales.reduce((s, x) => s + (x.total || 0), 0);
  const map = new Map<string, { count: number; total: number; profit: number }>();
  for (const sale of sales) {
    const branchName = (sale.branch || defaultBranch).trim();
    const cur = map.get(branchName) || { count: 0, total: 0, profit: 0 };
    cur.count += 1;
    cur.total += sale.total || 0;
    cur.profit += sale.profit || 0;
    map.set(branchName, cur);
  }
  return Array.from(map.entries())
    .map(([branch, data]) => ({
      branch,
      count: data.count,
      total: data.total,
      profit: data.profit,
      sharePct: grandTotal > 0 ? (data.total / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function buildSellerBreakdown(
  sales: Sale[],
  employees: Employee[],
  sellerCommissions: Record<string, number> = {},
): SellerBreakdownItem[] {
  const grandTotal = sales.reduce((s, x) => s + (x.total || 0), 0);
  const empMap = new Map(employees.map((e) => [e.id, e.name]));
  const map = new Map<
    string,
    { sellerKey: string; name: string; count: number; total: number; profit: number }
  >();

  for (const sale of sales) {
    const sellerKey = sale.sellerId || "unknown";
    const name = (sale.sellerId && empMap.get(sale.sellerId)) || tr("Kassir", "Кассир");
    const cur = map.get(sellerKey) || { sellerKey, name, count: 0, total: 0, profit: 0 };
    cur.count += 1;
    cur.total += sale.total || 0;
    cur.profit += sale.profit || 0;
    map.set(sellerKey, cur);
  }

  return Array.from(map.values())
    .map((entry) => {
      const commissionPct = Math.max(0, Number(sellerCommissions[entry.sellerKey] || 0));
      return {
        ...entry,
        avgCheck: entry.count > 0 ? entry.total / entry.count : 0,
        sharePct: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
        commissionPct,
        bonusAmount: Math.round((entry.total * commissionPct) / 100),
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function buildProductBreakdown(sales: Sale[], products: Product[]): ProductReportItem[] {
  const prodMap = new Map(products.map((p) => [p.id, p]));
  const map = new Map<string, ProductReportItem>();

  for (const sale of sales) {
    for (const item of sale.items) {
      const product = prodMap.get(item.productId);
      const key = item.productId;
      const cur = map.get(key) || {
        productId: key,
        name: product?.name || item.productName || tr("Noma'lum", "Неизвестно"),
        vehicle: String(product?.vehicle || ""),
        unit: getProductUnit(product),
        totalQty: 0,
        totalRevenue: 0,
        totalProfit: 0,
        totalBuyValue: 0,
        marginPct: 0,
      };
      cur.totalQty += item.qty;
      cur.totalRevenue += item.price * item.qty;
      cur.totalProfit += (item.price - (item.buyPrice || 0)) * item.qty;
      cur.totalBuyValue += (item.buyPrice || 0) * item.qty;
      cur.marginPct = cur.totalRevenue > 0 ? (cur.totalProfit / cur.totalRevenue) * 100 : 0;
      map.set(key, cur);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.totalRevenue - a.totalRevenue);
}

export function buildStaleProductsReport(
  products: Product[],
  sales: Sale[],
  opts: {
    staleDays?: number;
    branch?: string;
    branches?: readonly string[];
    usdRate?: number;
    now?: Date;
  } = {},
): StaleProductItem[] {
  const staleDays = opts.staleDays ?? 30;
  const nowMs = (opts.now || new Date()).getTime();
  const branch = opts.branch && opts.branch !== "all" ? opts.branch : null;
  const branches = opts.branches || [];
  const defaultBranch = branches[0] || "Asosiy ombor";
  const rate = opts.usdRate && opts.usdRate > 0 ? opts.usdRate : 12835;

  const lastSaleMap = new Map<string, number>();
  for (const sale of sales) {
    if (branch && (sale.branch || defaultBranch).trim() !== branch) continue;
    const ts = new Date(sale.date).getTime();
    if (Number.isNaN(ts)) continue;
    for (const item of sale.items || []) {
      const prev = lastSaleMap.get(item.productId) || 0;
      if (ts > prev) lastSaleMap.set(item.productId, ts);
    }
  }

  const out: StaleProductItem[] = [];
  for (const p of products) {
    const stockQty = branch ? getProductBranchQty(p, branch, branches) : Number(p.quantity) || 0;
    if (stockQty <= 0) continue;
    const lastTs = lastSaleMap.get(p.id) || null;
    const daysSinceLastSale =
      lastTs !== null ? Math.max(0, Math.floor((nowMs - lastTs) / 86400000)) : null;
    if (daysSinceLastSale !== null && daysSinceLastSale < staleDays) continue;

    const buyPrice = getEffectiveBuyPrice(p, rate);
    out.push({
      productId: p.id,
      name: p.name,
      category: String(p.category || ""),
      unit: getProductUnit(p),
      stockQty,
      buyPrice,
      frozenCapital: Math.round(stockQty * buyPrice),
      lastSaleDate: lastTs !== null ? new Date(lastTs).toISOString() : null,
      daysSinceLastSale,
    });
  }

  return out.sort((a, b) => b.frozenCapital - a.frozenCapital);
}
