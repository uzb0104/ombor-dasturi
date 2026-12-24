import { z } from "zod";

function getTashkentTodayStr() {
  return new Date(Date.now() + 5 * 3600000).toISOString().split("T")[0];
}

export function validate(schema) {
  return (req, res, next) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessages = error.errors
          .map((err) => `${err.path.join(".")}: ${err.message}`)
          .join("; ");
        return res.status(400).json({ error: `Ma'lumotlar noto'g'ri formatda: ${errorMessages}` });
      }
      return res.status(400).json({ error: error.message });
    }
  };
}

export const loginSchema = z.object({
  email: z.string().min(3, "Login / Email kamida 3 ta belgidan iborat bo'lishi kerak"),
  password: z.string().min(4, "Parol kamida 4 ta belgidan iborat bo'lishi kerak"),
});

export const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Nomi kiritilishi shart"),
  sku: z.string().nullable().optional(),
  barcode: z.string().nullable().optional(),
  vehicle: z.string().nullable().optional(),
  vehicles: z.array(z.string()).optional(),
  category: z.string().nullable().optional(),
  supplierId: z.string().nullable().optional(),
  buyPrice: z.number().nonnegative("Sotib olish narxi 0 dan kam bo'lmasligi kerak"),
  sellPrice: z.number().nonnegative("Sotish narxi 0 dan kam bo'lmasligi kerak"),
  buyPriceUsd: z.number().nonnegative().nullable().optional(),
  sellPriceUsd: z.number().nonnegative().nullable().optional(),
  currency: z.string().nullable().optional(),
  quantity: z.number().nonnegative("Miqdor 0 dan kam bo'lmasligi kerak").default(0),
  minQty: z.number().nonnegative("Minimal miqdor 0 dan kam bo'lmasligi kerak").default(0),
  image: z.string().max(350000, "Rasm hajmi juda katta").nullable().optional(),
  description: z.string().nullable().optional(),
  attributes: z.record(z.any()).optional().default({}),
  branchStock: z.record(z.number()).optional().default({}),
});

export const customerSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Mijoz ismi kiritilishi shart"),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  vehicle: z.string().nullable().optional(),
  totalPurchases: z.number().nonnegative().optional().default(0),
  debt: z.number().optional().default(0),
  branch: z.string().trim().nullable().optional(),
});

export const supplierSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Yetkazib beruvchi nomi kiritilishi shart"),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  debt: z.number().optional().default(0),
  deliveredProduct: z.string().optional().default(""),
  deliveredQuantity: z.number().nonnegative().optional().default(0),
});

export const supplierCreditSchema = z.object({
  amount: z.number().positive("Qarz summasi 0 dan katta bo'lishi shart"),
  product: z.string().optional().default(""),
  quantity: z.number().nonnegative().optional(),
  note: z.string().optional().default(""),
});

export const employeePaymentSchema = z.object({
  id: z.string(),
  type: z.enum(["Avans", "Oylik"]),
  amount: z.number().positive(),
  date: z.string(),
});

export const employeeSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Xodim ismi kiritilishi shart"),
  phone: z.string().optional().default(""),
  role: z.string().min(1, "Rol kiritilishi shart"),
  salary: z.number().nonnegative().default(0),
  advance: z.number().nonnegative().default(0),
  paymentHistory: z.array(employeePaymentSchema).optional().default([]),
  hireDate: z.string().optional().default(getTashkentTodayStr),
  status: z.enum(["Faol", "Nofaol"]).default("Faol"),
});

export const incomingSchema = z.object({
  id: z.string().optional(),
  date: z
    .string()
    .optional()
    .default(() => new Date().toISOString()),
  supplierId: z.string().nullable().optional(),
  productId: z.string().min(1, "Tovar ID kiritilishi shart"),
  qty: z.number().positive("Miqdor musbat bo'lishi shart"),
  buyPrice: z.number().nonnegative("Sotib olish narxi 0 dan kam bo'lmasligi kerak"),
  buyPriceUsd: z.number().nonnegative().optional(),
  currency: z.enum(["UZS", "USD"]).optional(),
  invoice: z.string().optional().default(""),
  region: z.string().nullable().optional(),
  status: z.enum(["pending", "applied"]).optional(),
  branch: z.string().trim().nullable().optional(),
});

export const saleItemSchema = z.object({
  productId: z.string().min(1, "Tovar ID kiritilishi shart"),
  productName: z.string().nullable().optional(),
  qty: z.number().positive("Sotuv miqdori musbat bo'lishi shart"),
  price: z.number().nonnegative("Sotuv narxi 0 dan kam bo'lmasligi kerak"),
  buyPrice: z.number().nonnegative("Asl narxi 0 dan kam bo'lmasligi kerak"),
});

export const saleSchema = z.object({
  id: z.string().optional(),
  date: z
    .string()
    .optional()
    .default(() => new Date().toISOString()),
  customerId: z.string().nullable().optional(),
  sellerId: z.string().nullable().optional(),
  discount: z.number().nonnegative().default(0),
  paymentType: z.enum(["Naqd", "Karta", "Qarz", "O'tkazma", "Aralash"]),
  total: z.number().nonnegative("Jami summa 0 dan kam bo'lmasligi kerak"),
  profit: z.number().default(0),
  paid: z.number().nonnegative().optional().default(0),
  cashPaid: z.number().nonnegative().optional(),
  cardPaid: z.number().nonnegative().optional(),
  branch: z.string().trim().nullable().optional(),
  items: z.array(saleItemSchema).min(1, "Kamida bitta tovar sotilishi kerak"),
});

export const expenseSchema = z.object({
  id: z.string().optional(),
  date: z.string().optional().default(getTashkentTodayStr),
  category: z.string().min(1, "Kategoriya kiritilishi shart"),
  amount: z.number().positive("Xarajat miqdori musbat bo'lishi shart"),
  note: z.string().optional().default(""),
  branch: z.string().trim().nullable().optional(),
});

export const debtPaymentSchema = z.object({
  id: z.string().optional(),
  date: z
    .string()
    .optional()
    .default(() => new Date().toISOString()),
  type: z.enum(["customer", "supplier"]),
  targetId: z.string().min(1, "Qarz egasi ID kiritilishi shart"),
  targetName: z.string().min(1, "Qarz egasi nomi kiritilishi shart"),
  amount: z.number().positive("To'lov miqdori musbat bo'lishi shart"),
  paymentMethod: z.enum(["Naqd", "Karta", "O'tkazma"]),
  note: z.string().optional().default(""),
  branch: z.string().trim().nullable().optional(),
});

export const userSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Ism kiritilishi shart"),
  email: z.string().min(3, "Login / Email kamida 3 belgidan iborat bo'lishi kerak"),
  password: z.string().min(4, "Parol kamida 4 belgidan iborat bo'lishi kerak").optional(),
  oldPassword: z.string().optional(),
  role: z.enum(["SuperAdmin", "Admin", "Sotuvchi", "Omborchi"]).default("Sotuvchi"),
  permissions: z.array(z.string()).optional().default([]),
  active: z.boolean().default(true),
  storeId: z.string().nullable().optional(),
  branch: z.string().trim().nullable().optional(),
});

const receiptTemplateSchema = z.object({
  headerTitle: z.string().max(120).optional().default(""),
  headerSubtitle: z.string().max(180).optional().default(""),
  address: z.string().max(180).optional().default(""),
  phone: z.string().max(80).optional().default(""),
  socialText: z.string().max(120).optional().default(""),
  headerAlign: z.enum(["left", "center", "right"]).optional().default("center"),
  headerBold: z.boolean().optional().default(true),
  headerItalic: z.boolean().optional().default(false),
  headerSize: z.enum(["sm", "md", "lg", "xl"]).optional().default("lg"),
  fontFamily: z.enum(["mono", "sans", "serif"]).optional().default("mono"),
  paperWidth: z
    .union([z.literal(80), z.literal(58)])
    .optional()
    .default(80),
  bodyFontSize: z.number().min(9).max(20).optional().default(11),
  numberFontSize: z.number().min(10).max(24).optional().default(12),
  numbersBold: z.boolean().optional().default(true),
  showBranch: z.boolean().optional().default(true),
  showCustomer: z.boolean().optional().default(true),
  showSeller: z.boolean().optional().default(true),
  showChange: z.boolean().optional().default(true),
  showBrandFooter: z.boolean().optional().default(true),
  showQrCode: z.boolean().optional().default(true),
  qrText: z.string().max(300).optional().default(""),
  qrLabel: z.string().max(120).optional().default(""),
  qrSize: z.enum(["sm", "md", "lg"]).optional().default("md"),
  footerTitle: z.string().max(160).optional().default(""),
  footerNote: z.string().max(240).optional().default(""),
  extraNote: z.string().max(240).optional().default(""),
  footerAlign: z.enum(["left", "center", "right"]).optional().default("center"),
  footerBold: z.boolean().optional().default(true),
  footerItalic: z.boolean().optional().default(false),
});

export const settingsSchema = z.object({
  usdRate: z.number().positive("Dollar kursi musbat bo'lishi shart").optional(),
  usdRateMode: z.enum(["manual", "cbu"]).optional(),
  cbuRate: z.number().positive().nullable().optional(),
  simpleMode: z.boolean().optional(),
  businessType: z.enum(["auto", "construction", "general"]).optional(),
  sellerCommissions: z.record(z.number().min(0).max(100)).optional(),
  customerOrders: z.array(z.any()).max(250).optional(),
  receiptTemplate: receiptTemplateSchema.partial().optional(),
});

export const customerOrderItemSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1),
  unit: z.string().optional(),
  qty: z.number().positive(),
  price: z.number().nonnegative(),
  buyPrice: z.number().nonnegative().default(0),
});

export const customerOrderSchema = z.object({
  id: z.string().optional(),
  createdAt: z.string().optional(),
  dueDate: z.string().optional().default(""),
  customerId: z.string().nullable().optional(),
  customerName: z.string().min(1, "Mijoz ismi kiritilishi shart"),
  customerPhone: z.string().optional().default(""),
  sellerId: z.string().nullable().optional(),
  branch: z.string().optional(),
  items: z.array(customerOrderItemSchema).min(1, "Kamida bitta tovar tanlang"),
  discount: z.number().nonnegative().default(0),
  total: z.number().nonnegative(),
  prepaid: z.number().nonnegative().default(0),
  note: z.string().optional().default(""),
  status: z.enum(["Band qilingan", "Yakunlangan", "Bekor qilingan"]).default("Band qilingan"),
});

export const usedBatterySchema = z.object({
  id: z.string().optional(),
  date: z
    .string()
    .optional()
    .default(() => new Date().toISOString()),
  type: z.enum(["kirim", "chiqim"]),
  customerName: z.string().nullable().optional(),
  factoryName: z.string().nullable().optional(),
  batteryType: z.string().nullable().optional(),
  weightKg: z.number().nonnegative("Og'irlik 0 dan kam bo'lmasligi kerak"),
  pricePerKg: z.number().nonnegative().nullable().optional(),
  totalAmount: z.number().nonnegative("Summa 0 dan kam bo'lmasligi kerak"),
  paymentMethod: z.enum(["Naqd", "Karta", "O'tkazma", "Qarz"]).nullable().optional(),
  status: z.enum(["To'langan", "Kutilmoqda"]).nullable().optional(),
  note: z.string().nullable().optional(),
});

export const createStoreSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Do'kon nomi kamida 2 ta belgidan iborat bo'lishi kerak"),
  ownerName: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  active: z.boolean().optional().default(true),
  maxUsers: z.number().int().min(0).max(1000).optional().default(10),
  maxBranches: z.number().int().min(1).max(200).optional().default(3),
  expiresAt: z.string().nullable().optional(),
  plan: z.string().optional().default("Start"),
  businessType: z.enum(["auto", "construction", "general"]).optional().default("auto"),
  allowedModules: z.array(z.string()).nullable().optional().default(null),
  note: z.string().optional().default(""),
  adminName: z.string().min(1, "Do'kon admini ismi kiritilishi shart"),
  adminEmail: z.string().min(3, "Admin logini kamida 3 ta belgidan iborat bo'lishi kerak"),
  adminPassword: z.string().min(4, "Admin paroli kamida 4 ta belgidan iborat bo'lishi kerak"),
});

export const updateStoreSchema = z.object({
  name: z.string().min(2).optional(),
  ownerName: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  active: z.boolean().optional(),
  maxUsers: z.number().int().min(0).max(1000).optional(),
  maxBranches: z.number().int().min(1).max(200).optional(),
  expiresAt: z.string().nullable().optional(),
  graceUntil: z.string().nullable().optional(),
  graceNote: z.string().optional(),
  plan: z.string().optional(),
  businessType: z.enum(["auto", "construction", "general"]).optional(),
  allowedModules: z.array(z.string()).nullable().optional(),
  note: z.string().optional(),
});

export const grantStoreGraceSchema = z.object({
  graceUntil: z.string().nullable().optional(),
  days: z.number().int().min(0).max(90).optional(),
  graceNote: z.string().optional().default(""),
});

export const updateStoreUserSchema = z
  .object({
    password: z.string().min(4, "Parol kamida 4 ta belgidan iborat bo'lishi kerak").optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => v.password !== undefined || v.active !== undefined, {
    message: "Parol yoki faollik holati yuborilishi shart",
  });

export const SAAS_PAYMENT_STATUSES = ["To'langan", "Qisman", "Kutilmoqda", "Bekor qilingan"];

export const createSaasPaymentSchema = z.object({
  amount: z.number().positive("To'lov summasi musbat bo'lishi kerak"),
  months: z.number().int().min(0).max(120).optional().default(1),
  plan: z.string().optional(),
  paymentMethod: z.enum(["Naqd", "Karta", "O'tkazma"]).optional().default("Naqd"),
  paidAt: z.string().optional(),
  billingMonth: z.string().optional(),
  status: z
    .enum(["To'langan", "Qisman", "Kutilmoqda", "Bekor qilingan"])
    .optional()
    .default("To'langan"),
  note: z.string().optional().default(""),
  extendSubscription: z.boolean().optional().default(true),
});

export const updateSaasPaymentSchema = z.object({
  status: z.enum(["To'langan", "Qisman", "Kutilmoqda", "Bekor qilingan"]).optional(),
  amount: z.number().positive("To'lov summasi musbat bo'lishi kerak").optional(),
  billingMonth: z.string().optional(),
  note: z.string().optional(),
  extendSubscription: z.boolean().optional().default(false),
});

export const createAnnouncementSchema = z.object({
  title: z.string().min(2, "Sarlavha kamida 2 ta belgidan iborat bo'lishi kerak"),
  message: z.string().min(2, "Xabar matni kiritilishi shart"),
  severity: z.enum(["info", "warning", "urgent"]).optional().default("info"),
  targetStoreId: z.string().nullable().optional().default(null),
  expiresAt: z.string().nullable().optional().default(null),
  active: z.boolean().optional().default(true),
});

export const updateAnnouncementSchema = z.object({
  title: z.string().min(2).optional(),
  message: z.string().min(2).optional(),
  severity: z.enum(["info", "warning", "urgent"]).optional(),
  targetStoreId: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  active: z.boolean().optional(),
});

export const updateSaasPlanSchema = z.object({
  label: z.string().min(1).optional(),
  monthlyPrice: z.number().nonnegative("Narx 0 dan kam bo'lmasligi kerak"),
  maxUsers: z.number().int().min(0).max(1000),
  maxBranches: z.number().int().min(1).max(200).optional().default(3),
  description: z.string().optional().default(""),
  modules: z.array(z.string()).default([]),
});

export const createTicketSchema = z.object({
  category: z.enum(["Savol", "Xatolik", "Tarifni oshirish", "Taklif"]).optional().default("Savol"),
  subject: z.string().min(2, "Mavzu kamida 2 ta belgidan iborat bo'lishi kerak"),
  message: z.string().min(3, "Murojaat matni kiritilishi shart"),
});

export const updateTicketSchema = z.object({
  status: z.enum(["Kutilmoqda", "Jarayonda", "Hal qilindi"]).optional(),
  adminReply: z.string().optional(),
});

export const transferItemSchema = z.object({
  productId: z.string().min(1, "Tovar tanlanishi shart"),
  productName: z.string().optional(),
  sku: z.string().nullable().optional(),
  qty: z.coerce.number().positive("Ko'chirish miqdori musbat bo'lishi shart"),
});

export const createTransferSchema = z.object({
  id: z.string().optional(),
  date: z.string().optional(),
  fromBranch: z.string().trim().min(1, "Chiqish ombori tanlanishi shart"),
  toBranch: z.string().trim().min(1, "Qabul qiluvchi filial tanlanishi shart"),
  status: z.enum(["Kutilmoqda", "Tasdiqlangan"]).optional().default("Tasdiqlangan"),
  note: z.string().optional().default(""),
  items: z.array(transferItemSchema).min(1, "Kamida bitta tovar tanlanishi shart"),
});

export const returnItemSchema = z.object({
  productId: z.string().min(1, "Tovar tanlanishi shart"),
  qty: z.coerce.number().positive("Qaytariladigan miqdor musbat bo'lishi shart"),
});

export const createReturnSchema = z.object({
  id: z.string().optional(),
  saleId: z.string().min(1, "Sotuv tanlanishi shart"),
  branch: z.string().trim().min(1).optional(),
  date: z.string().optional(),
  paymentMethod: z
    .enum(["Naqd", "Karta", "O'tkazma", "Qarzdan chegirish"])
    .optional()
    .default("Naqd"),
  reason: z.string().optional().default(""),
  items: z.array(returnItemSchema).min(1, "Kamida bitta tovar qaytarilishi kerak"),
});

export const telegramConfigSchema = z.object({
  botToken: z.string().optional(),
  chatId: z.string().trim().optional().default(""),
  enabled: z.boolean().optional().default(false),
  dailyReportEnabled: z.boolean().optional().default(true),
  dailyReportHour: z.coerce.number().int().min(0).max(23).optional().default(21),
  alertOnSaleDelete: z.boolean().optional().default(true),
  alertOnReturn: z.boolean().optional().default(true),
  alertOnBigDiscount: z.boolean().optional().default(true),
  bigDiscountPercent: z.coerce.number().int().min(1).max(100).optional().default(15),
  alertOnProductDelete: z.boolean().optional().default(true),
  alertOnAnyDelete: z.boolean().optional().default(true),
  alertOnBranchActions: z.boolean().optional().default(true),
  alertOnOperations: z.boolean().optional().default(false),
  alertOnEverySale: z.boolean().optional().default(false),
});

export const stockCheckItemSchema = z.object({
  productId: z.string().min(1, "Tovar tanlanishi shart"),
  countedQty: z.coerce.number().min(0, "Sanalgan miqdor manfiy bo'lishi mumkin emas"),
  note: z.string().optional().default(""),
});

export const createStockCheckSchema = z.object({
  id: z.string().optional(),
  branch: z.string().trim().min(1, "Ombor/filial tanlanishi shart"),
  date: z.string().optional(),
  status: z.enum(["Qoralama", "Tasdiqlangan"]).optional().default("Tasdiqlangan"),
  note: z.string().optional().default(""),
  items: z.array(stockCheckItemSchema).min(1, "Kamida bitta tovar kiritilishi kerak"),
});

export const openShiftSchema = z.object({
  id: z.string().optional(),
  branch: z
    .string()
    .trim()
    .min(1, "Filial nomi kiritilishi shart")
    .optional()
    .default("Asosiy ombor"),
  openingCash: z.coerce
    .number()
    .min(0, "Boshlang'ich kassa manfiy bo'lishi mumkin emas")
    .optional()
    .default(0),
  note: z.string().optional().default(""),
});

export const closeShiftSchema = z.object({
  actualCash: z.coerce.number().min(0, "Haqiqiy naqd pul manfiy bo'lishi mumkin emas"),
  note: z.string().optional().default(""),
});

export const platformContactSchema = z.object({
  supportPhone: z.string().trim().max(60).optional().default(""),
  supportTelegram: z.string().trim().max(120).optional().default(""),
  workingHours: z.string().trim().max(120).optional().default(""),
  paymentCardNumber: z.string().trim().max(60).optional().default(""),
  paymentCardHolder: z.string().trim().max(120).optional().default(""),
  paymentBankName: z.string().trim().max(120).optional().default(""),
  paymentNote: z.string().trim().max(1000).optional().default(""),
});

export const demoRequestSchema = z.object({
  name: z.string().trim().min(2, "Ism kamida 2 ta belgidan iborat bo'lishi kerak").max(255),
  phone: z.string().trim().min(7, "Telefon raqam to'g'ri kiritilishi kerak").max(60),
  storeName: z.string().trim().max(255).optional().default(""),
  branchesCount: z.coerce.number().int().min(1).max(200).optional().default(1),
  plan: z.string().trim().max(50).optional().default("Pro"),
  note: z.string().trim().max(1000).optional().default(""),
});

export const updateDemoRequestSchema = z.object({
  status: z.enum(["Yangi", "Bog'lanildi", "Ulandi"]),
});
