import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../db.js";
import { getStoreById, isStoreExpired, DEFAULT_STORE_ID } from "../tenant.js";
import {
  DEFAULT_TELEGRAM_CONFIG,
  PLATFORM_TG_STORE_ID,
  getPlatformBotInfo,
  getRawTelegramConfig,
  isSharedColsMissing,
  isTelegramTableMissing,
} from "./config.js";

export async function generateConnectCodeForStore(storeId) {
  const connectCode = `c_${crypto.randomBytes(8).toString("hex")}`;
  if (isSupabaseConfigured) {
    const { error } = await supabaseClient.from("telegram_configs").upsert(
      [
        {
          store_id: storeId,
          connect_code: connectCode,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: "store_id" },
    );
    if (error) {
      if (isTelegramTableMissing(error) || isSharedColsMissing(error)) {
        return {
          ok: false,
          error:
            "Avval 10_returns_and_telegram.sql va 11_telegram_shared_bot.sql migratsiyalarini Supabase'da ishga tushiring.",
        };
      }
      throw error;
    }
  } else {
    const db = readLocalDb();
    if (!db.telegram_configs) db.telegram_configs = {};
    db.telegram_configs[storeId] = {
      ...DEFAULT_TELEGRAM_CONFIG,
      ...(db.telegram_configs[storeId] || {}),
      connectCode,
    };
    writeLocalDb(db);
  }

  const botInfo = await getPlatformBotInfo();
  const deepLink = botInfo.botUsername
    ? `https://t.me/${botInfo.botUsername}?start=${connectCode}`
    : null;
  return {
    ok: true,
    connectCode,
    botUsername: botInfo.botUsername,
    hasPlatformBot: botInfo.hasPlatformBot,
    deepLink,
  };
}

export async function disconnectStoreTelegram(storeId) {
  if (isSupabaseConfigured) {
    await supabaseClient
      .from("telegram_configs")
      .update({
        chat_id: "",
        chat_label: "",
        connect_code: "",
        enabled: false,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId);
  } else {
    const db = readLocalDb();
    if (db.telegram_configs?.[storeId]) {
      db.telegram_configs[storeId] = {
        ...db.telegram_configs[storeId],
        chatId: "",
        chatLabel: "",
        connectCode: "",
        enabled: false,
      };
      writeLocalDb(db);
    }
  }
}

export async function findStoresByChatId(chatId) {
  const sidList = [];
  if (isSupabaseConfigured) {
    const { data } = await supabaseClient
      .from("telegram_configs")
      .select("store_id,enabled")
      .eq("chat_id", chatId)
      .eq("enabled", true);
    for (const r of data || []) {
      if (r.store_id && r.store_id !== PLATFORM_TG_STORE_ID && !r.store_id.startsWith("__chat_")) {
        sidList.push(r.store_id);
      }
    }
  } else {
    const db = readLocalDb();
    for (const [sid, cfg] of Object.entries(db.telegram_configs || {})) {
      if (
        sid !== PLATFORM_TG_STORE_ID &&
        !sid.startsWith("__chat_") &&
        String(cfg.chatId || "") === chatId &&
        cfg.enabled
      ) {
        sidList.push(sid);
      }
    }
  }
  const allowed = [];
  for (const sid of sidList) {
    const store = await getStoreById(sid).catch(() => null);
    if (!store || !store.active) continue;
    if (Array.isArray(store.allowedModules) && !store.allowedModules.includes("/telegram"))
      continue;
    allowed.push(sid);
  }
  return allowed;
}

const memoryChatLoginState = new Map();

export async function getChatLoginState(chatId) {
  const key = `__chat_${chatId}`;
  const { config } = await getRawTelegramConfig(key);
  return config?.connectCode || memoryChatLoginState.get(String(chatId)) || "";
}

export async function setChatLoginState(chatId, state) {
  const idStr = String(chatId);
  const key = `__chat_${idStr}`;
  if (!state) {
    memoryChatLoginState.delete(idStr);
  } else {
    memoryChatLoginState.set(idStr, state);
  }

  if (isSupabaseConfigured) {
    if (!state) {
      await supabaseClient.from("telegram_configs").delete().eq("store_id", key);
    } else {
      const { error } = await supabaseClient.from("telegram_configs").upsert(
        [
          {
            store_id: key,
            connect_code: state,
            enabled: false,
            updated_at: new Date().toISOString(),
          },
        ],
        { onConflict: "store_id" },
      );
      if (error && !isSharedColsMissing(error)) {
        console.warn("⚠️ Telegram login state yozish xatosi:", error.message);
      }
    }
  } else {
    const db = readLocalDb();
    if (!db.telegram_configs) db.telegram_configs = {};
    if (!state) {
      delete db.telegram_configs[key];
    } else {
      db.telegram_configs[key] = { ...DEFAULT_TELEGRAM_CONFIG, connectCode: state, enabled: false };
    }
    writeLocalDb(db);
  }
}

export async function authenticateBotStoreUser(loginInput, password) {
  const normalized = String(loginInput || "")
    .trim()
    .toLowerCase();
  if (!normalized || !password) {
    return { ok: false, error: "Login va parol kiritilishi shart" };
  }

  let user = null;
  if (isSupabaseConfigured) {
    const { data } = await supabaseClient
      .from("app_users")
      .select("*")
      .ilike("email", normalized)
      .maybeSingle();
    if (data) {
      user = {
        id: data.id,
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role,
        branch: data.branch || null,
        active: data.active !== false,
        storeId: data.store_id ?? DEFAULT_STORE_ID,
      };
    }
  } else {
    const db = readLocalDb();
    const found = (db.app_users || []).find(
      (u) =>
        String(u.email || "")
          .trim()
          .toLowerCase() === normalized,
    );
    if (found) {
      user = {
        ...found,
        active: found.active !== false,
        storeId: found.storeId ?? DEFAULT_STORE_ID,
      };
    }
  }

  if (!user || !bcrypt.compareSync(String(password), user.password || "")) {
    return { ok: false, error: "❌ Login yoki parol noto'g'ri." };
  }
  if (!user.active) {
    return { ok: false, error: "⛔ Ushbu foydalanuvchi hisobi faol emas." };
  }
  if (user.role !== "Admin" || (user.branch && String(user.branch).trim())) {
    return {
      ok: false,
      error:
        "⛔ Telegram bot hisobotiga faqat Bosh do'kon Admini (filialsiz) login/paroli bilan ulanish mumkin.",
    };
  }

  const store = await getStoreById(user.storeId).catch(() => null);
  if (!store) {
    return { ok: false, error: "⛔ Do'kon topilmadi." };
  }
  if (!store.active) {
    return { ok: false, error: `⛔ "${store.name}" do'koni vaqtincha bloklangan.` };
  }
  if (isStoreExpired(store)) {
    return { ok: false, error: `⛔ "${store.name}" do'konining obuna muddati tugagan.` };
  }
  if (Array.isArray(store.allowedModules) && !store.allowedModules.includes("/telegram")) {
    return {
      ok: false,
      error: `⛔ "${store.name}" do'konida Telegram bot (Business tarifi) yoqilmagan.`,
    };
  }

  return { ok: true, user, store };
}

export async function bindStoreToChat(storeId, chatId, chatLabel) {
  if (isSupabaseConfigured) {
    const now = new Date().toISOString();
    let { error } = await supabaseClient.from("telegram_configs").upsert(
      [
        {
          store_id: storeId,
          chat_id: chatId,
          chat_label: chatLabel,
          connect_code: "",
          enabled: true,
          updated_at: now,
        },
      ],
      { onConflict: "store_id" },
    );
    if (error && isSharedColsMissing(error)) {
      const retry = await supabaseClient.from("telegram_configs").upsert(
        [
          {
            store_id: storeId,
            chat_id: chatId,
            enabled: true,
            updated_at: now,
          },
        ],
        { onConflict: "store_id" },
      );
      error = retry.error;
    }
    if (error) {
      console.error("❌ bindStoreToChat xatosi:", error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } else {
    const db = readLocalDb();
    if (!db.telegram_configs) db.telegram_configs = {};
    db.telegram_configs[storeId] = {
      ...DEFAULT_TELEGRAM_CONFIG,
      ...(db.telegram_configs[storeId] || {}),
      chatId,
      chatLabel,
      connectCode: "",
      enabled: true,
    };
    writeLocalDb(db);
    return { ok: true };
  }
}

const TEXT_COMMAND_ALIASES = new Map([
  ["bugungi hisobot", "/hisobot"],
  ["hisobot", "/hisobot"],
  ["bugun", "/hisobot"],
  ["kechagi", "/kecha"],
  ["kecha", "/kecha"],
  ["kechagi / haftalik", "/hafta"],
  ["haftalik", "/hafta"],
  ["hafta", "/hafta"],
  ["oylik", "/oylik"],
  ["30 kunlik", "/oylik"],
  ["kassa va foyda", "/kassa"],
  ["kassa", "/kassa"],
  ["tovar qidirish", "/qidir"],
  ["qidirish", "/qidir"],
  ["qidir", "/qidir"],
  ["kam qolgan tovarlar", "/ombor"],
  ["ombor", "/ombor"],
  ["qarzlar", "/qarzlar"],
  ["nazorat / smena", "/nazorat"],
  ["nazorat", "/nazorat"],
  ["smena", "/nazorat"],
  ["vozvratlar", "/vozvrat"],
  ["vozvrat", "/vozvrat"],
  ["filiallar holati", "/filiallar"],
  ["filiallar", "/filiallar"],
  ["yordam", "/yordam"],
  ["adminga murojaat", "/murojaat"],
  ["murojaat", "/murojaat"],
  ["asosiy menyu", "/menyu"],
  ["bekor", "/menyu"],
  ["boshqa do'kon ulash", "/ulash"],
  ["chiqish (uzish)", "/uzish"],
]);

export function normalizeButtonToCommand(text) {
  const t = text.trim();
  if (t.startsWith("📊") || t === "/hisobot" || t === "/bugun") return "/hisobot";
  if (t.startsWith("📅") || t === "/hafta") return "/hafta";
  if (t === "/kecha") return "/kecha";
  if (t === "/oylik") return "/oylik";
  if (t.startsWith("💰") || t === "/kassa") return "/kassa";
  if (t.startsWith("🔍") || t.toLowerCase().startsWith("/qidir")) return "/qidir";
  if (t.startsWith("📦") || t === "/ombor") return "/ombor";
  if (t.startsWith("💳") || t === "/qarzlar") return "/qarzlar";
  if (t.startsWith("🛡") || t === "/nazorat" || t === "/smena") return "/nazorat";
  if (t.startsWith("↩️") || t === "/vozvrat") return "/vozvrat";
  if (t.startsWith("🔄") || t === "/filiallar") return "/filiallar";
  if (t.startsWith("💬") || t === "/murojaat" || t === "/support") return "/murojaat";
  if (t.startsWith("⬅️") || t === "/menyu" || t === "/bekor") return "/menyu";
  if (t.startsWith("❓") || t === "/yordam" || t === "/help") return "/yordam";
  if (t.startsWith("🏪") || t === "/ulash") return "/ulash";
  if (t.startsWith("🔓") || t === "/uzish") return "/uzish";
  const alias = TEXT_COMMAND_ALIASES.get(t.toLowerCase());
  if (alias) return alias;
  return t.split(/[\s@]/)[0].toLowerCase();
}
