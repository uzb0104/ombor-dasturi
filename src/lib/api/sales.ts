import type {
  CashShift,
  CashShiftsResponse,
  CreateReturnPayload,
  Customer,
  CustomerOrder,
  DebtPayment,
  Product,
  Sale,
  SaleReturn,
  SaleReturnsResponse,
  Supplier,
} from "../types";
import { createCrudApi, request } from "./client";

export const customersApi = createCrudApi<Customer>("customers");
export const suppliersApi = {
  ...createCrudApi<Supplier>("suppliers"),
  addDebt: (
    id: string,
    payload: { amount: number; product?: string; quantity?: number; note?: string },
  ) =>
    request<Supplier>(`/api/suppliers/${id}/add-debt`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export interface SalesPageResponse {
  items: Sale[];
  page: number;
  limit: number;
  total: number;
  pages: number;
  summary: {
    totalAmount: number;
    totalProfit: number;
  };
}

export const salesApi = {
  getAll: () => request<Sale[]>("/api/sales"),
  getPage: (
    params: {
      page?: number;
      limit?: number;
      search?: string;
      paymentType?: string;
      period?: string;
      from?: string;
      to?: string;
    } = {},
  ) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== "") query.set(key, String(value));
    });
    return request<SalesPageResponse>(`/api/sales?${query.toString()}`);
  },
  create: (sale: Omit<Sale, "id">) =>
    request<Sale>("/api/sales", {
      method: "POST",
      body: JSON.stringify(sale),
    }),
  update: (id: string, updates: Partial<Sale>) =>
    request<Sale>(`/api/sales/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  delete: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/api/sales/${id}`, {
      method: "DELETE",
      ...(reason ? { body: JSON.stringify({ reason }) } : {}),
    }),
};

export const ordersApi = {
  getAll: () => request<CustomerOrder[]>("/api/sales/orders"),
  create: (order: CustomerOrder) =>
    request<CustomerOrder>("/api/sales/orders", {
      method: "POST",
      body: JSON.stringify(order),
    }),
  update: (id: string, updates: Partial<CustomerOrder>) =>
    request<CustomerOrder>(`/api/sales/orders/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/api/sales/orders/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export const returnsApi = {
  getAll: () => request<SaleReturnsResponse>("/api/returns"),
  create: (payload: CreateReturnPayload) =>
    request<{
      ret: SaleReturn;
      updatedSale: Sale | null;
      updatedProducts: Product[];
      updatedCustomer: Customer | null;
    }>("/api/returns", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  delete: (id: string, reason?: string) =>
    request<{
      success: boolean;
      updatedSale: Sale | null;
      updatedProducts: Product[];
      updatedCustomer: Customer | null;
    }>(`/api/returns/${encodeURIComponent(id)}`, {
      method: "DELETE",
      ...(reason ? { body: JSON.stringify({ reason }) } : {}),
    }),
};

export const debtPaymentsApi = {
  getAll: () => request<DebtPayment[]>("/api/debt-payments"),
  create: (payment: Omit<DebtPayment, "id">) =>
    request<DebtPayment>("/api/debt-payments", {
      method: "POST",
      body: JSON.stringify(payment),
    }),
};

export const shiftsApi = {
  getAll: () => request<CashShiftsResponse>("/api/shifts"),
  open: (payload: { branch?: string; openingCash?: number; note?: string }) =>
    request<CashShift>("/api/shifts/open", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  close: (id: string, payload: { actualCash: number; note?: string }) =>
    request<CashShift>(`/api/shifts/${encodeURIComponent(id)}/close`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  delete: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/api/shifts/${encodeURIComponent(id)}`, {
      method: "DELETE",
      ...(reason ? { body: JSON.stringify({ reason }) } : {}),
    }),
};
