import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { getStoreById, isStoreExpired, DEFAULT_STORE_ID } from "../lib/tenant.js";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET .env faylda majburiy");
}

export function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) return res.status(401).json({ error: "Kirish taqiqlangan, token topilmadi" });

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) return res.status(403).json({ error: "Token yaroqsiz yoki muddati o'tgan" });
    req.user = user;

    if (user.role !== "SuperAdmin") {
      const storeId = user.storeId || DEFAULT_STORE_ID;
      try {
        const store = await getStoreById(storeId);
        if (!store) {
          return res.status(403).json({ error: "Do'kon topilmadi yoki o'chirilgan" });
        }
        if (!store.active) {
          return res.status(403).json({
            error: "Do'kon faoliyati vaqtincha to'xtatilgan. Administratorga murojaat qiling.",
          });
        }
        if (isStoreExpired(store)) {
          return res.status(403).json({
            error: "Do'kon obuna muddati tugagan. Administratorga murojaat qiling.",
          });
        }
        req.store = store;
      } catch {
        // Proceed if store lookup fails transiently
      }
    }

    next();
  });
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(403).json({ error: "Bu amal uchun ruxsat yetarli emas" });
    }
    if (req.user.role === "SuperAdmin" || roles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({ error: "Bu amal uchun ruxsat yetarli emas" });
  };
}

function matchesUserModulePermission(perms, required) {
  if (!Array.isArray(perms)) return false;
  const list = Array.isArray(required) ? required : [required];
  const hasScopedSales = perms.some((p) => typeof p === "string" && p.startsWith("/sales:"));
  return list.some((reqPerm) => {
    if (perms.includes(reqPerm)) return true;
    if (reqPerm === "/sales" && hasScopedSales) return true;
    if (typeof reqPerm === "string" && reqPerm.startsWith("/sales:") && !hasScopedSales) {
      return perms.includes("/sales");
    }
    return false;
  });
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (req.user?.role === "SuperAdmin") {
      return next();
    }
    const list = Array.isArray(permission) ? permission : [permission];
    if (Array.isArray(req.store?.allowedModules)) {
      const allowedByPlan = list.some((p) => {
        const planKey = typeof p === "string" && p.startsWith("/sales:") ? "/sales" : p;
        return req.store.allowedModules.includes(planKey);
      });
      if (!allowedByPlan) {
        return res.status(403).json({ error: "Bu bo'lim do'konning joriy tarifida yoqilmagan" });
      }
    }
    if (req.user?.role === "Admin" || matchesUserModulePermission(req.user?.permissions, list)) {
      return next();
    }
    return res.status(403).json({ error: "Bu amal uchun ruxsat yetarli emas" });
  };
}

export function hasSaasPermission(user, perm) {
  if (!user || user.role !== "SuperAdmin") return false;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  const hasScoped = perms.some((p) => typeof p === "string" && p.startsWith("saas:"));
  if (!hasScoped) return true;
  return perms.includes(perm);
}

export function requireSaasPermission(perm) {
  return (req, res, next) => {
    if (!hasSaasPermission(req.user, perm)) {
      return res.status(403).json({ error: "Bu SaaS bo'limi uchun ruxsat berilmagan" });
    }
    return next();
  };
}
