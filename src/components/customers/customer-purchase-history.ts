import { tr } from "@/lib/i18n";
import type { Customer, Product, Sale } from "@/lib/types";

export interface CustomerPurchaseItemRow {
  rowKey: string;
  saleId: string;
  date: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  productId: string;
  productName: string;
  vehicle: string;
  qty: number;
  price: number;
  lineTotal: number;
  paymentType: Sale["paymentType"];
  branch: string;
}

export interface CustomerPurchaseSummaryRow {
  customerId: string;
  customerName: string;
  customerPhone: string;
  ordersCount: number;
  uniqueProductsCount: number;
  totalUnits: number;
  totalSpent: number;
  debt: number;
  topProductsSummary: string;
  lastPurchaseDate: string;
}

export function buildCustomerPurchaseItems(
  sales: Sale[],
  customers: Customer[],
  products: Product[],
): CustomerPurchaseItemRow[] {
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  const sortedSales = [...sales].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  const rows: CustomerPurchaseItemRow[] = [];
  for (const sale of sortedSales) {
    const cust = sale.customerId ? customerMap.get(sale.customerId) : undefined;
    const customerId = cust ? cust.id : "general";
    const customerName = cust ? cust.name : tr("Umumiy mijoz", "Общий клиент");
    const customerPhone = cust?.phone || "";

    (sale.items || []).forEach((item, idx) => {
      const prod = productMap.get(item.productId);
      const qty = Number(item.qty) || 0;
      const price = Number(item.price) || 0;
      rows.push({
        rowKey: `${sale.id}_${item.productId}_${idx}`,
        saleId: sale.id,
        date: sale.date,
        customerId,
        customerName,
        customerPhone,
        productId: item.productId,
        productName: prod?.name || item.productName || tr("Mahsulot", "Товар"),
        vehicle: prod?.vehicle || sale.vehicle || "Universal",
        qty,
        price,
        lineTotal: qty * price,
        paymentType: sale.paymentType,
        branch: sale.branch || "Asosiy ombor",
      });
    });
  }
  return rows;
}

export function summarizeCustomerPurchases(
  items: CustomerPurchaseItemRow[],
  customers: Customer[],
): CustomerPurchaseSummaryRow[] {
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const acc = new Map<
    string,
    {
      customerName: string;
      customerPhone: string;
      saleIds: Set<string>;
      productQty: Map<string, number>;
      totalUnits: number;
      totalSpent: number;
      lastPurchaseDate: string;
    }
  >();

  for (const row of items) {
    let entry = acc.get(row.customerId);
    if (!entry) {
      entry = {
        customerName: row.customerName,
        customerPhone: row.customerPhone,
        saleIds: new Set(),
        productQty: new Map(),
        totalUnits: 0,
        totalSpent: 0,
        lastPurchaseDate: row.date,
      };
      acc.set(row.customerId, entry);
    }
    entry.saleIds.add(row.saleId);
    entry.totalUnits += row.qty;
    entry.totalSpent += row.lineTotal;
    entry.productQty.set(row.productName, (entry.productQty.get(row.productName) || 0) + row.qty);
    if (new Date(row.date).getTime() > new Date(entry.lastPurchaseDate).getTime()) {
      entry.lastPurchaseDate = row.date;
    }
  }

  const summaries: CustomerPurchaseSummaryRow[] = [];
  for (const [customerId, entry] of acc.entries()) {
    const sortedProducts = [...entry.productQty.entries()].sort((a, b) => b[1] - a[1]);
    const head = sortedProducts
      .slice(0, 3)
      .map(([name, qty]) => `${name} (${qty})`)
      .join(", ");
    const topProductsSummary =
      sortedProducts.length > 3
        ? `${head} + ${tr("yana", "ещё")} ${sortedProducts.length - 3} ${tr("xil", "поз.")}`
        : head;

    summaries.push({
      customerId,
      customerName: entry.customerName,
      customerPhone: entry.customerPhone,
      ordersCount: entry.saleIds.size,
      uniqueProductsCount: sortedProducts.length,
      totalUnits: entry.totalUnits,
      totalSpent: entry.totalSpent,
      debt: customerId !== "general" ? customerMap.get(customerId)?.debt || 0 : 0,
      topProductsSummary,
      lastPurchaseDate: entry.lastPurchaseDate,
    });
  }

  return summaries.sort((a, b) => b.totalSpent - a.totalSpent);
}
