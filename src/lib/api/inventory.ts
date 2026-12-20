import type {
  CreateStockCheckPayload,
  CreateTransferPayload,
  IncomingStock,
  PriceHistoryEntry,
  Product,
  StockCheck,
  StockChecksResponse,
  StockTransfer,
  StockTransfersResponse,
  UsedBatteryEntry,
} from "../types";
import { createCrudApi, createStringCrudApi, request } from "./client";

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

export const usedBatteriesApi = createCrudApi<UsedBatteryEntry>("used-batteries");
export const categoriesApi = createStringCrudApi("categories");
export const incomingCategoriesApi = createStringCrudApi("incoming-categories");
export const vehicleBrandsApi = createStringCrudApi("vehicle-brands");
export const branchesApi = createStringCrudApi("branches");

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
  delete: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/api/incoming/${id}`, {
      method: "DELETE",
      ...(reason ? { body: JSON.stringify({ reason }) } : {}),
    }),
  applyBatch: (ids: string[]) =>
    request<{ success: boolean; count: number }>("/api/incoming/apply-batch", {
      method: "POST",
      body: JSON.stringify({ ids }),
    }),
};

export const transfersApi = {
  getAll: () => request<StockTransfersResponse>("/api/transfers"),
  create: (payload: CreateTransferPayload) =>
    request<{ transfer: StockTransfer; updatedProducts: Product[] }>("/api/transfers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  confirm: (id: string) =>
    request<{ transfer: StockTransfer; updatedProducts: Product[] }>(
      `/api/transfers/${encodeURIComponent(id)}/confirm`,
      { method: "POST" },
    ),
  cancel: (id: string) =>
    request<{ transfer: StockTransfer; updatedProducts: Product[] }>(
      `/api/transfers/${encodeURIComponent(id)}/cancel`,
      { method: "POST" },
    ),
  delete: (id: string, reason?: string) =>
    request<{ success: boolean; updatedProducts: Product[] }>(
      `/api/transfers/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        ...(reason ? { body: JSON.stringify({ reason }) } : {}),
      },
    ),
};

export const stockChecksApi = {
  getAll: () => request<StockChecksResponse>("/api/stock-checks"),
  create: (payload: CreateStockCheckPayload) =>
    request<StockCheck>("/api/stock-checks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  confirm: (id: string) =>
    request<StockCheck>(`/api/stock-checks/${encodeURIComponent(id)}/confirm`, {
      method: "POST",
    }),
  delete: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/api/stock-checks/${encodeURIComponent(id)}`, {
      method: "DELETE",
      ...(reason ? { body: JSON.stringify({ reason }) } : {}),
    }),
};
