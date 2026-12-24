import { isSupabaseConfigured, readLocalDb, supabaseClient } from "../db.js";
import { belongsToStore, getStoreById } from "../tenant.js";
import { normalizeBranchStock } from "../branchStock.js";
import {
  escapeTgHtml,
  formatDisplayDate,
  formatSomPlain,
  getTashkentDateTime,
  toTashkentDateStr,
} from "./constants.js";
import {
  DIVIDER,
  buildChunkedMessages,
  fetchStoreReportData,
  getProductUnitLabel,
  getProductVehicleLabel,
} from "./reportData.js";

export async function buildLowStockMessages(storeId) {
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { products, businessType } = await fetchStoreReportData(storeId);
  const isAutoStore = businessType === "auto";
  const low = products
    .filter((p) => Number(p.quantity || 0) <= Number(p.min_qty ?? p.minQty ?? 0))
    .sort((a, b) => Number(a.quantity || 0) - Number(b.quantity || 0));

  if (low.length === 0) {
    return [`📦 <b>${escapeTgHtml(storeName)}</b>\n✅ Barcha tovarlar zaxirasi yetarli!`];
  }

  const outCount = low.filter((p) => Number(p.quantity || 0) <= 0).length;
  const warnCount = low.length - outCount;

  const lines = low.map((p, idx) => {
    const veh = isAutoStore ? getProductVehicleLabel(p) : "";
    const cat = !isAutoStore && p.category ? String(p.category).trim() : "";
    const sku = p.sku ? String(p.sku).trim() : "";
    const meta = [
      veh ? `🚗 ${escapeTgHtml(veh)}` : "",
      cat ? escapeTgHtml(cat) : "",
      sku ? `Kod: ${escapeTgHtml(sku)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const qty = Number(p.quantity || 0);
    const minQty = Number(p.min_qty ?? p.minQty ?? 0);
    const unit = getProductUnitLabel(p);
    const icon = qty <= 0 ? "🔴" : "🟡";
    return `${idx + 1}. ${icon} <b>${escapeTgHtml(p.name)}</b>${meta ? ` <i>(${meta})</i>` : ""} — <b>${qty} ${escapeTgHtml(unit)}</b>${minQty > 0 ? ` <i>[min: ${minQty}]</i>` : ""}`;
  });

  return buildChunkedMessages(
    `📦 <b>${escapeTgHtml(storeName)} — Kam qolgan / tugagan tovarlar (${low.length} ta)</b>`,
    [`🔴 Tugagan: <b>${outCount} ta</b> · 🟡 Kam qolgan: <b>${warnCount} ta</b>`],
    lines,
  );
}

export async function buildDebtorsMessages(storeId) {
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { customers, businessType } = await fetchStoreReportData(storeId);
  const isAutoStore = businessType === "auto";
  const sorted = customers
    .filter((c) => Number(c.debt || 0) > 0)
    .sort((a, b) => Number(b.debt || 0) - Number(a.debt || 0));
  const totalDebt = sorted.reduce((acc, c) => acc + Number(c.debt || 0), 0);

  if (sorted.length === 0) {
    return [`💳 <b>${escapeTgHtml(storeName)}</b>\n✅ Hozircha qarzdor mijozlar yo'q.`];
  }

  const lines = sorted.map((c, i) => {
    const extra = [
      c.phone ? escapeTgHtml(c.phone) : "",
      isAutoStore && c.vehicle ? `🚗 ${escapeTgHtml(c.vehicle)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return `${i + 1}. <b>${escapeTgHtml(c.name)}</b>${extra ? ` (${extra})` : ""} — <b>${formatSomPlain(c.debt)}</b>`;
  });

  return buildChunkedMessages(
    `💳 <b>${escapeTgHtml(storeName)} — Qarzdor mijozlar (${sorted.length} ta)</b>`,
    [`Jami qarz: <b>${formatSomPlain(totalDebt)}</b>`],
    lines,
  );
}

export async function buildProductSearchMessages(storeId, rawQuery) {
  const query = String(rawQuery || "").trim();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";
  const { products, branches, businessType } = await fetchStoreReportData(storeId);
  const isAutoStore = businessType === "auto";
  if (query.length < 2) {
    const example =
      businessType === "construction"
        ? "<code>Sement</code> yoki <code>Kabel</code>"
        : businessType === "general"
          ? "<code>tovar nomi</code>"
          : "<code>Cobalt</code> yoki <code>5W-30</code>";
    return [
      `🔍 <b>${escapeTgHtml(storeName)}</b>\nKamida 2 ta harf/raqam kiriting (masalan: ${example}).`,
    ];
  }

  const q = query.toLowerCase();
  const matches = products
    .filter((p) => {
      const veh = isAutoStore ? getProductVehicleLabel(p) : "";
      return [p.name, p.sku, p.barcode, p.category, veh].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(q),
      );
    })
    .sort((a, b) => Number(b.quantity || 0) - Number(a.quantity || 0));

  if (matches.length === 0) {
    return [
      `🔍 <b>${escapeTgHtml(storeName)}</b>\n"<i>${escapeTgHtml(query)}</i>" bo'yicha tovar topilmadi.`,
    ];
  }

  const lines = matches.slice(0, 10).map((p, idx) => {
    const qty = Number(p.quantity || 0);
    const sellPrice = Number(p.sell_price ?? p.sellPrice ?? 0);
    const veh = isAutoStore ? getProductVehicleLabel(p) : "";
    const cat = !isAutoStore && p.category ? String(p.category).trim() : "";
    const sku = p.sku ? String(p.sku).trim() : "";
    const meta = [
      veh ? `🚗 ${escapeTgHtml(veh)}` : "",
      cat ? escapeTgHtml(cat) : "",
      sku ? `Kod: ${escapeTgHtml(sku)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const unit = getProductUnitLabel(p);
    const bs = normalizeBranchStock(p, branches);
    const branchParts = Object.entries(bs)
      .filter(([, count]) => count > 0)
      .map(([br, count]) => `${escapeTgHtml(br)}: ${count}`);
    const stockIcon = qty <= 0 ? "🔴" : qty <= Number(p.min_qty ?? p.minQty ?? 0) ? "🟡" : "🟢";
    const branchLine = branchParts.length > 0 ? `\n   🏢 ${branchParts.join(" · ")}` : "";
    return `${idx + 1}. ${stockIcon} <b>${escapeTgHtml(p.name)}</b>${meta ? ` <i>(${meta})</i>` : ""}\n   💰 Sotuv: <b>${formatSomPlain(sellPrice)}</b> · 📦 Jami: <b>${qty} ${escapeTgHtml(unit)}</b>${branchLine}`;
  });

  if (matches.length > 10) {
    lines.push(`\n<i>...yana ${matches.length - 10} ta tovar topildi. Aniqroq so'z yozing.</i>`);
  }

  return buildChunkedMessages(
    `🔍 <b>${escapeTgHtml(storeName)} — Qidiruv: "${escapeTgHtml(query)}" (${matches.length} ta)</b>`,
    [],
    lines,
  );
}

export async function buildControlSummaryMessage(storeId) {
  const { dateStr } = getTashkentDateTime();
  const store = await getStoreById(storeId).catch(() => null);
  const storeName = store?.name || "Do'kon";

  let shifts = [];
  let audits = [];

  if (isSupabaseConfigured) {
    const [shRes, auRes] = await Promise.all([
      supabaseClient
        .from("cash_shifts")
        .select("*")
        .eq("store_id", storeId)
        .order("opened_at", { ascending: false })
        .limit(15),
      supabaseClient
        .from("audit_logs")
        .select("*")
        .eq("store_id", storeId)
        .order("ts", { ascending: false })
        .limit(15),
    ]);
    shifts = shRes.data || [];
    audits = auRes.data || [];
  } else {
    const db = readLocalDb();
    shifts = (db.cash_shifts || []).filter((x) => belongsToStore(x, storeId));
    audits = (db.audit_logs || []).filter((x) => belongsToStore(x, storeId));
  }

  const openShifts = shifts.filter((s) => s.status === "Ochiq");
  const diffShifts = shifts
    .filter((s) => s.status === "Yopiq")
    .map((s) => {
      const exp = Number(s.expected_cash ?? s.expectedCash ?? 0);
      const act = Number(s.actual_cash ?? s.actualCash ?? exp);
      return { ...s, diff: act - exp };
    })
    .filter((s) => s.diff !== 0)
    .slice(0, 5);

  const deleteAudits = audits
    .filter((a) => a.action === "delete" || toTashkentDateStr(a.ts) === dateStr)
    .slice(0, 5);

  const lines = [
    `🛡 <b>${escapeTgHtml(storeName)} — Nazorat va Smenalar</b>`,
    `📅 Sana: <b>${formatDisplayDate(dateStr)}</b>`,
    DIVIDER,
  ];

  if (openShifts.length === 0) {
    lines.push(`⚪ Hozir ochiq kassa smenasi yo'q.`);
  } else {
    lines.push(`🟢 <b>Ochiq smenalar (${openShifts.length} ta):</b>`);
    for (const s of openShifts) {
      const br = s.branch || "Asosiy ombor";
      const opener = s.opened_by_name ?? s.openedByName ?? "Kassir";
      const openCash = Number(s.opening_cash ?? s.openingCash ?? 0);
      lines.push(
        `• <b>${escapeTgHtml(br)}</b> — ${escapeTgHtml(opener)} (Boshlang'ich: ${formatSomPlain(openCash)})`,
      );
    }
  }

  lines.push(``);
  if (diffShifts.length === 0) {
    lines.push(`✅ Oxirgi yopilgan smenalarda kamomad/tafovut yo'q.`);
  } else {
    lines.push(`🚨 <b>Smena tafovutlari (kamomad/ortiqcha):</b>`);
    for (const s of diffShifts) {
      const br = s.branch || "Asosiy ombor";
      const icon = s.diff < 0 ? "🔴" : "🟡";
      const sign = s.diff > 0 ? "+" : "";
      const note = s.note ? ` — <i>${escapeTgHtml(s.note)}</i>` : "";
      lines.push(
        `${icon} <b>${escapeTgHtml(br)}</b>: <b>${sign}${formatSomPlain(s.diff)}</b>${note}`,
      );
    }
  }

  if (deleteAudits.length > 0) {
    lines.push(``, `📋 <b>So'nggi audit / o'chirishlar:</b>`);
    for (const a of deleteAudits) {
      const actor = a.user_name ?? a.userName ?? "Xodim";
      const summary = a.summary || `${a.action} ${a.entity}`;
      const icon = a.action === "delete" ? "🗑" : "•";
      lines.push(`${icon} <b>${escapeTgHtml(actor)}</b>: ${escapeTgHtml(summary)}`);
    }
  }

  return lines.join("\n");
}
