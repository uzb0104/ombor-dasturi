import type { StateCreator } from "zustand";
import type {
  AppUser,
  AuditEntry,
  CreateReturnPayload,
  CreateTransferPayload,
  Customer,
  CustomerOrder,
  DebtPayment,
  Employee,
  Expense,
  IncomingStock,
  Product,
  ReceiptTemplate,
  Sale,
  SaleReturn,
  SessionUser,
  StockTransfer,
  StoreTenant,
  Supplier,
  UsedBatteryEntry,
} from "../types";
import type { StoreBusinessType, Warehouse } from "../constants";
import type { CreateStorePayload } from "../api";

export interface AuthSlice {
  user: SessionUser | null;
  appUsers: AppUser[];
  stores: StoreTenant[];
  activeStoreId: string | null;
  activeBranch: string;
  _loading: boolean;
  _initialized: boolean;
  loadStores: () => Promise<void>;
  switchActiveStore: (storeId: string | null) => Promise<void>;
  switchActiveBranch: (branch: string) => Promise<void>;
  createStore: (payload: CreateStorePayload) => Promise<StoreTenant>;
  updateStore: (id: string, updates: Partial<StoreTenant>) => Promise<StoreTenant>;
  deleteStore: (id: string) => Promise<void>;
  login: (email: string, password: string, remember?: boolean) => Promise<boolean>;
  demoLogin: () => Promise<boolean>;
  logout: () => void;
  restoreSession: () => Promise<void>;
  loadFromBackend: () => Promise<void>;
  addAppUser: (u: Omit<AppUser, "id">) => Promise<boolean>;
  updateAppUser: (id: string, u: Partial<AppUser>) => Promise<boolean>;
  deleteAppUser: (id: string, reason?: string) => void;
  updateProfile: (data: { name: string; email?: string }) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;

  theme: "light" | "dark";
  toggleTheme: () => void;
  snowEnabled: boolean;
  toggleSnow: () => void;
  simpleMode: boolean;
  setSimpleMode: (enabled: boolean) => void;
  businessType: StoreBusinessType;
  setBusinessType: (bt: StoreBusinessType) => void;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  warehouse: Warehouse;
  setWarehouse: (w: Warehouse) => void;
  vehicleFilter: string;
  setVehicleFilter: (v: string) => void;
  usdRate: number;
  usdRateMode: "manual" | "cbu";
  cbuRate: number | null;
  receiptTemplate: ReceiptTemplate;
  sellerCommissions: Record<string, number>;
  customerOrders: CustomerOrder[];
  setUsdRate: (rate: number) => void;
  setUsdRateMode: (mode: "manual" | "cbu") => void;
  setReceiptTemplate: (tpl: ReceiptTemplate) => void;
  setSellerCommission: (employeeId: string, pct: number) => void;
  createCustomerOrder: (order: CustomerOrder) => Promise<void>;
  updateCustomerOrder: (id: string, updates: Partial<CustomerOrder>) => Promise<void>;
  deleteCustomerOrder: (id: string) => Promise<void>;
  fetchLiveUsdRate: () => Promise<number | null>;
}

export interface CatalogSlice {
  products: Product[];
  categories: string[];
  incomingCategories: string[];
  vehicleBrands: string[];
  branches: string[];
  usedBatteries: UsedBatteryEntry[];

  addProduct: (p: Product) => void;
  updateProduct: (id: string, p: Partial<Product>) => void;
  deleteProduct: (id: string, reason?: string) => void;

  addCategory: (c: string) => void;
  updateCategory: (oldName: string, newName: string) => void;
  deleteCategory: (c: string, reason?: string) => void;

  addIncomingCategory: (c: string) => void;
  updateIncomingCategory: (oldName: string, newName: string) => void;
  deleteIncomingCategory: (c: string, reason?: string) => void;

  addVehicleBrand: (b: string) => void;
  updateVehicleBrand: (oldName: string, newName: string) => void;
  deleteVehicleBrand: (b: string, reason?: string) => void;

  addBranch: (b: string) => void;
  updateBranch: (oldName: string, newName: string) => void;
  deleteBranch: (b: string, reason?: string) => void;

  addUsedBattery: (b: UsedBatteryEntry) => void;
  updateUsedBattery: (id: string, b: Partial<UsedBatteryEntry>) => void;
  deleteUsedBattery: (id: string, reason?: string) => void;
}

export interface SalesSlice {
  customers: Customer[];
  suppliers: Supplier[];
  sales: Sale[];
  debtPayments: DebtPayment[];
  returns: SaleReturn[];
  returnsTableMissing: boolean;

  addCustomer: (c: Customer) => void;
  updateCustomer: (id: string, c: Partial<Customer>) => void;
  deleteCustomer: (id: string, reason?: string) => void;

  addSupplier: (s: Supplier) => void;
  addSupplierCredit: (
    id: string,
    payload: { amount: number; product?: string; quantity?: number; note?: string },
  ) => void;
  updateSupplier: (id: string, s: Partial<Supplier>) => void;
  deleteSupplier: (id: string, reason?: string) => void;

  addSale: (s: Sale) => void;
  updateSale: (id: string, updates: Partial<Sale>) => void;
  deleteSale: (id: string, reason?: string) => void;
  addDebtPayment: (p: DebtPayment) => void;

  loadReturns: () => Promise<void>;
  createReturn: (payload: CreateReturnPayload) => Promise<SaleReturn>;
  deleteReturn: (id: string, reason?: string) => Promise<void>;
}

export interface OpsSlice {
  employees: Employee[];
  expenses: Expense[];
  incoming: IncomingStock[];
  transfers: StockTransfer[];
  transfersTableMissing: boolean;
  auditLog: AuditEntry[];

  addEmployee: (e: Employee) => void;
  updateEmployee: (id: string, e: Partial<Employee>) => void;
  deleteEmployee: (id: string, reason?: string) => void;

  addExpense: (e: Expense) => void;
  updateExpense: (id: string, e: Partial<Expense>) => void;
  deleteExpense: (id: string, reason?: string) => void;

  addIncoming: (i: IncomingStock) => void;
  updateIncoming: (id: string, updates: Partial<IncomingStock>) => void;
  deleteIncoming: (id: string, reason?: string) => void;
  applyIncomingToProducts: (ids: string[]) => void;

  loadTransfers: () => Promise<void>;
  createTransfer: (payload: CreateTransferPayload) => Promise<StockTransfer>;
  confirmTransfer: (id: string) => Promise<StockTransfer>;
  cancelTransfer: (id: string) => Promise<StockTransfer>;
  deleteTransfer: (id: string, reason?: string) => Promise<void>;

  logAudit: (e: Omit<AuditEntry, "id" | "ts" | "userId" | "userName">) => void;
  clearAudit: (reason?: string) => void;
  resetData: () => void;
}

export type StoreState = AuthSlice & CatalogSlice & SalesSlice & OpsSlice;
export type SliceCreator<T> = StateCreator<StoreState, [], [], T>;
