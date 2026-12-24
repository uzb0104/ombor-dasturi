import { z } from "zod";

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
