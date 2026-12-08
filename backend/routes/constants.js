import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  getCached,
  setCached,
} from "../lib/db.js";
import {
  DEFAULT_STORE_BRANCHES,
  DEFAULT_STORE_CATEGORIES,
  getLocalStoreConstants,
  getStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { authenticateToken } from "../middleware/auth.js";
import categoriesRouter from "./categories.js";
import incomingCategoriesRouter from "./incomingCategories.js";
import vehicleBrandsRouter from "./vehicleBrands.js";
import branchesRouter from "./branches.js";

const router = express.Router();

// Mount modular sub-routers
router.use("/categories", categoriesRouter);
router.use("/incoming-categories", incomingCategoriesRouter);
router.use("/vehicle-brands", vehicleBrandsRouter);
router.use("/branches", branchesRouter);

// ─────────────── CONSTANTS OVERALL ───────────────
router.get("/constants", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "constants");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const [{ data: cats }, { data: brands }, { data: branches }] = await Promise.all([
        supabaseClient
          .from("categories")
          .select("name")
          .eq("store_id", storeId)
          .order("name", { ascending: true }),
        supabaseClient
          .from("vehicle_brands")
          .select("name")
          .eq("store_id", storeId)
          .order("name", { ascending: true }),
        supabaseClient
          .from("branches")
          .select("name")
          .eq("store_id", storeId)
          .order("name", { ascending: true }),
      ]);

      const resData = {
        categories: (cats || [])
          .map((c) => c.name)
          .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
        vehicleBrands: (brands || [])
          .map((b) => b.name)
          .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
        branches: (branches || [])
          .map((br) => br.name)
          .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
      };
      await setCached(cacheKey, resData);
      res.json(resData);
    } else {
      const db = readLocalDb();
      const cats = getLocalStoreConstants(db, "categories", storeId, DEFAULT_STORE_CATEGORIES);
      const brands = getLocalStoreConstants(db, "vehicle_brands", storeId, []);
      const brs = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      const resData = {
        categories: cats.slice().sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
        vehicleBrands: brands
          .slice()
          .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
        branches: brs.slice().sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
      };
      await setCached(cacheKey, resData);
      res.json(resData);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
