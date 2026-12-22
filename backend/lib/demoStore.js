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
import { DEFAULT_RECEIPT_TEMPLATE, isReceiptColMissing } from "../routes/settings.js";

export const DEMO_STORE_ID = "store_demo_zapzap";
export const DEMO_USER_ID = "u_demo_admin";
export const DEMO_EMAIL = "demo@avtostock.uz";
export const DEMO_PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD || "demo123";

const DEMO_BRANCHES = ["Asosiy ombor", "Sergeli filiali"];
const DEMO_CATEGORIES = [
  "Akkumulyator",
  "Dvigatel",
  "Tormoz tizimi",
  "Shinalar (Balon)",
  "Filtrlar",
  "Elektronika",
];
const DEMO_BRANDS = [
  "Chevrolet Cobalt",
  "Chevrolet Gentra",
  "Chevrolet Nexia 3",
  "Chevrolet Damas",
  "Chevrolet Onix",
  "Universal",
];

const DEMO_RECEIPT_TEMPLATE = {
  ...DEFAULT_RECEIPT_TEMPLATE,
  headerTitle: "Demo Avto Zapchast",
  headerSubtitle: "Original avto ehtiyot qismlar va akkumulyatorlar",
  address: "Toshkent, Sergeli mashina bozori",
  phone: "+998 90 000 00 00",
  socialText: "Telegram: @avtostock_bot | Instagram: @avtostock.uz",
  showQrCode: true,
  qrText: "https://avtostock.vercel.app",
  qrLabel: "AvtoStock · Chekni tekshirish",
  qrSize: "md",
  bodyFontSize: 11,
  numberFontSize: 12,
  numbersBold: true,
};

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

function buildDemoFixtures() {
  const now = Date.now();
  const isoAt = (hoursAgo) => new Date(now - hoursAgo * 3600 * 1000).toISOString();

  const suppliers = [
    {
      id: "demo_sup_1",
      name: "Sergeli Avto Optom",
      phone: "+998 90 311 22 00",
      address: "Toshkent, Sergeli mashina bozori",
      debt: 1200000,
      deliveredProduct: "Tormoz kolodka va filtrlar",
      deliveredQuantity: 120,
    },
    {
      id: "demo_sup_2",
      name: "Varta Rasmiy Diler",
      phone: "+998 93 505 44 11",
      address: "Toshkent, Chilonzor",
      debt: 0,
      deliveredProduct: "Akkumulyatorlar",
      deliveredQuantity: 45,
    },
  ];

  const customers = [
    {
      id: "demo_cust_1",
      name: "Alisher Karimov",
      phone: "+998 90 123 45 67",
      address: "Sergeli 4-mavze",
      vehicle: "Chevrolet Cobalt",
      totalPurchases: 1450000,
      debt: 350000,
      branch: "Asosiy ombor",
    },
    {
      id: "demo_cust_2",
      name: "Sardorbek Tursunov",
      phone: "+998 91 777 88 99",
      address: "Chilonzor 9-kvartal",
      vehicle: "Chevrolet Gentra",
      totalPurchases: 890000,
      debt: 0,
      branch: "Asosiy ombor",
    },
    {
      id: "demo_cust_3",
      name: "Jasur Rahimov (Usta)",
      phone: "+998 99 444 55 66",
      address: "Yunusobod avtoservis",
      vehicle: "Chevrolet Nexia 3",
      totalPurchases: 2150000,
      debt: 220000,
      branch: "Sergeli filiali",
    },
    {
      id: "demo_cust_4",
      name: "Dilshod Ubaydullayev",
      phone: "+998 97 333 12 34",
      address: "Mirzo Ulug'bek",
      vehicle: "Chevrolet Onix",
      totalPurchases: 560000,
      debt: 0,
      branch: "Asosiy ombor",
    },
  ];

  const employees = [
    {
      id: "demo_emp_1",
      name: "Abbosbek (Boshqaruvchi)",
      phone: "+998 90 100 01 01",
      role: "Admin",
      salary: 6500000,
      advance: 0,
      hireDate: "2026-01-15",
      status: "Faol",
      paymentHistory: [],
    },
    {
      id: "demo_emp_2",
      name: "Azizbek (Kassir)",
      phone: "+998 90 200 02 02",
      role: "Sotuvchi",
      salary: 4000000,
      advance: 500000,
      hireDate: "2026-03-01",
      status: "Faol",
      paymentHistory: [],
    },
    {
      id: "demo_emp_3",
      name: "Shoxrux (Omborchi)",
      phone: "+998 90 300 03 03",
      role: "Omborchi",
      salary: 3500000,
      advance: 0,
      hireDate: "2026-04-10",
      status: "Faol",
      paymentHistory: [],
    },
  ];

  const products = [
    {
      id: "demo_prd_1",
      name: "Cobalt old tormoz kolodka (Hi-Q)",
      sku: "SP-1402",
      barcode: "4780010010011",
      vehicle: "Chevrolet Cobalt",
      category: "Tormoz tizimi",
      supplierId: "demo_sup_1",
      buyPrice: 135000,
      sellPrice: 185000,
      currency: "UZS",
      quantity: 24,
      minQty: 5,
      branchStock: { "Asosiy ombor": 16, "Sergeli filiali": 8 },
    },
    {
      id: "demo_prd_2",
      name: "Gentra moy filtri (Original GM)",
      sku: "GM-9698",
      barcode: "4780010010028",
      vehicle: "Chevrolet Gentra",
      category: "Filtrlar",
      supplierId: "demo_sup_1",
      buyPrice: 38000,
      sellPrice: 60000,
      currency: "UZS",
      quantity: 42,
      minQty: 10,
      branchStock: { "Asosiy ombor": 30, "Sergeli filiali": 12 },
    },
    {
      id: "demo_prd_3",
      name: "Varta Blue Dynamic 60Ah 12V",
      sku: "VR-60AH",
      barcode: "4780010010035",
      vehicle: "Universal",
      category: "Akkumulyator",
      supplierId: "demo_sup_2",
      buyPrice: 780000,
      sellPrice: 950000,
      currency: "UZS",
      quantity: 9,
      minQty: 3,
      attributes: { amperage: "60", voltage: "12V", unitBrand: "Varta" },
      branchStock: { "Asosiy ombor": 6, "Sergeli filiali": 3 },
    },
    {
      id: "demo_prd_4",
      name: "Nexia 3 havo filtri",
      sku: "NX-3011",
      barcode: "4780010010042",
      vehicle: "Chevrolet Nexia 3",
      category: "Filtrlar",
      supplierId: "demo_sup_1",
      buyPrice: 28000,
      sellPrice: 45000,
      currency: "UZS",
      quantity: 31,
      minQty: 8,
      branchStock: { "Asosiy ombor": 21, "Sergeli filiali": 10 },
    },
    {
      id: "demo_prd_5",
      name: "Cobalt old amortizator (gaz-moy)",
      sku: "CB-5510",
      barcode: "4780010010059",
      vehicle: "Chevrolet Cobalt",
      category: "Dvigatel",
      supplierId: "demo_sup_1",
      buyPrice: 310000,
      sellPrice: 420000,
      currency: "UZS",
      quantity: 8,
      minQty: 4,
      branchStock: { "Asosiy ombor": 5, "Sergeli filiali": 3 },
    },
    {
      id: "demo_prd_6",
      name: "Damas karzinka + disk komplekt",
      sku: "DM-2204",
      barcode: "4780010010066",
      vehicle: "Chevrolet Damas",
      category: "Dvigatel",
      supplierId: "demo_sup_1",
      buyPrice: 360000,
      sellPrice: 480000,
      currency: "UZS",
      quantity: 6,
      minQty: 2,
      branchStock: { "Asosiy ombor": 4, "Sergeli filiali": 2 },
    },
    {
      id: "demo_prd_7",
      name: "Charmhoo Yozgi Shina 195/65 R15",
      sku: "SH-19565",
      barcode: "4780010010073",
      vehicle: "Chevrolet Gentra",
      category: "Shinalar (Balon)",
      supplierId: "demo_sup_1",
      buyPrice: 460000,
      sellPrice: 580000,
      currency: "UZS",
      quantity: 16,
      minQty: 4,
      attributes: { tireSize: "195/65 R15", tireSeason: "Yozgi", unitBrand: "Charmhoo" },
      branchStock: { "Asosiy ombor": 12, "Sergeli filiali": 4 },
    },
    {
      id: "demo_prd_8",
      name: "Onix Iridium svecha komplekt (4 dona)",
      sku: "OX-7741",
      barcode: "4780010010080",
      vehicle: "Chevrolet Onix",
      category: "Elektronika",
      supplierId: "demo_sup_1",
      buyPrice: 195000,
      sellPrice: 280000,
      currency: "UZS",
      quantity: 14,
      minQty: 4,
      branchStock: { "Asosiy ombor": 10, "Sergeli filiali": 4 },
    },
    {
      id: "demo_prd_9",
      name: "LED Fara H7 Ultra Bright (juft)",
      sku: "LD-0077",
      barcode: "4780010010097",
      vehicle: "Universal",
      category: "Elektronika",
      supplierId: "demo_sup_1",
      buyPrice: 140000,
      sellPrice: 220000,
      currency: "UZS",
      quantity: 3,
      minQty: 5,
      branchStock: { "Asosiy ombor": 2, "Sergeli filiali": 1 },
    },
    {
      id: "demo_prd_10",
      name: "Cobalt generator remeni (Gates)",
      sku: "GT-6PK",
      barcode: "4780010010103",
      vehicle: "Chevrolet Cobalt",
      category: "Dvigatel",
      supplierId: "demo_sup_1",
      buyPrice: 85000,
      sellPrice: 130000,
      currency: "UZS",
      quantity: 2,
      minQty: 4,
      branchStock: { "Asosiy ombor": 2 },
    },
  ];

  const sales = [
    {
      id: "demo_sale_1",
      date: isoAt(1),
      customerId: "demo_cust_2",
      sellerId: "demo_emp_2",
      vehicle: "Chevrolet Gentra",
      items: [
        {
          productId: "demo_prd_2",
          productName: "Gentra moy filtri (Original GM)",
          qty: 2,
          price: 60000,
          buyPrice: 38000,
        },
        {
          productId: "demo_prd_7",
          productName: "Charmhoo Yozgi Shina 195/65 R15",
          qty: 1,
          price: 580000,
          buyPrice: 460000,
        },
      ],
      discount: 20000,
      paymentType: "Naqd",
      total: 680000,
      profit: 144000,
      paid: 680000,
      branch: "Asosiy ombor",
    },
    {
      id: "demo_sale_2",
      date: isoAt(3),
      customerId: "demo_cust_1",
      sellerId: "demo_emp_2",
      vehicle: "Chevrolet Cobalt",
      items: [
        {
          productId: "demo_prd_1",
          productName: "Cobalt old tormoz kolodka (Hi-Q)",
          qty: 2,
          price: 185000,
          buyPrice: 135000,
        },
        {
          productId: "demo_prd_5",
          productName: "Cobalt old amortizator (gaz-moy)",
          qty: 1,
          price: 420000,
          buyPrice: 310000,
        },
      ],
      discount: 0,
      paymentType: "Qarz",
      total: 790000,
      profit: 210000,
      paid: 440000,
      branch: "Asosiy ombor",
    },
    {
      id: "demo_sale_3",
      date: isoAt(5),
      customerId: "demo_cust_4",
      sellerId: "demo_emp_2",
      vehicle: "Chevrolet Onix",
      items: [
        {
          productId: "demo_prd_8",
          productName: "Onix Iridium svecha komplekt (4 dona)",
          qty: 2,
          price: 280000,
          buyPrice: 195000,
        },
      ],
      discount: 0,
      paymentType: "Karta",
      total: 560000,
      profit: 170000,
      paid: 560000,
      branch: "Asosiy ombor",
    },
    {
      id: "demo_sale_4",
      date: isoAt(26),
      customerId: "demo_cust_3",
      sellerId: "demo_emp_2",
      vehicle: "Chevrolet Nexia 3",
      items: [
        {
          productId: "demo_prd_3",
          productName: "Varta Blue Dynamic 60Ah 12V",
          qty: 1,
          price: 950000,
          buyPrice: 780000,
        },
        {
          productId: "demo_prd_4",
          productName: "Nexia 3 havo filtri",
          qty: 3,
          price: 45000,
          buyPrice: 28000,
        },
      ],
      discount: 0,
      paymentType: "O'tkazma",
      total: 1085000,
      profit: 221000,
      paid: 1085000,
      branch: "Sergeli filiali",
    },
    {
      id: "demo_sale_5",
      date: isoAt(72),
      customerId: "demo_cust_1",
      sellerId: "demo_emp_2",
      vehicle: "Chevrolet Damas",
      items: [
        {
          productId: "demo_prd_6",
          productName: "Damas karzinka + disk komplekt",
          qty: 1,
          price: 480000,
          buyPrice: 360000,
        },
      ],
      discount: 10000,
      paymentType: "Naqd",
      total: 470000,
      profit: 110000,
      paid: 470000,
      branch: "Sergeli filiali",
    },
    {
      id: "demo_sale_6",
      date: isoAt(120),
      customerId: "demo_cust_4",
      sellerId: "demo_emp_1",
      vehicle: "Chevrolet Cobalt",
      items: [
        {
          productId: "demo_prd_9",
          productName: "LED Fara H7 Ultra Bright (juft)",
          qty: 2,
          price: 220000,
          buyPrice: 140000,
        },
        {
          productId: "demo_prd_10",
          productName: "Cobalt generator remeni (Gates)",
          qty: 2,
          price: 130000,
          buyPrice: 85000,
        },
      ],
      discount: 0,
      paymentType: "Karta",
      total: 700000,
      profit: 250000,
      paid: 700000,
      branch: "Asosiy ombor",
    },
  ];

  const incoming = [
    {
      id: "demo_inc_1",
      date: isoAt(36),
      supplierId: "demo_sup_1",
      productId: "demo_prd_1",
      qty: 16,
      buyPrice: 135000,
      currency: "UZS",
      invoice: "PRM-2026-01",
      region: "Sergeli",
      status: "applied",
      branch: "Asosiy ombor",
    },
    {
      id: "demo_inc_2",
      date: isoAt(60),
      supplierId: "demo_sup_2",
      productId: "demo_prd_3",
      qty: 6,
      buyPrice: 780000,
      currency: "UZS",
      invoice: "VRT-2026-04",
      region: "Chilonzor",
      status: "applied",
      branch: "Asosiy ombor",
    },
    {
      id: "demo_inc_3",
      date: isoAt(96),
      supplierId: "demo_sup_1",
      productId: "demo_prd_7",
      qty: 8,
      buyPrice: 460000,
      currency: "UZS",
      invoice: "PRM-2026-07",
      region: "Sergeli",
      status: "applied",
      branch: "Sergeli filiali",
    },
  ];

  const expenses = [
    {
      id: "demo_exp_1",
      date: isoAt(4).slice(0, 10),
      category: "Tushlik va choy",
      amount: 95000,
      note: "Kassa va ombor xodimlari uchun",
      branch: "Asosiy ombor",
    },
    {
      id: "demo_exp_2",
      date: isoAt(28).slice(0, 10),
      category: "Transport / Yetkazish",
      amount: 140000,
      note: "Sergeli filialiga tovar yetkazish",
      branch: "Sergeli filiali",
    },
  ];

  return { suppliers, customers, employees, products, sales, incoming, expenses };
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
    const { data: existingStore } = await supabaseClient
      .from("stores")
      .select("id")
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

    for (const c of DEMO_CATEGORIES) {
      await supabaseClient
        .from("categories")
        .upsert([{ name: c, store_id: DEMO_STORE_ID }], { onConflict: "store_id,name" })
        .then(() => undefined)
        .catch(() => undefined);
    }
    for (const b of DEMO_BRANDS) {
      await supabaseClient
        .from("vehicle_brands")
        .upsert([{ name: b, store_id: DEMO_STORE_ID }], { onConflict: "store_id,name" })
        .then(() => undefined)
        .catch(() => undefined);
    }
    for (const br of DEMO_BRANCHES) {
      await supabaseClient
        .from("branches")
        .upsert([{ name: br, store_id: DEMO_STORE_ID }], { onConflict: "store_id,name" })
        .then(() => undefined)
        .catch(() => undefined);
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

  // Local DB path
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
