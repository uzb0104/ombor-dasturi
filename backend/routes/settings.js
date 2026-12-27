import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
} from "../lib/db.js";
import { DEFAULT_STORE_ID, getStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, settingsSchema } from "../lib/validators.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();
const DEFAULT_RECEIPT_SUBTITLES = {
  auto: "Avto ehtiyot qismlari & Akkumulyatorlar",
  construction: "Qurilish mollari & Xo'jalik tovarlari",
  general: "Sifatli mahsulotlar do'koni",
};

function getDefaultReceiptSubtitle(businessType) {
  if (businessType === "construction" || businessType === "general") {
    return DEFAULT_RECEIPT_SUBTITLES[businessType];
  }
  return DEFAULT_RECEIPT_SUBTITLES.auto;
}

const DEFAULT_RECEIPT_TEMPLATE = {
  headerTitle: "",
  headerSubtitle: DEFAULT_RECEIPT_SUBTITLES.auto,
  address: "",
  phone: "",
  socialText: "",
  headerAlign: "center",
  headerBold: true,
  headerItalic: false,
  headerSize: "lg",
  fontFamily: "mono",
  paperWidth: 80,
  bodyFontSize: 11,
  numberFontSize: 12,
  numbersBold: true,
  showBranch: true,
  showCustomer: true,
  showSeller: true,
  showChange: true,
  showBrandFooter: true,
  showQrCode: true,
  qrText: "",
  qrLabel: "",
  qrSize: "md",
  footerTitle: "Xaridingiz uchun rahmat!",
  footerNote: "Kafolat — chek taqdim etilganda amal qiladi.",
  extraNote: "",
  footerAlign: "center",
  footerBold: true,
  footerItalic: false,
};

const DEFAULT_SETTINGS = {
  usdRate: 12835,
  usdRateMode: "cbu",
  cbuRate: null,
  simpleMode: false,
  businessType: "auto",
  sellerCommissions: {},
  customerOrders: [],
  receiptTemplate: DEFAULT_RECEIPT_TEMPLATE,
};

function clampFont(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function normalizeReceiptTemplate(raw, businessType = "auto") {
  const obj = raw && typeof raw === "object" ? raw : {};
  const defaultSub = getDefaultReceiptSubtitle(businessType);
  const rawSub = typeof obj.headerSubtitle === "string" ? obj.headerSubtitle : "";
  const isLegacyAutoDefault = businessType !== "auto" && rawSub === DEFAULT_RECEIPT_SUBTITLES.auto;
  const headerSubtitle =
    typeof obj.headerSubtitle === "string" && !isLegacyAutoDefault
      ? obj.headerSubtitle
      : defaultSub;
  return {
    headerTitle: typeof obj.headerTitle === "string" ? obj.headerTitle : "",
    headerSubtitle,
    address: typeof obj.address === "string" ? obj.address : "",
    phone: typeof obj.phone === "string" ? obj.phone : "",
    socialText: typeof obj.socialText === "string" ? obj.socialText : "",
    headerAlign: ["left", "center", "right"].includes(obj.headerAlign) ? obj.headerAlign : "center",
    headerBold: obj.headerBold !== undefined ? Boolean(obj.headerBold) : true,
    headerItalic: Boolean(obj.headerItalic),
    headerSize: ["sm", "md", "lg", "xl"].includes(obj.headerSize) ? obj.headerSize : "lg",
    fontFamily: ["mono", "sans", "serif"].includes(obj.fontFamily) ? obj.fontFamily : "mono",
    paperWidth: obj.paperWidth === 58 ? 58 : 80,
    bodyFontSize: clampFont(obj.bodyFontSize, 9, 20, 11),
    numberFontSize: clampFont(obj.numberFontSize, 10, 24, 12),
    numbersBold: obj.numbersBold !== undefined ? Boolean(obj.numbersBold) : true,
    showBranch: obj.showBranch !== undefined ? Boolean(obj.showBranch) : true,
    showCustomer: obj.showCustomer !== undefined ? Boolean(obj.showCustomer) : true,
    showSeller: obj.showSeller !== undefined ? Boolean(obj.showSeller) : true,
    showChange: obj.showChange !== undefined ? Boolean(obj.showChange) : true,
    showBrandFooter: obj.showBrandFooter !== undefined ? Boolean(obj.showBrandFooter) : true,
    showQrCode: obj.showQrCode !== undefined ? Boolean(obj.showQrCode) : true,
    qrText: typeof obj.qrText === "string" ? obj.qrText : "",
    qrLabel: typeof obj.qrLabel === "string" ? obj.qrLabel : "",
    qrSize: ["sm", "md", "lg"].includes(obj.qrSize) ? obj.qrSize : "md",
    footerTitle:
      typeof obj.footerTitle === "string" ? obj.footerTitle : DEFAULT_RECEIPT_TEMPLATE.footerTitle,
    footerNote:
      typeof obj.footerNote === "string" ? obj.footerNote : DEFAULT_RECEIPT_TEMPLATE.footerNote,
    extraNote: typeof obj.extraNote === "string" ? obj.extraNote : "",
    footerAlign: ["left", "center", "right"].includes(obj.footerAlign) ? obj.footerAlign : "center",
    footerBold: obj.footerBold !== undefined ? Boolean(obj.footerBold) : true,
    footerItalic: Boolean(obj.footerItalic),
  };
}

function normalizeBusinessType(val) {
  return val === "construction" || val === "general" ? val : "auto";
}

function normalizeSellerCommissions(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(v);
    if (k && Number.isFinite(n) && n >= 0 && n <= 100) {
      out[k] = Number(n.toFixed(2));
    }
  }
  return out;
}

function normalizeCustomerOrders(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((o) => o && typeof o === "object" && o.id && Array.isArray(o.items))
    .slice(0, 200);
}

function normalizeSettings(raw, fallbackReceipt = null, defaultSimpleMode = false) {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_SETTINGS,
      simpleMode: Boolean(defaultSimpleMode),
      receiptTemplate: normalizeReceiptTemplate(fallbackReceipt, DEFAULT_SETTINGS.businessType),
    };
  }
  const usdRate = Number(raw.usdRate ?? raw.usd_rate);
  const mode = raw.usdRateMode ?? raw.usd_rate_mode;
  const cbuRateRaw = raw.cbuRate ?? raw.cbu_rate;
  const rawReceipt = raw.receiptTemplate ?? raw.receipt_template ?? fallbackReceipt;
  const rawSimple =
    raw.simpleMode ?? raw.simple_mode ?? rawReceipt?._simpleMode ?? fallbackReceipt?._simpleMode;
  const rawBizType =
    raw.businessType ??
    raw.business_type ??
    rawReceipt?._businessType ??
    fallbackReceipt?._businessType;
  const businessType = normalizeBusinessType(rawBizType);
  const rawCommissions =
    raw.sellerCommissions ?? rawReceipt?._sellerCommissions ?? fallbackReceipt?._sellerCommissions;
  const rawOrders =
    raw.customerOrders ?? rawReceipt?._customerOrders ?? fallbackReceipt?._customerOrders;
  return {
    usdRate: Number.isFinite(usdRate) && usdRate > 0 ? usdRate : DEFAULT_SETTINGS.usdRate,
    usdRateMode: mode === "manual" || mode === "cbu" ? mode : DEFAULT_SETTINGS.usdRateMode,
    cbuRate:
      cbuRateRaw !== undefined && cbuRateRaw !== null && Number(cbuRateRaw) > 0
        ? Number(cbuRateRaw)
        : null,
    simpleMode: rawSimple !== undefined ? Boolean(rawSimple) : Boolean(defaultSimpleMode),
    businessType,
    sellerCommissions: normalizeSellerCommissions(rawCommissions),
    customerOrders: normalizeCustomerOrders(rawOrders),
    receiptTemplate: normalizeReceiptTemplate(rawReceipt, businessType),
  };
}

function isReceiptColMissing(err) {
  const msg = String(err?.message || "");
  return err?.code === "42703" || err?.code === "PGRST204" || msg.includes("receipt_template");
}

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "settings");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    const defaultSimple = req.store?.plan === "Mini";
    const db = readLocalDb();
    const localSettings =
      db.store_settings?.[storeId] || (storeId === DEFAULT_STORE_ID ? db.settings : null);

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabaseClient
          .from("app_settings")
          .select("*")
          .eq("id", storeId)
          .maybeSingle();

        if (!error && data) {
          const mapped = normalizeSettings(data, localSettings?.receiptTemplate, defaultSimple);
          await setCached(cacheKey, mapped);
          return res.json(mapped);
        }
      } catch {
        // Fallback to local db if app_settings table is not yet created
      }
    }

    const result = normalizeSettings(localSettings, null, defaultSimple);
    await setCached(cacheKey, result);
    return res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put(
  "/",
  authenticateToken,
  requireRole("Admin"),
  validate(settingsSchema),
  async (req, res) => {
    const storeId = getStoreId(req);
    try {
      const defaultSimple = req.store?.plan === "Mini";
      const db = readLocalDb();
      const localRaw =
        db.store_settings?.[storeId] || (storeId === DEFAULT_STORE_ID ? db.settings : null);
      let supabaseRaw = null;
      if (isSupabaseConfigured) {
        try {
          const { data: existingSb } = await supabaseClient
            .from("app_settings")
            .select("*")
            .eq("id", storeId)
            .maybeSingle();
          if (existingSb) supabaseRaw = existingSb;
        } catch {
          // ignore fallback to local
        }
      }
      const current = normalizeSettings(
        supabaseRaw || localRaw,
        supabaseRaw ? localRaw?.receiptTemplate : null,
        defaultSimple,
      );
      const nextBusinessType = req.body?.businessType
        ? normalizeBusinessType(req.body.businessType)
        : current.businessType;
      const incomingSub = req.body?.receiptTemplate?.headerSubtitle;
      const curSub = current.receiptTemplate?.headerSubtitle;
      const shouldResetSub =
        req.body?.businessType &&
        nextBusinessType !== current.businessType &&
        !incomingSub &&
        Object.values(DEFAULT_RECEIPT_SUBTITLES).includes(curSub);
      const next = normalizeSettings(
        {
          ...current,
          ...req.body,
          receiptTemplate: {
            ...current.receiptTemplate,
            ...(req.body?.receiptTemplate || {}),
            ...(shouldResetSub
              ? { headerSubtitle: getDefaultReceiptSubtitle(nextBusinessType) }
              : {}),
          },
        },
        null,
        defaultSimple,
      );

      if (!db.store_settings) db.store_settings = {};
      db.store_settings[storeId] = next;
      if (storeId === DEFAULT_STORE_ID) {
        db.settings = next;
      }

      if (isSupabaseConfigured) {
        try {
          let payload = {
            id: storeId,
            store_id: storeId,
            usd_rate: next.usdRate,
            usd_rate_mode: next.usdRateMode,
            cbu_rate: next.cbuRate,
            receipt_template: {
              ...next.receiptTemplate,
              _simpleMode: next.simpleMode,
              _businessType: next.businessType,
              _sellerCommissions: next.sellerCommissions,
              _customerOrders: next.customerOrders,
            },
            updated_at: new Date().toISOString(),
          };
          let { data, error } = await supabaseClient
            .from("app_settings")
            .upsert([payload], { onConflict: "id" })
            .select("*")
            .single();

          if (error && isReceiptColMissing(error)) {
            delete payload.receipt_template;
            const retry = await supabaseClient
              .from("app_settings")
              .upsert([payload], { onConflict: "id" })
              .select("*")
              .single();
            data = retry.data;
            error = retry.error;
          }

          if (!error && data) {
            writeLocalDb(db);
            const mapped = normalizeSettings(
              data,
              {
                ...next.receiptTemplate,
                _simpleMode: next.simpleMode,
                _businessType: next.businessType,
                _sellerCommissions: next.sellerCommissions,
                _customerOrders: next.customerOrders,
              },
              defaultSimple,
            );
            await clearCached(storeCacheKey(storeId, "settings"));
            return res.json(mapped);
          }
        } catch {
          // Fallback to local db if app_settings table is not yet created
        }
      }

      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "settings"));
      return res.json(next);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export { DEFAULT_RECEIPT_TEMPLATE, getDefaultReceiptSubtitle, isReceiptColMissing };
export default router;
