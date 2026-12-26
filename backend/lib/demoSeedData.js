import { buildDemoCatalog } from "./demoSeedCatalog.js";

export {
  DEMO_BRANCHES,
  DEMO_BRANDS,
  DEMO_CATEGORIES,
  DEMO_RECEIPT_TEMPLATE,
} from "./demoSeedCatalog.js";

export function buildDemoFixtures() {
  const now = Date.now();
  const isoAt = (hoursAgo) => new Date(now - hoursAgo * 3600 * 1000).toISOString();
  const { suppliers, customers, employees, products } = buildDemoCatalog();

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
