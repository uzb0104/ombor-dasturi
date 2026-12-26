import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "../db.js";
import { getStoreById } from "../tenant.js";
import { findStoresByChatId } from "./chatBinding.js";
import { escapeTgHtml, getPlatformBotToken, sendRawTelegramApi } from "./config.js";

function isSupportTableMissing(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("telegram_support_threads") ||
    msg.includes("telegram_support_messages")
  );
}

function toFeThread(row) {
  if (!row) return null;
  return {
    chatId: String(row.chat_id ?? row.chatId ?? ""),
    chatLabel: row.chat_label ?? row.chatLabel ?? "",
    username: row.username ?? "",
    storeId: row.store_id ?? row.storeId ?? null,
    storeName: row.store_name ?? row.storeName ?? "",
    status: row.status === "closed" ? "closed" : "open",
    unreadCount: Number(row.unread_count ?? row.unreadCount ?? 0),
    lastMessage: row.last_message ?? row.lastMessage ?? "",
    lastSender: row.last_sender === "admin" || row.lastSender === "admin" ? "admin" : "user",
    lastMessageAt: row.last_message_at ?? row.lastMessageAt ?? new Date().toISOString(),
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}

function toFeMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    chatId: String(row.chat_id ?? row.chatId ?? ""),
    senderType: row.sender_type === "admin" || row.senderType === "admin" ? "admin" : "user",
    senderName: row.sender_name ?? row.senderName ?? "",
    text: row.text ?? "",
    photoFileId: row.photo_file_id ?? row.photoFileId ?? "",
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}

async function resolveStoreMetaForChat(chatId) {
  try {
    const storeIds = await findStoresByChatId(String(chatId));
    const sid = storeIds?.[0] || null;
    if (!sid) return { storeId: null, storeName: "" };
    const store = await getStoreById(sid).catch(() => null);
    return { storeId: sid, storeName: store?.name || sid };
  } catch {
    return { storeId: null, storeName: "" };
  }
}

/** Records an incoming support message from a Telegram bot user into its thread. */
export async function recordIncomingSupportMessage({
  chatId,
  chatLabel = "",
  username = "",
  text = "",
  photoFileId = "",
}) {
  const cid = String(chatId || "").trim();
  if (!cid) return { ok: false, error: "chatId required" };

  const cleanText = String(text || "").trim() || (photoFileId ? "[Rasm yuborildi]" : "");
  if (!cleanText && !photoFileId) return { ok: false, error: "Bo'sh xabar" };

  const now = new Date().toISOString();
  const msgId = `tgm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const storeMeta = await resolveStoreMetaForChat(cid);

  if (isSupabaseConfigured) {
    try {
      const existingRes = await supabaseClient
        .from("telegram_support_threads")
        .select("*")
        .eq("chat_id", cid)
        .maybeSingle();
      if (existingRes.error) {
        if (isSupportTableMissing(existingRes.error)) {
          return { ok: false, tableMissing: true };
        }
        throw existingRes.error;
      }

      const prevUnread = Number(existingRes.data?.unread_count || 0);
      const threadPatch = {
        chat_id: cid,
        chat_label: chatLabel || existingRes.data?.chat_label || cid,
        username: username || existingRes.data?.username || "",
        store_id: storeMeta.storeId ?? existingRes.data?.store_id ?? null,
        store_name: storeMeta.storeName || existingRes.data?.store_name || "",
        status: "open",
        unread_count: prevUnread + 1,
        last_message: cleanText.slice(0, 300),
        last_sender: "user",
        last_message_at: now,
        ...(!existingRes.data ? { created_at: now } : {}),
      };

      const upsertRes = await supabaseClient
        .from("telegram_support_threads")
        .upsert([threadPatch], { onConflict: "chat_id" })
        .select()
        .single();
      if (upsertRes.error) throw upsertRes.error;

      const msgRes = await supabaseClient
        .from("telegram_support_messages")
        .insert([
          {
            id: msgId,
            chat_id: cid,
            sender_type: "user",
            sender_name: chatLabel || username || cid,
            text: cleanText,
            photo_file_id: photoFileId || "",
            created_at: now,
          },
        ])
        .select()
        .single();
      if (msgRes.error) throw msgRes.error;

      return {
        ok: true,
        thread: toFeThread(upsertRes.data),
        message: toFeMessage(msgRes.data),
      };
    } catch (err) {
      if (isSupportTableMissing(err)) return { ok: false, tableMissing: true };
      throw err;
    }
  }

  const db = readLocalDb();
  if (!Array.isArray(db.telegram_support_threads)) db.telegram_support_threads = [];
  if (!Array.isArray(db.telegram_support_messages)) db.telegram_support_messages = [];

  const idx = db.telegram_support_threads.findIndex((t) => String(t.chatId) === cid);
  const prev = idx >= 0 ? db.telegram_support_threads[idx] : null;
  const threadRecord = {
    chatId: cid,
    chatLabel: chatLabel || prev?.chatLabel || cid,
    username: username || prev?.username || "",
    storeId: storeMeta.storeId ?? prev?.storeId ?? null,
    storeName: storeMeta.storeName || prev?.storeName || "",
    status: "open",
    unreadCount: Number(prev?.unreadCount || 0) + 1,
    lastMessage: cleanText.slice(0, 300),
    lastSender: "user",
    lastMessageAt: now,
    createdAt: prev?.createdAt || now,
  };
  if (idx >= 0) db.telegram_support_threads[idx] = threadRecord;
  else db.telegram_support_threads.unshift(threadRecord);

  const msgRecord = {
    id: msgId,
    chatId: cid,
    senderType: "user",
    senderName: chatLabel || username || cid,
    text: cleanText,
    photoFileId: photoFileId || "",
    createdAt: now,
  };
  db.telegram_support_messages.push(msgRecord);
  writeLocalDb(db);

  return { ok: true, thread: toFeThread(threadRecord), message: toFeMessage(msgRecord) };
}

/** Lists all Telegram support threads ordered by latest message timestamp. */
export async function listSupportThreads() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("telegram_support_threads")
      .select("*")
      .order("last_message_at", { ascending: false });
    if (error) {
      if (isSupportTableMissing(error)) {
        return { threads: [], totalUnread: 0, tableMissing: true };
      }
      throw error;
    }
    const threads = (data || []).map(toFeThread);
    const totalUnread = threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0);
    return { threads, totalUnread, tableMissing: false };
  }

  const db = readLocalDb();
  const threads = (db.telegram_support_threads || [])
    .map(toFeThread)
    .sort((a, b) => String(b.lastMessageAt).localeCompare(String(a.lastMessageAt)));
  const totalUnread = threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0);
  return { threads, totalUnread, tableMissing: false };
}

/** Loads all messages for a thread and resets its unread count. */
export async function getSupportThreadMessages(chatId) {
  const cid = String(chatId || "").trim();
  if (isSupabaseConfigured) {
    const threadRes = await supabaseClient
      .from("telegram_support_threads")
      .select("*")
      .eq("chat_id", cid)
      .maybeSingle();
    if (threadRes.error) {
      if (isSupportTableMissing(threadRes.error)) {
        return { thread: null, messages: [], tableMissing: true };
      }
      throw threadRes.error;
    }
    if (!threadRes.data) return { thread: null, messages: [], tableMissing: false };

    if (Number(threadRes.data.unread_count || 0) > 0) {
      await supabaseClient
        .from("telegram_support_threads")
        .update({ unread_count: 0 })
        .eq("chat_id", cid);
      threadRes.data.unread_count = 0;
    }

    const msgRes = await supabaseClient
      .from("telegram_support_messages")
      .select("*")
      .eq("chat_id", cid)
      .order("created_at", { ascending: true });
    if (msgRes.error) throw msgRes.error;

    return {
      thread: toFeThread(threadRes.data),
      messages: (msgRes.data || []).map(toFeMessage),
      tableMissing: false,
    };
  }

  const db = readLocalDb();
  const idx = (db.telegram_support_threads || []).findIndex((t) => String(t.chatId) === cid);
  if (idx === -1) return { thread: null, messages: [], tableMissing: false };
  if (Number(db.telegram_support_threads[idx].unreadCount || 0) > 0) {
    db.telegram_support_threads[idx].unreadCount = 0;
    writeLocalDb(db);
  }
  const messages = (db.telegram_support_messages || [])
    .filter((m) => String(m.chatId) === cid)
    .map(toFeMessage)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  return {
    thread: toFeThread(db.telegram_support_threads[idx]),
    messages,
    tableMissing: false,
  };
}

function isStandaloneStickerEmoji(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed || trimmed.length > 12) return false;
  return /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)$/u.test(
    trimmed,
  );
}

/** Sends a SuperAdmin reply or sticker through the Telegram bot and appends it to the thread. */
export async function sendSupportAdminReply({ chatId, adminName = "SuperAdmin", text }) {
  const cid = String(chatId || "").trim();
  const cleanText = String(text || "").trim();
  if (!cid || !cleanText) {
    return { status: 400, error: "Javob matni kiritilishi shart" };
  }

  const now = new Date().toISOString();
  const msgId = `tgm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const platformToken = await getPlatformBotToken();
  const isSticker = isStandaloneStickerEmoji(cleanText);

  let delivered = false;
  let deliveryError = "";
  if (platformToken) {
    const formatted = isSticker
      ? cleanText
      : `💬 <b>AvtoStock Qo'llab-quvvatlash javobi:</b>\n\n${escapeTgHtml(cleanText)}`;
    const sendRes = await sendRawTelegramApi(platformToken, cid, formatted);
    delivered = Boolean(sendRes?.ok);
    if (!delivered) deliveryError = sendRes?.error || "Telegramga yuborishda xatolik";
  } else {
    deliveryError = "Platforma Telegram bot tokeni sozlanmagan";
  }

  if (isSupabaseConfigured) {
    const threadRes = await supabaseClient
      .from("telegram_support_threads")
      .select("*")
      .eq("chat_id", cid)
      .maybeSingle();
    if (threadRes.error) throw threadRes.error;
    if (!threadRes.data) return { status: 404, error: "Suhbat topilmadi" };

    const msgRes = await supabaseClient
      .from("telegram_support_messages")
      .insert([
        {
          id: msgId,
          chat_id: cid,
          sender_type: "admin",
          sender_name: adminName,
          text: cleanText,
          photo_file_id: "",
          created_at: now,
        },
      ])
      .select()
      .single();
    if (msgRes.error) throw msgRes.error;

    const updRes = await supabaseClient
      .from("telegram_support_threads")
      .update({
        unread_count: 0,
        last_message: cleanText.slice(0, 300),
        last_sender: "admin",
        last_message_at: now,
      })
      .eq("chat_id", cid)
      .select()
      .single();
    if (updRes.error) throw updRes.error;

    return {
      status: 200,
      thread: toFeThread(updRes.data),
      message: toFeMessage(msgRes.data),
      delivered,
      deliveryError,
    };
  }

  const db = readLocalDb();
  const idx = (db.telegram_support_threads || []).findIndex((t) => String(t.chatId) === cid);
  if (idx === -1) return { status: 404, error: "Suhbat topilmadi" };

  const msgRecord = {
    id: msgId,
    chatId: cid,
    senderType: "admin",
    senderName: adminName,
    text: cleanText,
    photoFileId: "",
    createdAt: now,
  };
  if (!Array.isArray(db.telegram_support_messages)) db.telegram_support_messages = [];
  db.telegram_support_messages.push(msgRecord);

  db.telegram_support_threads[idx] = {
    ...db.telegram_support_threads[idx],
    unreadCount: 0,
    lastMessage: cleanText.slice(0, 300),
    lastSender: "admin",
    lastMessageAt: now,
  };
  writeLocalDb(db);

  return {
    status: 200,
    thread: toFeThread(db.telegram_support_threads[idx]),
    message: toFeMessage(msgRecord),
    delivered,
    deliveryError,
  };
}

/** Updates a thread status ('open' or 'closed'). */
export async function updateSupportThreadStatus(chatId, status) {
  const cid = String(chatId || "").trim();
  const nextStatus = status === "closed" ? "closed" : "open";
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("telegram_support_threads")
      .update({ status: nextStatus, unread_count: 0 })
      .eq("chat_id", cid)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data ? toFeThread(data) : null;
  }

  const db = readLocalDb();
  const idx = (db.telegram_support_threads || []).findIndex((t) => String(t.chatId) === cid);
  if (idx === -1) return null;
  db.telegram_support_threads[idx] = {
    ...db.telegram_support_threads[idx],
    status: nextStatus,
    unreadCount: 0,
  };
  writeLocalDb(db);
  return toFeThread(db.telegram_support_threads[idx]);
}

/** Deletes a support chat thread and its messages. */
export async function deleteSupportThread(chatId) {
  const cid = String(chatId || "").trim();
  if (isSupabaseConfigured) {
    const { error } = await supabaseClient
      .from("telegram_support_threads")
      .delete()
      .eq("chat_id", cid);
    if (error) throw error;
    return true;
  }
  const db = readLocalDb();
  db.telegram_support_threads = (db.telegram_support_threads || []).filter(
    (t) => String(t.chatId) !== cid,
  );
  db.telegram_support_messages = (db.telegram_support_messages || []).filter(
    (m) => String(m.chatId) !== cid,
  );
  writeLocalDb(db);
  return true;
}

/** Fetches a Telegram photo binary safely using the platform bot token. */
export async function fetchTelegramPhotoBuffer(fileId) {
  const token = await getPlatformBotToken();
  if (!token || !fileId) return null;
  const infoRes = await fetch(
    `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
  );
  const info = await infoRes.json().catch(() => null);
  const filePath = info?.ok ? info?.result?.file_path : "";
  if (!filePath) return null;
  const fileRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
  if (!fileRes.ok) return null;
  const contentType = fileRes.headers.get("content-type") || "image/jpeg";
  const buffer = Buffer.from(await fileRes.arrayBuffer());
  return { buffer, contentType };
}
