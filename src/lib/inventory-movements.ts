import { getProductBranchQty, normalizeBranchStock } from "./branch-stock";
import { getEffectiveBuyPrice, getEffectiveSellPrice } from "./constants";
import type { IncomingStock, Product, Sale, SaleReturn, StockTransfer } from "./types";

export type MovementDirection = "in" | "out" | "transfer";
export type MovementSource = "incoming" | "sale" | "return" | "transfer";

export function matchesVehicleBrand(product: Product, brand: string): boolean {
  return (
    product.vehicle === brand ||
    Boolean(product.vehicles && product.vehicles.includes(brand)) ||
    Boolean(product.vehicle && product.vehicle.includes(brand))
  );
}

export interface StockMovementEntry {
  id: string;
  date: string;
  productId: string;
  productName: string;
  vehicle: string;
  direction: MovementDirection;
  source: MovementSource;
  qty: number;
  unitPrice: number;
  totalPrice: number;
  branch: string;
  label: string;
}

export interface ProductOstatkaRow {
  product: Product;
  qty: number;
  branchMap: Record<string, number>;
  inQty: number;
  outQty: number;
  sellPrice: number;
  buyPrice: number;
  sellValue: number;
  buyValue: number;
}

interface BuildMovementInput {
  products: Product[];
  incoming: IncomingStock[];
  sales: Sale[];
  returns: SaleReturn[];
  transfers: StockTransfer[];
  activeBranch: string;
  branches: readonly string[];
  usdRate?: number;
}

function matchesBranch(
  recordBranch: string | undefined,
  activeBranch: string,
  primaryBranch: string,
): boolean {
  if (!activeBranch || activeBranch === "all") return true;
  return (recordBranch || primaryBranch) === activeBranch;
}

export function buildStockMovementEntries({
  products,
  incoming,
  sales,
  returns,
  transfers,
  activeBranch,
  branches,
}: BuildMovementInput): StockMovementEntry[] {
  const primaryBranch = branches[0] || "Asosiy ombor";
  const productMap = new Map(products.map((p) => [p.id, p]));
  const entries: StockMovementEntry[] = [];

  for (const inc of incoming) {
    if (inc.status === "pending") continue;
    const br = inc.branch || primaryBranch;
    if (!matchesBranch(br, activeBranch, primaryBranch)) continue;
    const p = productMap.get(inc.productId);
    const qty = Number(inc.qty) || 0;
    if (qty <= 0) continue;
    const unitPrice = Number(inc.buyPrice) || 0;
    entries.push({
      id: `mov_inc_${inc.id}`,
      date: inc.date,
      productId: inc.productId,
      productName: p?.name || "Noma'lum tovar",
      vehicle: p?.vehicle || "",
      direction: "in",
      source: "incoming",
      qty,
      unitPrice,
      totalPrice: qty * unitPrice,
      branch: br,
      label: inc.region ? `Kirim (${inc.region})` : "Yangi kirim",
    });
  }

  for (const sale of sales) {
    const br = sale.branch || primaryBranch;
    if (!matchesBranch(br, activeBranch, primaryBranch)) continue;
    for (let idx = 0; idx < (sale.items || []).length; idx++) {
      const it = sale.items[idx];
      const qty = Number(it.qty) || 0;
      if (qty <= 0) continue;
      const p = productMap.get(it.productId);
      const unitPrice = Number(it.price) || 0;
      entries.push({
        id: `mov_sale_${sale.id}_${idx}`,
        date: sale.date,
        productId: it.productId,
        productName: it.productName || p?.name || "Tovar",
        vehicle: p?.vehicle || sale.vehicle || "",
        direction: "out",
        source: "sale",
        qty,
        unitPrice,
        totalPrice: qty * unitPrice,
        branch: br,
        label: `Kassa (${sale.paymentType})`,
      });
    }
  }

  for (const ret of returns) {
    const br = ret.branch || primaryBranch;
    if (!matchesBranch(br, activeBranch, primaryBranch)) continue;
    for (let idx = 0; idx < (ret.items || []).length; idx++) {
      const it = ret.items[idx];
      const qty = Number(it.qty) || 0;
      if (qty <= 0) continue;
      const p = productMap.get(it.productId);
      const unitPrice = Number(it.unitPrice) || 0;
      entries.push({
        id: `mov_ret_${ret.id}_${idx}`,
        date: ret.date,
        productId: it.productId,
        productName: it.productName || p?.name || "Tovar",
        vehicle: p?.vehicle || "",
        direction: "in",
        source: "return",
        qty,
        unitPrice,
        totalPrice: qty * unitPrice,
        branch: br,
        label: ret.reason ? `Vozvrat: ${ret.reason}` : "Vozvrat (qaytarish)",
      });
    }
  }

  for (const tr of transfers) {
    if (tr.status !== "Tasdiqlangan") continue;
    for (let idx = 0; idx < (tr.items || []).length; idx++) {
      const it = tr.items[idx];
      const qty = Number(it.qty) || 0;
      if (qty <= 0) continue;
      const p = productMap.get(it.productId);

      if (!activeBranch || activeBranch === "all") {
        entries.push({
          id: `mov_trf_${tr.id}_${idx}`,
          date: tr.createdAt || tr.date,
          productId: it.productId,
          productName: it.productName || p?.name || "Tovar",
          vehicle: p?.vehicle || "",
          direction: "transfer",
          source: "transfer",
          qty,
          unitPrice: 0,
          totalPrice: 0,
          branch: `${tr.fromBranch} → ${tr.toBranch}`,
          label: `Filial ko'chirish`,
        });
      } else if (tr.toBranch === activeBranch) {
        entries.push({
          id: `mov_trf_in_${tr.id}_${idx}`,
          date: tr.createdAt || tr.date,
          productId: it.productId,
          productName: it.productName || p?.name || "Tovar",
          vehicle: p?.vehicle || "",
          direction: "in",
          source: "transfer",
          qty,
          unitPrice: 0,
          totalPrice: 0,
          branch: activeBranch,
          label: `Kelgan (${tr.fromBranch} dan)`,
        });
      } else if (tr.fromBranch === activeBranch) {
        entries.push({
          id: `mov_trf_out_${tr.id}_${idx}`,
          date: tr.createdAt || tr.date,
          productId: it.productId,
          productName: it.productName || p?.name || "Tovar",
          vehicle: p?.vehicle || "",
          direction: "out",
          source: "transfer",
          qty,
          unitPrice: 0,
          totalPrice: 0,
          branch: activeBranch,
          label: `Yuborilgan (${tr.toBranch} ga)`,
        });
      }
    }
  }

  return entries.sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

export function summarizeProductOstatka(input: BuildMovementInput): ProductOstatkaRow[] {
  const { products, activeBranch, branches, usdRate = 12835 } = input;
  const movements = buildStockMovementEntries(input);

  const totalsByProduct = new Map<string, { inQty: number; outQty: number }>();
  for (const m of movements) {
    const cur = totalsByProduct.get(m.productId) || { inQty: 0, outQty: 0 };
    if (m.direction === "in") cur.inQty += m.qty;
    else if (m.direction === "out") cur.outQty += m.qty;
    totalsByProduct.set(m.productId, cur);
  }

  return products.map((product) => {
    const qty = getProductBranchQty(product, activeBranch, branches);
    const branchMap = normalizeBranchStock(product, branches);
    const mv = totalsByProduct.get(product.id) || { inQty: 0, outQty: 0 };
    const sellPrice = getEffectiveSellPrice(product, usdRate);
    const buyPrice = getEffectiveBuyPrice(product, usdRate);
    return {
      product,
      qty,
      branchMap,
      inQty: mv.inQty,
      outQty: mv.outQty,
      sellPrice,
      buyPrice,
      sellValue: qty * sellPrice,
      buyValue: qty * buyPrice,
    };
  });
}
