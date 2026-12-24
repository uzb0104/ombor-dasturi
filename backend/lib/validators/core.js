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
