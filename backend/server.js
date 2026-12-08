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

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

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
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json());

// Umumiy rate limiting (Faza 1: Xavfsizlik)
app.use("/api", apiLimiter);

// ─────────────── SEEDING DEFAULT ADMIN ───────────────
async function ensureDefaultAdmin() {
  if (process.env.SEED_DEFAULT_ADMIN !== "true") return;
  const defaultEmail = "admin@autoerp.uz";
  const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD;
  if (!defaultPassword) throw new Error("DEFAULT_ADMIN_PASSWORD .env faylda majburiy");
  const defaultPasswordHash = bcrypt.hashSync(defaultPassword, 10);

  if (isSupabaseConfigured) {
    try {
      const { data: existing } = await supabaseClient
        .from("app_users")
        .select("id")
        .eq("email", defaultEmail)
        .maybeSingle();

      if (existing) {
        console.log("✅ Admin foydalanuvchi Supabase da mavjud");
        return;
      }

      const { error } = await supabaseClient.from("app_users").insert([
        {
          id: "u_admin",
          name: "Bosh admin",
          email: defaultEmail,
          password: defaultPasswordHash,
          role: "Admin",
          permissions: [],
          active: true,
        },
      ]);

      if (error) {
        console.error("❌ Admin seed xatosi:", error.message);
        return;
      }
      console.log("✅ Bosh admin Supabase ga qo'shildi (admin@autoerp.uz / admin123)");
    } catch (err) {
      console.error("❌ Admin seed:", err.message);
    }
  } else {
    try {
      const db = readLocalDb();
      if (!db.app_users) db.app_users = [];

      const existing = db.app_users.find(
        (u) => u.email.toLowerCase() === defaultEmail.toLowerCase(),
      );
      if (existing) {
        console.log("✅ Admin foydalanuvchi Mahalliy DB da mavjud");
        return;
      }

      db.app_users.push({
        id: "u_admin",
        name: "Bosh admin",
        email: defaultEmail,
        password: defaultPasswordHash,
        role: "Admin",
        permissions: [],
        active: true,
      });
      writeLocalDb(db);
      console.log("✅ Bosh admin Mahalliy DB ga qo'shildi (admin@autoerp.uz / admin123)");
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

// Global xatoliklarni ushlab, JSON va CORS bilan qaytarish
app.use((err, _req, res, _next) => {
  console.error("Global API Error:", err);
  res.status(err.status || 500).json({ error: err.message || "Ichki server xatosi yuz berdi" });
});

// Serverni ishga tushirish (test va vercel serverless rejimida port tinglanmaydi)
if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  app.listen(PORT, async () => {
    console.log(`📡 AutoERP Pro backend server port ${PORT} da muvaffaqiyatli ishga tushdi!`);
    console.log(`🔗 API manzili: http://localhost:${PORT}`);
    console.log(`🩺 Health: http://localhost:${PORT}/api/health`);
    await ensureDefaultAdmin();
  });
} else {
  // Serverless / test rejimida ham default admin foydalanuvchi mavjudligini ta'minlash
  await ensureDefaultAdmin().catch(() => undefined);
}

export default app;
