import { isSupabaseConfigured, readLocalDb, supabaseClient } from "../db.js";
import { isStoreInGrace, toFeStore } from "../tenant.js";
import { getPlatformContact } from "../platformSettings.js";
import { getSaasPlans } from "../saasPlans.js";
import { recordSaasAudit } from "../saasAudit.js";
import {
  PLATFORM_TG_STORE_ID,
  appendTelegramLog,
  escapeTgHtml,
  formatDisplayDate,
  formatSomPlain,
  getPlatformBotToken,
  getTashkentDateTime,
  sendRawTelegramApi,
  toTashkentDateStr,
} from "./config.js";

function computeDaysLeft(expiresAt, todayDateStr) {
  const expDate = toTashkentDateStr(expiresAt);
  if (!expDate) return null;
  const expMs = Date.parse(`${expDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayDateStr}T00:00:00Z`);
  if (Number.isNaN(expMs) || Number.isNaN(todayMs)) return null;
  return Math.round((expMs - todayMs) / 86400000);
}

async function fetchReminderSnapshot() {
  const { dateStr: todayDateStr } = getTashkentDateTime();
  const [{ plans }, { contact }] = await Promise.all([getSaasPlans(), getPlatformContact()]);
  const plansMap = new Map(plans.map((p) => [p.id, p]));

  let stores = [];
  const tgConfigByStore = new Map();
  const remindedTodaySet = new Set();
  const lastRemindedByStore = new Map();

  if (isSupabaseConfigured) {
    const [{ data: storeRows }, { data: tgRows }, { data: logRows }] = await Promise.all([
      supabaseClient.from("stores").select("*").eq("active", true),
      supabaseClient.from("telegram_configs").select("store_id, chat_id, chat_label"),
      supabaseClient
        .from("telegram_logs")
        .select("store_id, created_at")
        .eq("type", "subscription_reminder")
        .eq("status", "sent")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);
    stores = (storeRows || []).map(toFeStore);
    for (const r of tgRows || []) {
      if (r.store_id && r.store_id !== PLATFORM_TG_STORE_ID && !r.store_id.startsWith("__chat_")) {
        tgConfigByStore.set(r.store_id, {
          chatId: String(r.chat_id || "").trim(),
          chatLabel: String(r.chat_label || "").trim(),
        });
      }
    }
    for (const log of logRows || []) {
      const logDay = toTashkentDateStr(log.created_at);
      if (log.store_id && !lastRemindedByStore.has(log.store_id)) {
        lastRemindedByStore.set(log.store_id, logDay);
      }
      if (log.store_id && logDay === todayDateStr) {
        remindedTodaySet.add(log.store_id);
      }
    }
  } else {
    const db = readLocalDb();
    stores = (db.stores || []).filter((s) => s.active !== false).map(toFeStore);
    for (const [sid, cfg] of Object.entries(db.telegram_configs || {})) {
      if (sid !== PLATFORM_TG_STORE_ID && !sid.startsWith("__chat_")) {
        tgConfigByStore.set(sid, {
          chatId: String(cfg?.chatId || "").trim(),
          chatLabel: String(cfg?.chatLabel || "").trim(),
        });
      }
    }
    for (const log of db.telegram_logs || []) {
      if (log.type !== "subscription_reminder" || log.status !== "sent") continue;
      const logDay = toTashkentDateStr(log.createdAt);
      if (log.storeId && !lastRemindedByStore.has(log.storeId)) {
        lastRemindedByStore.set(log.storeId, logDay);
      }
      if (log.storeId && logDay === todayDateStr) {
        remindedTodaySet.add(log.storeId);
      }
    }
  }

  return {
    todayDateStr,
    contact,
    plansMap,
    stores,
    tgConfigByStore,
    remindedTodaySet,
    lastRemindedByStore,
  };
}

export async function listExpiringStoresForReminder(daysWindowOverride = null) {
  const snap = await fetchReminderSnapshot();
  const daysWindow = Math.max(
    1,
    Math.min(30, Number(daysWindowOverride ?? snap.contact.expiryReminderDays) || 3),
  );

  const items = [];
  for (const store of snap.stores) {
    if (store.id === "store_demo" || !store.expiresAt) continue;
    const daysLeft = computeDaysLeft(store.expiresAt, snap.todayDateStr);
    if (daysLeft === null || daysLeft > daysWindow) continue;
    const tg = snap.tgConfigByStore.get(store.id) || { chatId: "", chatLabel: "" };
    const planObj = snap.plansMap.get(store.plan || "Start");
    items.push({
      storeId: store.id,
      storeName: store.name,
      ownerName: store.ownerName || "",
      phone: store.phone || "",
      plan: store.plan || "Start",
      monthlyPrice: Number(planObj?.monthlyPrice || 0),
      expiresAt: toTashkentDateStr(store.expiresAt),
      daysLeft,
      inGrace: isStoreInGrace(store),
      graceUntil: store.graceUntil || null,
      hasTelegram: Boolean(tg.chatId),
      chatId: tg.chatId,
      chatLabel: tg.chatLabel,
      remindedToday: snap.remindedTodaySet.has(store.id),
      lastRemindedDate: snap.lastRemindedByStore.get(store.id) || "",
    });
  }

  items.sort((a, b) => a.daysLeft - b.daysLeft);
  return {
    enabled: snap.contact.expiryReminderEnabled !== false,
    days: daysWindow,
    stores: items,
  };
}

function formatExpiryReminderMessage(item, contact) {
  let badge = `⏳ Obuna tugashiga <b>${item.daysLeft} kun</b> qoldi`;
  if (item.daysLeft === 0) badge = `⚠️ Obuna muddati <b>BUGUN tugaydi</b>`;
  else if (item.daysLeft === 1) badge = `⏰ Obuna tugashiga <b>1 kun</b> qoldi`;
  else if (item.daysLeft < 0)
    badge = `🚨 Obuna muddati <b>${Math.abs(item.daysLeft)} kun oldin tugagan</b>`;

  const lines = [
    `🔔 <b>AvtoStock — Obuna to'lovi eslatmasi</b>`,
    ``,
    `🏪 Do'kon: <b>${escapeTgHtml(item.storeName)}</b>`,
    badge,
    `📅 Tugash sanasi: <b>${formatDisplayDate(item.expiresAt)}</b>`,
    `📦 Tarif: <b>${escapeTgHtml(item.plan)}</b>${item.monthlyPrice > 0 ? ` (${formatSomPlain(item.monthlyPrice)} / oy)` : ""}`,
  ];

  if (item.inGrace && item.graceUntil) {
    lines.push(
      `🛡 Vaqtinchalik ruxsat muddati: <b>${formatDisplayDate(item.graceUntil)}</b> gacha`,
    );
  }

  const hasPaymentInfo =
    contact.paymentCardNumber || contact.supportPhone || contact.supportTelegram;
  if (hasPaymentInfo) {
    lines.push(``, `💳 <b>To'lov va aloqa ma'lumotlari:</b>`);
    if (contact.paymentCardNumber) {
      const bank = contact.paymentBankName ? ` (${escapeTgHtml(contact.paymentBankName)})` : "";
      lines.push(`• Karta: <code>${escapeTgHtml(contact.paymentCardNumber)}</code>${bank}`);
    }
    if (contact.paymentCardHolder) {
      lines.push(`• Qabul qiluvchi: <b>${escapeTgHtml(contact.paymentCardHolder)}</b>`);
    }
    if (contact.supportPhone) {
      lines.push(`• Telefon: ${escapeTgHtml(contact.supportPhone)}`);
    }
    if (contact.supportTelegram) {
      lines.push(`• Telegram: ${escapeTgHtml(contact.supportTelegram)}`);
    }
  } else {
    lines.push(
      ``,
      `<i>To'lovni o'z vaqtida amalga oshirib, uzluksiz ishlashni davom ettiring.</i>`,
    );
  }

  return lines.join("\n");
}

function shouldSendAutoReminder(daysLeft, configuredDays) {
  if (daysLeft < 0 || daysLeft > configuredDays) return false;
  if (configuredDays <= 2) return true;
  return daysLeft === configuredDays || daysLeft === 1 || daysLeft === 0;
}

export async function runSaasExpiryReminders({
  forceStoreId = null,
  manual = false,
  actorName = "Tizim (Avto)",
} = {}) {
  const token = await getPlatformBotToken();
  if (!token) {
    return {
      ok: false,
      error: "Platforma Telegram bot tokeni sozlanmagan",
      sentCount: 0,
      skippedCount: 0,
      sent: [],
      skipped: [],
    };
  }

  const snap = await fetchReminderSnapshot();
  if (!manual && !forceStoreId && snap.contact.expiryReminderEnabled === false) {
    return {
      ok: true,
      skippedDisabled: true,
      sentCount: 0,
      skippedCount: 0,
      sent: [],
      skipped: [],
    };
  }

  const daysWindow = Math.max(1, Math.min(30, Number(snap.contact.expiryReminderDays) || 3));
  const { stores } = await listExpiringStoresForReminder(forceStoreId ? 3650 : daysWindow);

  const candidates = forceStoreId
    ? stores.filter((s) => s.storeId === forceStoreId)
    : stores.filter((s) =>
        manual
          ? s.daysLeft >= -7 && s.daysLeft <= daysWindow
          : shouldSendAutoReminder(s.daysLeft, daysWindow),
      );

  const sent = [];
  const skipped = [];

  for (const item of candidates) {
    if (!item.hasTelegram) {
      skipped.push({
        storeId: item.storeId,
        storeName: item.storeName,
        reason: "Telegram ulanmagan",
      });
      continue;
    }
    if (!forceStoreId && item.remindedToday) {
      skipped.push({
        storeId: item.storeId,
        storeName: item.storeName,
        reason: "Bugun yuborilgan",
      });
      continue;
    }

    const msg = formatExpiryReminderMessage(item, snap.contact);
    const sendRes = await sendRawTelegramApi(token, item.chatId, msg);
    await appendTelegramLog(item.storeId, {
      type: "subscription_reminder",
      message: msg,
      status: sendRes.ok ? "sent" : "failed",
      errorText: sendRes.error || "",
    });

    if (sendRes.ok) {
      sent.push({ storeId: item.storeId, storeName: item.storeName, daysLeft: item.daysLeft });
    } else {
      skipped.push({
        storeId: item.storeId,
        storeName: item.storeName,
        reason: sendRes.error || "Xato",
      });
    }
  }

  if (sent.length > 0) {
    await recordSaasAudit({
      actorName,
      action: "saas_expiry_reminders",
      summary: `Obuna tugashi bo'yicha Telegram eslatma yuborildi (${sent.length} ta do'kon): ${sent.map((x) => x.storeName).join(", ")}`,
    });
  }

  return {
    ok: true,
    sentCount: sent.length,
    skippedCount: skipped.length,
    sent,
    skipped,
  };
}
