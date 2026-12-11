import type { VehicleBrand, Category } from "./constants";

export type ProductAttributes = {
  amperage?: string; // Akkumulyator: masalan "60", "75"
  voltage?: string; // Akkumulyator: "12V"
  tireSize?: string; // Balon: "175/70 R13"
  tireSeason?: string; // "Yozgi" | "Qishki" | "Universal"
  unitBrand?: string; // mahsulot brendi (Bosch, Varta, Michelin)
};

export type Product = {
  id: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  vehicle: VehicleBrand | string;
  vehicles?: string[];
  category: Category | string;
  supplierId?: string | null;
  buyPrice: number;
  sellPrice: number;
  buyPriceUsd?: number;
  sellPriceUsd?: number;
  currency?: "UZS" | "USD";
  quantity: number;
  minQty: number;
  image?: string | null;
  description?: string | null;
  attributes?: ProductAttributes;
  branchStock?: Record<string, number>;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  address: string;
  vehicle: VehicleBrand | string;
  totalPurchases: number;
  debt: number;
};

export type Supplier = {
  id: string;
  name: string;
  phone: string;
  address: string;
  debt: number;
  deliveredProduct?: string;
  deliveredQuantity?: number;
};

export type EmployeePayment = {
  id: string;
  type: "Avans" | "Oylik";
  amount: number;
  date: string;
};

export type Employee = {
  id: string;
  name: string;
  phone: string;
  role: "Admin" | "Sotuvchi" | "Omborchi";
  salary: number;
  advance: number;
  hireDate: string;
  status: "Faol" | "Nofaol";
  paymentHistory?: EmployeePayment[];
};

export type SaleItem = {
  productId: string;
  productName?: string | null;
  qty: number;
  price: number;
  buyPrice: number;
};

export type Sale = {
  id: string;
  date: string;
  customerId: string | null;
  sellerId: string | null;
  vehicle?: string;
  items: SaleItem[];
  discount: number;
  paymentType: "Naqd" | "Karta" | "Qarz" | "O'tkazma";
  total: number;
  profit: number;
  paid?: number;
};

export type Expense = {
  id: string;
  date: string;
  category: string;
  amount: number;
  note: string;
};

export type IncomingStock = {
  id: string;
  date: string;
  supplierId: string | null;
  productId: string;
  qty: number;
  buyPrice: number;
  buyPriceUsd?: number;
  currency?: "UZS" | "USD";
  invoice: string;
  region?: string;
  status?: "pending" | "applied";
};

export type AuditEntry = {
  id: string;
  ts: string;
  userId: string;
  userName: string;
  action: "create" | "update" | "delete" | "login" | "logout";
  entity: string;
  entityId?: string;
  summary: string;
};

export type StoreTenant = {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  active: boolean;
  maxUsers: number;
  expiresAt: string | null;
  plan: string;
  allowedModules?: string[] | null;
  note: string;
  createdAt: string;
  usersCount?: number;
  productsCount?: number;
  salesCount?: number;
  totalSalesAmount?: number;
  lastSaleDate?: string | null;
  paidThisMonth?: boolean;
  lastPaymentDate?: string | null;
  lastPaymentAmount?: number | null;
};

export type StoreEmployeeSummary = {
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Sotuvchi" | "Omborchi";
  active: boolean;
};

export type StoreDetails = StoreTenant & {
  users: StoreEmployeeSummary[];
};

export type SaasPayment = {
  id: string;
  storeId: string;
  storeName: string;
  amount: number;
  months: number;
  plan: string;
  paymentMethod: "Naqd" | "Karta" | "O'tkazma";
  paidAt: string;
  note: string;
  createdBy: string;
  createdAt: string;
};

export type SaasPaymentsResponse = {
  payments: SaasPayment[];
  summary: {
    totalAmount: number;
    thisMonthAmount: number;
    count: number;
  };
  tableMissing?: boolean;
};

export type SaasAnnouncement = {
  id: string;
  title: string;
  message: string;
  severity: "info" | "warning" | "urgent";
  targetStoreId: string | null;
  targetStoreName: string;
  active: boolean;
  expiresAt: string | null;
  createdBy: string;
  createdAt: string;
};

export type SaasAnnouncementsResponse = {
  announcements: SaasAnnouncement[];
  tableMissing?: boolean;
};

export type SaasAuditLog = {
  id: string;
  ts: string;
  actorId: string;
  actorName: string;
  action: string;
  targetStoreId: string | null;
  targetStoreName: string;
  summary: string;
};

export type SaasAuditLogsResponse = {
  logs: SaasAuditLog[];
  tableMissing?: boolean;
};

export type SaasPlanConfig = {
  id: string;
  label: string;
  monthlyPrice: number;
  maxUsers: number;
  description: string;
  modules: string[];
};

export type SaasPlansResponse = {
  plans: SaasPlanConfig[];
  tableMissing?: boolean;
};

export type SaasTicketStatus = "Kutilmoqda" | "Jarayonda" | "Hal qilindi";
export type SaasTicketCategory = "Savol" | "Xatolik" | "Tarifni oshirish" | "Taklif";

export type SaasTicket = {
  id: string;
  storeId: string;
  storeName: string;
  userId: string;
  userName: string;
  category: SaasTicketCategory;
  subject: string;
  message: string;
  status: SaasTicketStatus;
  adminReply: string;
  repliedBy: string;
  repliedAt: string | null;
  createdAt: string;
};

export type SaasTicketsResponse = {
  tickets: SaasTicket[];
  tableMissing?: boolean;
};

export type AppUser = {
  id: string;
  name: string;
  email: string;
  password?: string;
  oldPassword?: string;
  role: "SuperAdmin" | "Admin" | "Sotuvchi" | "Omborchi";
  permissions: string[];
  active: boolean;
  storeId?: string | null;
};

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "SuperAdmin" | "Admin" | "Sotuvchi" | "Omborchi";
  permissions: string[];
  storeId?: string | null;
  storeName?: string;
  storeExpiresAt?: string | null;
  storeAllowedModules?: string[] | null;
};

export type DebtPayment = {
  id: string;
  date: string;
  type: "customer" | "supplier";
  targetId: string;
  targetName: string;
  amount: number;
  paymentMethod: "Naqd" | "Karta" | "O'tkazma";
  note?: string;
};

export type PriceHistoryEntry = {
  id: string;
  productId: string;
  productName: string;
  field: "buy_price" | "sell_price";
  oldValue: number | null;
  newValue: number;
  changedById: string | null;
  changedByName: string | null;
  createdAt: string;
};

export type UsedBatteryEntry = {
  id: string;
  date: string;
  type: "kirim" | "chiqim";
  customerName?: string;
  factoryName?: string;
  batteryType?: string;
  weightKg: number;
  pricePerKg?: number;
  totalAmount: number;
  paymentMethod?: "Naqd" | "Karta" | "O'tkazma" | "Qarz";
  status?: "To'langan" | "Kutilmoqda";
  note?: string;
};
