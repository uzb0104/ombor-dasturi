import bcrypt from "bcryptjs";
import {
  clearCached,
  isSupabaseConfigured,
  readLocalDb,
  supabaseClient,
  writeLocalDb,
} from "./db.js";
import { safeSupabaseInsertWithBranch } from "./branchDb.js";
import {
  toDbCustomer,
  toDbEmployee,
  toDbIncoming,
  toDbProduct,
  toDbSale,
  toDbSupplier,
} from "./mappers.js";
import {
  belongsToStore,
  clearStoreMetaCache,
  setLocalStoreConstants,
  storeCacheKey,
  toDbStore,
} from "./tenant.js";
import { safeSupabaseProductUpsert } from "../services/productService.js";
import { isReceiptColMissing } from "../routes/settings.js";
import {
  buildDemoFixtures,
  DEMO_BRANCHES,
  DEMO_BRANDS,
  DEMO_CATEGORIES,
  DEMO_RECEIPT_TEMPLATE,
} from "./demoSeedData.js";

export const DEMO_STORE_ID = "store_demo_zapzap";
export const DEMO_USER_ID = "u_demo_admin";
export const DEMO_EMAIL = "demo123";
export const DEMO_PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD || "demo123";

let pendingSeedPromise = null;

export function isDemoStore(storeId) {
  return storeId === DEMO_STORE_ID;
}

export function isDemoProtectedUser(userId, email) {
  return (
    userId === DEMO_USER_ID ||
    String(email || "")
      .trim()
      .toLowerCase() === DEMO_EMAIL
  );
}

async function clearDemoCaches() {
  await Promise.all([
    clearStoreMetaCache(DEMO_STORE_ID),
    clearCached(storeCacheKey(DEMO_STORE_ID, "products")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "customers")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "suppliers")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "employees")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "sales")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "incoming")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "expenses")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "settings")),
    clearCached(storeCacheKey(DEMO_STORE_ID, "users")),
  ]);
}

async function upsertDemoSupabaseSettings(reset) {
  const settingsPayload = {
    id: DEMO_STORE_ID,
    store_id: DEMO_STORE_ID,
    usd_rate: 12835,
    usd_rate_mode: "cbu",
    cbu_rate: 12835,
    receipt_template: DEMO_RECEIPT_TEMPLATE,
    updated_at: new Date().toISOString(),
  };
  try {
    if (!reset) {
      const { data: existingSettings } = await supabaseClient
        .from("app_settings")
        .select("*")
        .eq("id", DEMO_STORE_ID)
        .maybeSingle();
      if (existingSettings?.receipt_template) return;
    }
    const { error } = await supabaseClient
      .from("app_settings")
      .upsert([settingsPayload], { onConflict: "id" });
    if (error && isReceiptColMissing(error)) {
      const fallback = { ...settingsPayload };
      delete fallback.receipt_template;
      await supabaseClient.from("app_settings").upsert([fallback], { onConflict: "id" });
    }
  } catch {
    // app_settings jadvali hali yaratilmagan bo'lishi mumkin
  }
}

async function seedDemoSupabase(storeObj, passwordHash, fixtures, reset) {
  const { data: existingStore } = await supabaseClient
    .from("stores")
    .select("id, active")
    .eq("id", DEMO_STORE_ID)
    .maybeSingle();

  if (!existingStore) {
    await supabaseClient.from("stores").insert([toDbStore(storeObj)]);
  } else if (!existingStore.active) {
    await supabaseClient
      .from("stores")
      .update({ active: true, expires_at: null })
      .eq("id", DEMO_STORE_ID);
  }

  const { data: existingUser } = await supabaseClient
    .from("app_users")
    .select("id")
    .eq("id", DEMO_USER_ID)
    .maybeSingle();

  if (!existingUser) {
    await supabaseClient.from("app_users").insert([
      {
        id: DEMO_USER_ID,
        name: "Demo Admin",
        email: DEMO_EMAIL,
        password: passwordHash,
        role: "Admin",
        permissions: [],
        active: true,
        store_id: DEMO_STORE_ID,
      },
    ]);
  } else {
    await supabaseClient
      .from("app_users")
      .update({
        email: DEMO_EMAIL,
        active: true,
        password: passwordHash,
        store_id: DEMO_STORE_ID,
      })
      .eq("id", DEMO_USER_ID);
  }

  const { count: existingProdCount } = await supabaseClient
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("store_id", DEMO_STORE_ID);

  if ((existingProdCount || 0) > 0 && !reset) {
    await upsertDemoSupabaseSettings(false);
    await clearCached(storeCacheKey(DEMO_STORE_ID, "settings"));
    return { seeded: false, storeId: DEMO_STORE_ID };
  }

  if (reset) {
    const { data: oldSales } = await supabaseClient
      .from("sales")
      .select("id")
      .eq("store_id", DEMO_STORE_ID);
    const oldSaleIds = (oldSales || []).map((s) => s.id);
    if (oldSaleIds.length > 0) {
      await supabaseClient.from("sale_items").delete().in("sale_id", oldSaleIds);
    }
    for (const tbl of [
      "sale_returns",
      "stock_transfers",
      "stock_checks",
      "cash_shifts",
      "sales",
      "expenses",
      "incoming",
      "debt_payments",
      "customers",
      "suppliers",
      "employees",
      "products",
    ]) {
      try {
        await supabaseClient.from(tbl).delete().eq("store_id", DEMO_STORE_ID);
      } catch {
        // jadval hali yaratilmagan bo'lishi mumkin
      }
    }
  }

  const constantRows = [
    ["categories", DEMO_CATEGORIES],
    ["vehicle_brands", DEMO_BRANDS],
    ["branches", DEMO_BRANCHES],
  ];
  for (const [table, names] of constantRows) {
    for (const name of names) {
      await supabaseClient
        .from(table)
        .upsert([{ name, store_id: DEMO_STORE_ID }], { onConflict: "store_id,name" })
        .then(() => undefined)
        .catch(() => undefined);
    }
  }

  for (const sup of fixtures.suppliers) {
    await supabaseClient
      .from("suppliers")
      .upsert([{ ...toDbSupplier(sup), store_id: DEMO_STORE_ID }]);
  }
  for (const emp of fixtures.employees) {
    await supabaseClient
      .from("employees")
      .upsert([{ ...toDbEmployee(emp), store_id: DEMO_STORE_ID }]);
  }
  for (const cust of fixtures.customers) {
    await safeSupabaseInsertWithBranch("customers", {
      ...toDbCustomer(cust),
      store_id: DEMO_STORE_ID,
    }).catch(() => undefined);
  }
  for (const prd of fixtures.products) {
    await safeSupabaseProductUpsert("insert", null, {
      ...toDbProduct(prd),
      store_id: DEMO_STORE_ID,
    });
  }
  for (const sale of fixtures.sales) {
    const { items, ...meta } = sale;
    await safeSupabaseInsertWithBranch("sales", {
      ...toDbSale(meta),
      store_id: DEMO_STORE_ID,
    });
    if (items.length > 0) {
      await supabaseClient.from("sale_items").insert(
        items.map((it) => ({
          sale_id: sale.id,
          product_id: it.productId,
          product_name: it.productName,
          qty: it.qty,
          price: it.price,
          buy_price: it.buyPrice,
        })),
      );
    }
  }
  for (const exp of fixtures.expenses) {
    await safeSupabaseInsertWithBranch("expenses", {
      ...exp,
      store_id: DEMO_STORE_ID,
    }).catch(() => undefined);
  }
  for (const inc of fixtures.incoming) {
    await safeSupabaseInsertWithBranch("incoming", {
      ...toDbIncoming(inc),
      store_id: DEMO_STORE_ID,
    }).catch(() => undefined);
  }

  await upsertDemoSupabaseSettings(true);
  await clearDemoCaches();
  return { seeded: true, storeId: DEMO_STORE_ID };
}

async function seedDemoLocal(storeObj, passwordHash, fixtures, reset) {
  const db = readLocalDb();
  db.stores = db.stores || [];
  db.app_users = db.app_users || [];

  if (!db.stores.some((s) => s.id === DEMO_STORE_ID)) {
    db.stores.push(storeObj);
  }
  const existingUserIdx = db.app_users.findIndex((u) => u.id === DEMO_USER_ID);
  const demoUserObj = {
    id: DEMO_USER_ID,
    name: "Demo Admin",
    email: DEMO_EMAIL,
    password: passwordHash,
    role: "Admin",
    permissions: [],
    active: true,
    storeId: DEMO_STORE_ID,
  };
  if (existingUserIdx === -1) {
    db.app_users.push(demoUserObj);
  } else {
    db.app_users[existingUserIdx] = { ...db.app_users[existingUserIdx], ...demoUserObj };
  }

  setLocalStoreConstants(db, "categories", DEMO_STORE_ID, DEMO_CATEGORIES);
  setLocalStoreConstants(db, "vehicle_brands", DEMO_STORE_ID, DEMO_BRANDS);
  setLocalStoreConstants(db, "branches", DEMO_STORE_ID, DEMO_BRANCHES);

  const hasDemoProducts = (db.products || []).some((p) => belongsToStore(p, DEMO_STORE_ID));
  if (!hasDemoProducts || reset) {
    for (const key of [
      "products",
      "customers",
      "suppliers",
      "employees",
      "sales",
      "expenses",
      "incoming",
      "debt_payments",
      "sale_returns",
      "stock_transfers",
      "stock_checks",
      "cash_shifts",
    ]) {
      db[key] = (db[key] || []).filter((r) => !belongsToStore(r, DEMO_STORE_ID));
    }

    const tag = (arr) => arr.map((r) => ({ ...r, storeId: DEMO_STORE_ID }));
    db.suppliers.push(...tag(fixtures.suppliers));
    db.customers.push(...tag(fixtures.customers));
    db.employees.push(...tag(fixtures.employees));
    db.products.push(...tag(fixtures.products));
    db.sales.push(...tag(fixtures.sales));
    db.incoming.push(...tag(fixtures.incoming));
    db.expenses.push(...tag(fixtures.expenses));
  }

  db.store_settings = db.store_settings || {};
  if (reset || !db.store_settings[DEMO_STORE_ID]?.receiptTemplate) {
    db.store_settings[DEMO_STORE_ID] = {
      usdRate: 12835,
      usdRateMode: "cbu",
      cbuRate: 12835,
      receiptTemplate: { ...DEMO_RECEIPT_TEMPLATE },
    };
  }

  writeLocalDb(db);
  await clearDemoCaches();
  return { seeded: !hasDemoProducts || reset, storeId: DEMO_STORE_ID };
}

async function runSeedDemoStore(reset) {
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const storeObj = {
    id: DEMO_STORE_ID,
    name: "Demo Avto Zapchast",
    ownerName: "Demo Foydalanuvchi",
    phone: "+998 90 000 00 00",
    address: "Toshkent, Sergeli",
    active: true,
    maxUsers: 5,
    maxBranches: 3,
    expiresAt: null,
    plan: "Pro",
    allowedModules: null,
    note: "Saytdan kiruvchilar uchun umumiy jonli demo do'kon",
    createdAt: new Date().toISOString(),
  };

  const fixtures = buildDemoFixtures();
  if (isSupabaseConfigured) {
    return seedDemoSupabase(storeObj, passwordHash, fixtures, reset);
  }
  return seedDemoLocal(storeObj, passwordHash, fixtures, reset);
}

export async function ensureDemoStoreSeeded({ reset = false } = {}) {
  if (!reset && pendingSeedPromise) {
    return pendingSeedPromise;
  }
  const task = runSeedDemoStore(reset).finally(() => {
    if (!reset) pendingSeedPromise = null;
  });
  if (!reset) pendingSeedPromise = task;
  return task;
}
