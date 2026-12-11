import { z } from "zod";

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
  image: z.string().nullable().optional(),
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
  hireDate: z
    .string()
    .optional()
    .default(() => new Date().toISOString().split("T")[0]),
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
  paymentType: z.enum(["Naqd", "Karta", "Qarz", "O'tkazma"]),
  total: z.number().nonnegative("Jami summa 0 dan kam bo'lmasligi kerak"),
  profit: z.number().default(0),
  paid: z.number().nonnegative().optional().default(0),
  items: z.array(saleItemSchema).min(1, "Kamida bitta tovar sotilishi kerak"),
});

export const expenseSchema = z.object({
  id: z.string().optional(),
  date: z
    .string()
    .optional()
    .default(() => new Date().toISOString().split("T")[0]),
  category: z.string().min(1, "Kategoriya kiritilishi shart"),
  amount: z.number().positive("Xarajat miqdori musbat bo'lishi shart"),
  note: z.string().optional().default(""),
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
});

export const settingsSchema = z.object({
  usdRate: z.number().positive("Dollar kursi musbat bo'lishi shart").optional(),
  usdRateMode: z.enum(["manual", "cbu"]).optional(),
  cbuRate: z.number().positive().nullable().optional(),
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
  expiresAt: z.string().nullable().optional(),
  plan: z.string().optional().default("Start"),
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
  expiresAt: z.string().nullable().optional(),
  plan: z.string().optional(),
  allowedModules: z.array(z.string()).nullable().optional(),
  note: z.string().optional(),
});

export const updateStoreUserSchema = z
  .object({
    password: z.string().min(4, "Parol kamida 4 ta belgidan iborat bo'lishi kerak").optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => v.password !== undefined || v.active !== undefined, {
    message: "Parol yoki faollik holati yuborilishi shart",
  });

export const createSaasPaymentSchema = z.object({
  amount: z.number().positive("To'lov summasi musbat bo'lishi kerak"),
  months: z.number().int().min(0).max(120).optional().default(1),
  plan: z.string().optional(),
  paymentMethod: z.enum(["Naqd", "Karta", "O'tkazma"]).optional().default("Naqd"),
  paidAt: z.string().optional(),
  note: z.string().optional().default(""),
  extendSubscription: z.boolean().optional().default(true),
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
