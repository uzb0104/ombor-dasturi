import { z } from "zod";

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

const holidayConfigSchema = z.object({
  tickerEnabled: z.boolean().optional().default(false),
  tickerBadge: z.string().trim().max(32).optional().default(""),
  tickerSticker: z.string().trim().max(16).optional().default("❄️"),
  tickerTextUz: z.string().trim().max(320).optional().default(""),
  tickerTextRu: z.string().trim().max(320).optional().default(""),
  tickerLink: z.string().trim().max(260).optional().default(""),
  tickerTone: z.enum(["gold", "emerald", "blue", "rose", "amber"]).optional().default("emerald"),
  tickerSpeed: z.enum(["slow", "normal", "fast"]).optional().default("normal"),
  effect: z
    .enum(["none", "snow", "petals", "confetti", "stars", "hearts"])
    .optional()
    .default("snow"),
  effectDensity: z.enum(["light", "medium"]).optional().default("light"),
  scope: z.enum(["public", "all"]).optional().default("all"),
});

export const platformContactSchema = z.object({
  supportPhone: z.string().trim().max(60).optional(),
  supportTelegram: z.string().trim().max(120).optional(),
  workingHours: z.string().trim().max(120).optional(),
  paymentCardNumber: z.string().trim().max(60).optional(),
  paymentCardHolder: z.string().trim().max(120).optional(),
  paymentBankName: z.string().trim().max(120).optional(),
  paymentNote: z.string().trim().max(1000).optional(),
  holidayConfig: holidayConfigSchema.optional(),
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
