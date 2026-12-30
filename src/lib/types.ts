import type { VehicleBrand, Category } from "./constants";

export type ProductAttributes = {
  amperage?: string; // Akkumulyator: masalan "60", "75"
  voltage?: string; // Akkumulyator: "12V"
  tireSize?: string; // Balon: "175/70 R13"
  tireSeason?: string; // "Yozgi" | "Qishki" | "Universal"
  unitBrand?: string; // mahsulot brendi (Bosch, Varta, Michelin)
  unit?: string; // o'lchov birligi (dona, metr, kg, m², qop, litr...)
  wholesalePrice?: number; // optom (ulgurji) narx (so'm)
  wholesalePriceUsd?: number; // optom (ulgurji) narx ($)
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
  branch?: string;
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
  paymentType: "Naqd" | "Karta" | "Qarz" | "O'tkazma" | "Aralash";
  total: number;
  profit: number;
  paid?: number;
  cashPaid?: number;
  cardPaid?: number;
  branch?: string;
};

export type CustomerOrderStatus = "Band qilingan" | "Yakunlangan" | "Bekor qilingan";

export type CustomerOrderItem = {
  productId: string;
  productName: string;
  unit?: string;
  qty: number;
  price: number;
  buyPrice: number;
};

export type CustomerOrder = {
  id: string;
  createdAt: string;
  dueDate?: string;
  customerId: string | null;
  customerName: string;
  customerPhone?: string;
  sellerId?: string | null;
  branch?: string;
  items: CustomerOrderItem[];
  discount: number;
  total: number;
  prepaid: number;
  note?: string;
  status: CustomerOrderStatus;
};

export type Expense = {
  id: string;
  date: string;
  category: string;
  amount: number;
  note: string;
  branch?: string;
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
  branch?: string;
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
  branch?: string | null;
};

export type StoreBranchSummary = {
  name: string;
  usersCount: number;
  salesCount: number;
  totalSalesAmount: number;
};

export type StoreTenant = {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  active: boolean;
  maxUsers: number;
  maxBranches?: number;
  expiresAt: string | null;
  graceUntil?: string | null;
  graceNote?: string;
  inGrace?: boolean;
  monthPaymentStatus?: "To'langan" | "Qisman" | "Kutilmoqda" | "To'lanmagan";
  plan: string;
  businessType?: "auto" | "construction" | "general";
  allowedModules?: string[] | null;
  note: string;
  createdAt: string;
  usersCount?: number;
  branchesCount?: number;
  branches?: string[];
  branchDetails?: StoreBranchSummary[];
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
  branch?: string | null;
};

export type StoreDetails = StoreTenant & {
  branches?: string[];
  users: StoreEmployeeSummary[];
};

export type SaasPaymentStatus = "To'langan" | "Qisman" | "Kutilmoqda" | "Bekor qilingan";

export type SaasPayment = {
  id: string;
  storeId: string;
  storeName: string;
  amount: number;
  months: number;
  plan: string;
  paymentMethod: "Naqd" | "Karta" | "O'tkazma";
  paidAt: string;
  billingMonth?: string;
  status?: SaasPaymentStatus;
  note: string;
  createdBy: string;
  createdAt: string;
};

export type SaasPaymentsResponse = {
  payments: SaasPayment[];
  summary: {
    totalAmount: number;
    thisMonthAmount: number;
    pendingAmount?: number;
    count: number;
    paidCount?: number;
    pendingCount?: number;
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
  maxBranches?: number;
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

export type FestiveEffectType = "none" | "snow" | "petals" | "confetti" | "stars" | "hearts";
export type FestiveTone = "gold" | "emerald" | "blue" | "rose" | "amber";
export type FestiveScope = "public" | "all";
export type FestiveSpeed = "slow" | "normal" | "fast";
export type FestiveDensity = "light" | "medium";

export type PlatformHolidayConfig = {
  tickerEnabled: boolean;
  tickerBadge: string;
  tickerSticker: string;
  tickerTextUz: string;
  tickerTextRu: string;
  tickerLink: string;
  tickerTone: FestiveTone;
  tickerSpeed: FestiveSpeed;
  effect: FestiveEffectType;
  effectDensity: FestiveDensity;
  scope: FestiveScope;
};

export type PlatformContactSettings = {
  supportPhone: string;
  supportTelegram: string;
  workingHours: string;
  paymentCardNumber: string;
  paymentCardHolder: string;
  paymentBankName: string;
  paymentNote: string;
  holidayConfig?: PlatformHolidayConfig;
  updatedBy?: string;
  updatedAt?: string | null;
};

export type PlatformContactResponse = {
  contact: PlatformContactSettings;
  tableMissing?: boolean;
};

export type DemoRequestStatus = "Yangi" | "Bog'lanildi" | "Ulandi";

export type DemoRequest = {
  id: string;
  name: string;
  phone: string;
  storeName: string;
  branchesCount: number;
  plan: string;
  note: string;
  status: DemoRequestStatus;
  createdAt: string;
};

export type DemoRequestsResponse = {
  requests: DemoRequest[];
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
  branch?: string | null;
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
  branch?: string | null;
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
  branch?: string;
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

export type StockTransferStatus = "Kutilmoqda" | "Tasdiqlangan" | "Bekor qilingan";

export type StockTransferItem = {
  productId: string;
  productName: string;
  sku?: string | null;
  qty: number;
};

export type StockTransfer = {
  id: string;
  storeId: string;
  date: string;
  fromBranch: string;
  toBranch: string;
  status: StockTransferStatus;
  items: StockTransferItem[];
  note: string;
  createdById: string;
  createdByName: string;
  confirmedByName: string;
  confirmedAt: string | null;
  createdAt: string;
};

export type StockTransfersResponse = {
  transfers: StockTransfer[];
  tableMissing?: boolean;
};

export type CreateTransferPayload = {
  date?: string;
  fromBranch: string;
  toBranch: string;
  status?: "Kutilmoqda" | "Tasdiqlangan";
  note?: string;
  items: Array<{
    productId: string;
    productName?: string;
    sku?: string | null;
    qty: number;
  }>;
};

export type SaleReturnItem = {
  productId: string;
  productName: string;
  qty: number;
  unitPrice: number;
  buyPrice: number;
  refundAmount: number;
};

export type SaleReturn = {
  id: string;
  storeId: string;
  saleId: string;
  customerId: string | null;
  customerName: string;
  branch: string;
  date: string;
  items: SaleReturnItem[];
  totalRefund: number;
  profitReduction: number;
  debtReduction: number;
  paymentMethod: "Naqd" | "Karta" | "O'tkazma" | "Qarzdan chegirish";
  reason: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
};

export type SaleReturnsResponse = {
  returns: SaleReturn[];
  tableMissing?: boolean;
};

export type CreateReturnPayload = {
  saleId: string;
  branch?: string;
  date?: string;
  paymentMethod?: "Naqd" | "Karta" | "O'tkazma" | "Qarzdan chegirish";
  reason?: string;
  items: Array<{ productId: string; qty: number }>;
};

export type TelegramConfig = {
  botToken: string;
  hasBotToken: boolean;
  chatId: string;
  chatLabel?: string;
  connectCode?: string;
  enabled: boolean;
  dailyReportEnabled: boolean;
  dailyReportHour: number;
  alertOnSaleDelete: boolean;
  alertOnReturn: boolean;
  alertOnBigDiscount: boolean;
  bigDiscountPercent: number;
  alertOnProductDelete: boolean;
  alertOnAnyDelete?: boolean;
  alertOnBranchActions?: boolean;
  alertOnOperations?: boolean;
  alertOnEverySale?: boolean;
  lastDailyReportDate: string;
};

export type TelegramPlatformInfo = {
  hasPlatformBot: boolean;
  botUsername: string;
  botName: string;
  botToken?: string;
  webhookUrl?: string;
  webhookLastError?: string;
  webhookPendingCount?: number;
  suggestedWebhookUrl?: string;
};

export type TelegramLog = {
  id: string;
  storeId: string;
  type: string;
  message: string;
  status: string;
  errorText: string;
  createdAt: string;
};

export type TelegramConfigResponse = {
  config: TelegramConfig;
  logs: TelegramLog[];
  tableMissing?: boolean;
  platformBot?: TelegramPlatformInfo;
};

export type TelegramSupportThread = {
  chatId: string;
  chatLabel: string;
  username?: string;
  storeId: string | null;
  storeName: string;
  status: "open" | "closed";
  unreadCount: number;
  lastMessage: string;
  lastSender: "user" | "admin";
  lastMessageAt: string;
  createdAt: string;
};

export type TelegramSupportMessage = {
  id: string;
  chatId: string;
  senderType: "user" | "admin";
  senderName: string;
  text: string;
  photoFileId?: string;
  createdAt: string;
};

export type SaasExpiryReminderStore = {
  storeId: string;
  storeName: string;
  ownerName: string;
  phone: string;
  plan: string;
  monthlyPrice: number;
  expiresAt: string;
  daysLeft: number;
  inGrace: boolean;
  graceUntil: string | null;
  hasTelegram: boolean;
  chatId: string;
  chatLabel: string;
  remindedToday: boolean;
  lastRemindedDate: string;
};

export type SaasExpiryRemindersResponse = {
  enabled: boolean;
  days: number;
  stores: SaasExpiryReminderStore[];
};

export type StockCheckStatus = "Qoralama" | "Tasdiqlangan";

export type StockCheckItem = {
  productId: string;
  productName: string;
  sku?: string | null;
  expectedQty: number;
  countedQty: number;
  diffQty: number;
  unitPrice: number;
  diffAmount: number;
  note?: string;
};

export type StockCheck = {
  id: string;
  storeId: string;
  branch: string;
  date: string;
  status: StockCheckStatus;
  items: StockCheckItem[];
  totalDiffQty: number;
  totalDiffAmount: number;
  note: string;
  createdById: string;
  createdByName: string;
  confirmedByName: string;
  confirmedAt: string | null;
  createdAt: string;
};

export type StockChecksResponse = {
  checks: StockCheck[];
  tableMissing?: boolean;
};

export type CreateStockCheckPayload = {
  branch: string;
  date?: string;
  status?: StockCheckStatus;
  note?: string;
  items: Array<{ productId: string; countedQty: number; note?: string }>;
};

export type CashShiftStatus = "Ochiq" | "Yopiq";

export type CashShift = {
  id: string;
  storeId: string;
  branch: string;
  status: CashShiftStatus;
  openedById: string;
  openedByName: string;
  openedAt: string;
  openingCash: number;
  closedById: string;
  closedByName: string;
  closedAt: string | null;
  actualCash: number | null;
  expectedCash: number;
  diffCash: number;
  cashSales: number;
  cardSales: number;
  transferSales: number;
  debtCash: number;
  debtCard: number;
  debtTransfer: number;
  cashReturns: number;
  cashExpenses: number;
  salesCount: number;
  note: string;
  createdAt: string;
};

export type ShiftLivePreview = {
  salesCount: number;
  cashSales: number;
  cardSales: number;
  transferSales: number;
  debtCash: number;
  debtCard: number;
  debtTransfer: number;
  cashReturns: number;
  cashExpenses: number;
  expectedCash: number;
};

export type CashShiftsResponse = {
  shifts: CashShift[];
  activeShift: CashShift | null;
  livePreview: ShiftLivePreview | null;
  tableMissing?: boolean;
};

export type ReceiptAlign = "left" | "center" | "right";
export type ReceiptFontFamily = "mono" | "sans" | "serif";
export type ReceiptTitleSize = "sm" | "md" | "lg" | "xl";
export type ReceiptQrSize = "sm" | "md" | "lg";

export type ReceiptTemplate = {
  headerTitle: string;
  headerSubtitle: string;
  address: string;
  phone: string;
  socialText: string;
  headerAlign: ReceiptAlign;
  headerBold: boolean;
  headerItalic: boolean;
  headerSize: ReceiptTitleSize;
  fontFamily: ReceiptFontFamily;
  paperWidth: 80 | 58;
  bodyFontSize: number;
  numberFontSize: number;
  numbersBold: boolean;
  showBranch: boolean;
  showCustomer: boolean;
  showSeller: boolean;
  showChange: boolean;
  showBrandFooter: boolean;
  showQrCode: boolean;
  qrText: string;
  qrLabel: string;
  qrSize: ReceiptQrSize;
  footerTitle: string;
  footerNote: string;
  extraNote: string;
  footerAlign: ReceiptAlign;
  footerBold: boolean;
  footerItalic: boolean;
};
