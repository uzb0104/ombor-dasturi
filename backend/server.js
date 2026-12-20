import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

// Import local utilities and databases
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  isRedisConnected,
} from "./lib/db.js";
import { apiLimiter } from "./middleware/rateLimiter.js";

// Import router modules
import authRouter from "./routes/auth.js";
import productsRouter from "./routes/products.js";
import customersRouter from "./routes/customers.js";
import suppliersRouter from "./routes/suppliers.js";
import employeesRouter from "./routes/employees.js";
import expensesRouter from "./routes/expenses.js";
import debtsRouter from "./routes/debts.js";
import usersRouter from "./routes/users.js";
import auditRouter from "./routes/audit.js";
import constantsRouter from "./routes/constants.js";
import incomingRouter from "./routes/incoming.js";
import salesRouter from "./routes/sales.js";
import usedBatteriesRouter from "./routes/usedBatteries.js";
import settingsRouter from "./routes/settings.js";
import storesRouter from "./routes/stores.js";
import transfersRouter from "./routes/transfers.js";
import returnsRouter from "./routes/returns.js";
import telegramRouter from "./routes/telegram.js";
import stockChecksRouter from "./routes/stockChecks.js";
import shiftsRouter from "./routes/shifts.js";
import {
  ensurePlatformWebhookOnVercel,
  runDailyTelegramCron,
  startTelegramBotPoller,
} from "./lib/telegram.js";
import { ensureDemoStoreSeeded } from "./lib/demoStore.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// Vercel va reverse proxy ortida Haqiqiy mijoz IP sini aniqlash (express-rate-limit uchun)
app.set("trust proxy", 1);

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:3000",
  process.env.FRONTEND_URL,
].filter(Boolean);

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const hostname = new URL(origin).hostname;
    if (hostname === "vercel.app" || hostname.endsWith(".vercel.app")) return true;
  } catch {
    return false;
  }
  if (process.env.ALLOWED_ORIGINS) {
    const extraOrigins = process.env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
    if (extraOrigins.includes(origin)) return true;
  }
  return false;
}

const corsOptions = {
  origin: function (origin, callback) {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
  methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
    "X-Store-Id",
    "X-Branch",
  ],
};

// Telegram webhook so'rovlarini CORS va rate-limiter dan oldin xavfsiz qabul qilish
app.use("/api/telegram/webhook", (req, res, next) => {
  express.json({ limit: "5mb" })(req, res, (err) => {
    if (err) {
      console.warn("⚠️ Telegram webhook JSON parse xatosi:", err.message);
      req.body = {};
    }
    next();
  });
});

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json({ limit: "5mb" }));

// Umumiy rate limiting (Faza 1: Xavfsizlik)
app.use("/api", apiLimiter);

// Vercel muhitida istalgan API so'rovida 24/7 Telegram webhook ulanishini avtomatik tiklab turish
if (process.env.VERCEL && process.env.NODE_ENV !== "test") {
  app.use("/api", (req, _res, next) => {
    if (req.path !== "/telegram/webhook") {
      void ensurePlatformWebhookOnVercel(req).catch(() => undefined);
    }
    next();
  });
}

// ─────────────── SEEDING DEFAULT STORE, ADMIN & SUPERADMIN ───────────────
async function ensureDefaultAdmin() {
  if (process.env.SEED_DEFAULT_ADMIN !== "true") return;
  const defaultEmail = "admin@autoerp.uz";
  const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD;
  if (!defaultPassword) throw new Error("DEFAULT_ADMIN_PASSWORD .env faylda majburiy");
  const defaultPasswordHash = bcrypt.hashSync(defaultPassword, 10);

  const superEmail = (process.env.SUPERADMIN_EMAIL || "superadmin@autoerp.uz").trim().toLowerCase();
  const superPassword = process.env.SUPERADMIN_PASSWORD || defaultPassword;
  const superPasswordHash = bcrypt.hashSync(superPassword, 10);

  if (isSupabaseConfigured) {
    try {
      // 1. Default Store
      const { data: existingStore } = await supabaseClient
        .from("stores")
        .select("id")
        .eq("id", "store_default")
        .maybeSingle();
      if (!existingStore) {
        await supabaseClient.from("stores").insert([
          {
            id: "store_default",
            name: "Asosiy do'kon",
            owner_name: "Bosh admin",
            active: true,
            max_users: 50,
            plan: "Pro",
          },
        ]);
      }

      // 2. Default Store Admin
      const { data: existing } = await supabaseClient
        .from("app_users")
        .select("id")
        .eq("email", defaultEmail)
        .maybeSingle();

      if (!existing) {
        await supabaseClient.from("app_users").insert([
          {
            id: "u_admin",
            name: "Bosh admin",
            email: defaultEmail,
            password: defaultPasswordHash,
            role: "Admin",
            permissions: [],
            active: true,
            store_id: "store_default",
          },
        ]);
      }

      // 3. Default SuperAdmin
      const { data: existingSuper } = await supabaseClient
        .from("app_users")
        .select("id")
        .ilike("email", superEmail)
        .maybeSingle();
      if (!existingSuper) {
        await supabaseClient.from("app_users").insert([
          {
            id: "u_superadmin",
            name: "Super Admin",
            email: superEmail,
            password: superPasswordHash,
            role: "SuperAdmin",
            permissions: [],
            active: true,
            store_id: null,
          },
        ]);
      }
    } catch (err) {
      console.error("❌ Admin seed:", err.message);
    }
  } else {
    try {
      const db = readLocalDb();
      if (!db.stores) db.stores = [];
      if (!db.app_users) db.app_users = [];

      if (!db.stores.some((s) => s.id === "store_default")) {
        db.stores.push({
          id: "store_default",
          name: "Asosiy do'kon",
          ownerName: "Bosh admin",
          phone: "",
          address: "",
          active: true,
          maxUsers: 50,
          expiresAt: null,
          plan: "Pro",
          note: "",
          createdAt: "2026-01-01T00:00:00.000Z",
        });
      }

      if (!db.app_users.some((u) => u.email.toLowerCase() === defaultEmail.toLowerCase())) {
        db.app_users.push({
          id: "u_admin",
          name: "Bosh admin",
          email: defaultEmail,
          password: defaultPasswordHash,
          role: "Admin",
          permissions: [],
          active: true,
          storeId: "store_default",
        });
      }

      if (!db.app_users.some((u) => u.email.toLowerCase() === superEmail)) {
        db.app_users.push({
          id: "u_superadmin",
          name: "Super Admin",
          email: superEmail,
          password: superPasswordHash,
          role: "SuperAdmin",
          permissions: [],
          active: true,
          storeId: null,
        });
      }

      writeLocalDb(db);
    } catch (err) {
      console.error("❌ Mahalliy Admin seed xatosi:", err.message);
    }
  }
}

// ─────────────── HEALTH ENDPOINT ───────────────
app.get("/api/health", async (_req, res) => {
  res.json({
    ok: true,
    supabase: isSupabaseConfigured,
    redis: isRedisConnected,
    port: Number(PORT),
    mode: isSupabaseConfigured ? "supabase" : "local-json",
  });
});

// ─────────────── ROUTE MOUNTING ───────────────
app.use("/api/auth", authRouter);
app.use("/api/products", productsRouter);
app.use("/api/customers", customersRouter);
app.use("/api/suppliers", suppliersRouter);
app.use("/api/employees", employeesRouter);
app.use("/api/expenses", expensesRouter);
app.use("/api/debt-payments", debtsRouter);
app.use("/api/users", usersRouter);
app.use("/api/audit-logs", auditRouter);
app.use("/api", constantsRouter); // mount constant endpoints under root /api
app.use("/api/incoming", incomingRouter);
app.use("/api/sales", salesRouter);
app.use("/api/used-batteries", usedBatteriesRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/stores", storesRouter);
app.use("/api/transfers", transfersRouter);
app.use("/api/returns", returnsRouter);
app.use("/api/telegram", telegramRouter);
app.use("/api/stock-checks", stockChecksRouter);
app.use("/api/shifts", shiftsRouter);

// Global xatoliklarni ushlab, JSON va CORS bilan qaytarish
app.use((err, req, res, _next) => {
  console.error("Global API Error:", err);
  if (String(req?.originalUrl || req?.url || "").includes("/telegram/webhook")) {
    return res.status(200).json({ ok: true });
  }
  res.status(err.status || 500).json({ error: err.message || "Ichki server xatosi yuz berdi" });
});

// Serverni ishga tushirish (test va vercel serverless rejimida port tinglanmaydi)
if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  app.listen(PORT, async () => {
    console.log(`📡 AvtoStock backend server port ${PORT} da muvaffaqiyatli ishga tushdi!`);
    console.log(`🔗 API manzili: http://localhost:${PORT}`);
    console.log(`🩺 Health: http://localhost:${PORT}/api/health`);
    await ensureDefaultAdmin();
    await ensureDemoStoreSeeded().catch((err) => console.warn("⚠️ Demo seed xatosi:", err.message));
    startTelegramBotPoller();
    // Har 15 daqiqada Business do'konlar uchun kunlik Telegram hisobotini tekshirish
    setInterval(
      () => {
        void runDailyTelegramCron();
      },
      15 * 60 * 1000,
    );
    // Har 6 soatda Demo do'konni toza namuna holatiga qaytarish
    setInterval(
      () => {
        void ensureDemoStoreSeeded({ reset: true }).catch(() => undefined);
      },
      6 * 60 * 60 * 1000,
    );
  });
} else {
  // Serverless / test rejimida ham default admin foydalanuvchi mavjudligini ta'minlash
  await ensureDefaultAdmin().catch(() => undefined);
}

export default app;
