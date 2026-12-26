import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "../db.js";
import { escapeTgHtml, getPlatformBotToken, sendRawTelegramApi } from "./config.js";
import { toFeThread, toFeMessage } from "./supportChat.js";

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
