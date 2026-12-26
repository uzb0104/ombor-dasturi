import { isSupabaseConfigured, readLocalDb, supabaseClient } from "../db.js";
import { getStoreById } from "../tenant.js";
import {
  CONNECTED_KEYBOARD,
  PLATFORM_TG_STORE_ID,
  SUPPORT_MODE_KEYBOARD,
  UNLINKED_KEYBOARD,
  appendTelegramLog,
  escapeTgHtml,
  getPlatformBotToken,
  sendRawTelegramApi,
} from "./config.js";
import { recordIncomingSupportMessage } from "./supportChat.js";
import { buildDailyReportMessage } from "./reports.js";
import {
  authenticateBotStoreUser,
  bindStoreToChat,
  disconnectStoreTelegram,
  findStoresByChatId,
  getChatLoginState,
  normalizeButtonToCommand,
  setChatLoginState,
} from "./chatBinding.js";
import {
  CALLBACK_CMD_MAP,
  REPORT_COMMANDS,
  buildBotHelpText,
  dispatchReportCommand,
  dispatchSearchQuery,
  resolveChatBusinessType,
} from "./updateDispatchers.js";

async function handleStartCommand(platformToken, chatId, chatLabel, text) {
  await setChatLoginState(chatId, "");
  const parts = text.split(/\s+/);
  const code = (parts[1] || "").trim();

  if (code) {
    let targetStoreId = null;
    if (isSupabaseConfigured) {
      const { data } = await supabaseClient
        .from("telegram_configs")
        .select("store_id")
        .eq("connect_code", code)
        .maybeSingle();
      if (data?.store_id && !data.store_id.startsWith("__chat_")) {
        const bindRes = await bindStoreToChat(data.store_id, chatId, chatLabel);
        if (bindRes.ok) targetStoreId = data.store_id;
      }
    } else {
      const db = readLocalDb();
      for (const [sid, cfg] of Object.entries(db.telegram_configs || {})) {
        if (
          sid !== PLATFORM_TG_STORE_ID &&
          !sid.startsWith("__chat_") &&
          cfg?.connectCode === code
        ) {
          const bindRes = await bindStoreToChat(sid, chatId, chatLabel);
          if (bindRes.ok) targetStoreId = sid;
          break;
        }
      }
    }

    if (targetStoreId && platformToken) {
      const store = await getStoreById(targetStoreId).catch(() => null);
      const storeName = store?.name || "Do'kon";
      const welcome = [
        `✅ <b>${escapeTgHtml(storeName)}</b> AvtoStock botiga muvaffaqiyatli ulandi!`,
        ``,
        `Quyidagi tugmalar orqali barcha ma'lumotlarni shu yerning o'zida ko'rishingiz mumkin 👇`,
      ].join("\n");
      await sendRawTelegramApi(platformToken, chatId, welcome, {
        reply_markup: CONNECTED_KEYBOARD,
      });
      await appendTelegramLog(targetStoreId, {
        type: "connect",
        message: `Ulandi: ${chatLabel} (${chatId})`,
        status: "sent",
      });
      return { handled: true, linkedStoreId: targetStoreId };
    }
  }

  const linkedStores = await findStoresByChatId(chatId);
  if (linkedStores.length > 0 && platformToken) {
    const names = [];
    for (const sid of linkedStores) {
      const st = await getStoreById(sid).catch(() => null);
      names.push(st?.name || sid);
    }
    const bt = await resolveChatBusinessType(chatId);
    const sample =
      bt === "construction"
        ? " (masalan: <code>Sement</code>)"
        : bt === "general"
          ? ""
          : " (masalan: <code>Cobalt</code>)";
    await sendRawTelegramApi(
      platformToken,
      chatId,
      `👋 Assalomu alaykum!\n\nSiz ulangan do'kon(lar): <b>${escapeTgHtml(names.join(", "))}</b>\nPastdagi tugmalardan kerakli bo'limni bosing yoki tovar nomini yozing${sample} 👇`,
      { reply_markup: CONNECTED_KEYBOARD },
    );
    return { handled: true };
  }

  if (platformToken) {
    await setChatLoginState(chatId, "step:login");
    await sendRawTelegramApi(
      platformToken,
      chatId,
      [
        `👋 <b>AvtoStock</b> botiga xush kelibsiz!`,
        ``,
        `Botdan foydalanish uchun do'kon Admin <b>Login</b> (yoki Email) ingizni yuboring:`,
        `<i>(Masalan: sergeli_admin)</i>`,
      ].join("\n"),
      { reply_markup: UNLINKED_KEYBOARD },
    );
  }
  return { handled: true };
}

async function handlePasswordStep(platformToken, chatId, chatLabel, msg, candidateLogin) {
  await setChatLoginState(chatId, "");
  if (platformToken && msg.message_id) {
    await fetch(`https://api.telegram.org/bot${platformToken}/deleteMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, message_id: msg.message_id }),
    }).catch(() => undefined);
  }

  const auth = await authenticateBotStoreUser(candidateLogin, String(msg.text || "").trim());
  if (!auth.ok) {
    if (platformToken) {
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `${auth.error}\n\nQayta urinish uchun login yuboring yoki /start bosing.`,
        { reply_markup: UNLINKED_KEYBOARD },
      );
      await setChatLoginState(chatId, "step:login");
    }
    return { handled: true };
  }

  const bindRes = await bindStoreToChat(auth.store.id, chatId, chatLabel);
  if (!bindRes.ok) {
    if (platformToken) {
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `⚠️ Do'konni bazaga ulashda xatolik yuz berdi (${escapeTgHtml(bindRes.error || "DB xatosi")}).`,
        { reply_markup: UNLINKED_KEYBOARD },
      );
    }
    return { handled: true };
  }
  await appendTelegramLog(auth.store.id, {
    type: "connect",
    message: `Bot orqali kirdi: ${auth.user.name} (${chatLabel})`,
    status: "sent",
  });

  if (platformToken) {
    const report = await buildDailyReportMessage(auth.store.id).catch(() => "");
    const bodyMsg = report
      ? `✅ <b>${escapeTgHtml(auth.store.name)}</b> muvaffaqiyatli ulandi!\n\n${report}`
      : `✅ <b>${escapeTgHtml(auth.store.name)}</b> muvaffaqiyatli ulandi! Pastdagi tugmalardan hisobot olishingiz mumkin 👇`;
    await sendRawTelegramApi(platformToken, chatId, bodyMsg, {
      reply_markup: CONNECTED_KEYBOARD,
    });
  }
  return { handled: true, linkedStoreId: auth.store.id };
}

async function enterSupportMode(platformToken, chatId) {
  await setChatLoginState(chatId, "step:support");
  if (!platformToken) return;
  await sendRawTelegramApi(
    platformToken,
    chatId,
    [
      `💬 <b>Adminga murojaat bo'limi</b>`,
      ``,
      `Savolingiz, taklifingiz yoki xatolik skrinshotini shu yerga yozib yuboring — xabaringiz SuperAdmin paneliga tushadi va javob shu chatga keladi.`,
      ``,
      `<i>Asosiy menyuga qaytish uchun «⬅️ Asosiy menyu» tugmasini bosing.</i>`,
    ].join("\n"),
    { reply_markup: SUPPORT_MODE_KEYBOARD },
  );
}

async function handleSupportSubmission(
  platformToken,
  { chatId, chatLabel, username, text, photoFileId },
) {
  const res = await recordIncomingSupportMessage({
    chatId,
    chatLabel,
    username,
    text,
    photoFileId,
  });
  if (!platformToken) return;
  if (res.tableMissing) {
    await sendRawTelegramApi(
      platformToken,
      chatId,
      `⚠️ Murojaatlar jadvali hali bazada yaratilmagan. Iltimos, administratorga xabar bering.`,
      { reply_markup: SUPPORT_MODE_KEYBOARD },
    );
    return;
  }
  await sendRawTelegramApi(
    platformToken,
    chatId,
    [
      `✅ <b>Xabaringiz adminga yuborildi!</b>`,
      `Tez orada javob shu yerga keladi.`,
      ``,
      `Yana qo'shimcha ma'lumot yuborishingiz yoki <b>«⬅️ Asosiy menyu»</b> tugmasini bosishingiz mumkin.`,
    ].join("\n"),
    { reply_markup: SUPPORT_MODE_KEYBOARD },
  );
}

export async function handleIncomingTelegramUpdate(update) {
  const platformToken = await getPlatformBotToken();

  if (update?.callback_query) {
    const cq = update.callback_query;
    const chatId = String(cq.message?.chat?.id || cq.from?.id || "");
    if (platformToken && cq.id) {
      await fetch(`https://api.telegram.org/bot${platformToken}/answerCallbackQuery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callback_query_id: cq.id }),
      }).catch(() => undefined);
    }
    if (cq.data === "tg_login_start" && chatId && platformToken) {
      await setChatLoginState(chatId, "step:login");
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `🔐 Do'koningiz <b>Login</b> (yoki Email) ini yuboring:\n<i>Masalan: admin@avtostock.uz yoki do'kon logini</i>\n\nBekor qilish uchun /start yuboring.`,
      );
      return { handled: true };
    }
    if (cq.data === "tg_support_start" && chatId) {
      await enterSupportMode(platformToken, chatId);
      return { handled: true };
    }
    if (cq.data && CALLBACK_CMD_MAP[cq.data] && chatId && platformToken) {
      await dispatchReportCommand(platformToken, chatId, CALLBACK_CMD_MAP[cq.data]);
      return { handled: true };
    }
  }

  const msg = update?.message || update?.edited_message;
  if (!msg || !msg.chat?.id) return { handled: false };

  const chatId = String(msg.chat.id);
  const sticker = msg.sticker;
  const stickerPhotoId = sticker
    ? !sticker.is_animated && !sticker.is_video
      ? String(sticker.file_id || "")
      : String(sticker.thumbnail?.file_id || sticker.thumb?.file_id || "")
    : "";
  const photoFileId =
    Array.isArray(msg.photo) && msg.photo.length > 0
      ? String(msg.photo[msg.photo.length - 1].file_id || "")
      : stickerPhotoId;
  const text = String(
    msg.text || msg.caption || (sticker ? sticker.emoji || "[Stiker]" : ""),
  ).trim();
  if (!text && !photoFileId) return { handled: false };

  const chatLabel =
    [msg.from?.first_name, msg.from?.last_name, msg.from?.username ? `@${msg.from.username}` : ""]
      .filter(Boolean)
      .join(" ") ||
    msg.chat?.title ||
    chatId;
  const username = msg.from?.username ? `@${msg.from.username}` : "";

  if (text.startsWith("/start")) {
    return handleStartCommand(platformToken, chatId, chatLabel, text);
  }

  const cmd = text ? normalizeButtonToCommand(text) : "";
  if (cmd === "/menyu") {
    await setChatLoginState(chatId, "");
    const existing = await findStoresByChatId(chatId);
    if (platformToken) {
      if (existing.length > 0) {
        await sendRawTelegramApi(
          platformToken,
          chatId,
          `Kerakli bo'limni pastdagi tugmalardan tanlang 👇`,
          { reply_markup: CONNECTED_KEYBOARD },
        );
      } else {
        await sendRawTelegramApi(
          platformToken,
          chatId,
          `Asosiy menyu. Do'koningizga ulanish yoki adminga yozish uchun tanlang 👇`,
          { reply_markup: UNLINKED_KEYBOARD },
        );
      }
    }
    return { handled: true };
  }

  if (cmd === "/murojaat") {
    await enterSupportMode(platformToken, chatId);
    const extraText = text.startsWith("💬") ? "" : text.replace(/^\/murojaat(?:@\S+)?/i, "").trim();
    if (extraText || photoFileId) {
      await handleSupportSubmission(platformToken, {
        chatId,
        chatLabel,
        username,
        text: extraText,
        photoFileId,
      });
    }
    return { handled: true };
  }

  if (cmd === "/ulash") {
    await setChatLoginState(chatId, "step:login");
    if (platformToken) {
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `🏪 Qaysi do'konni ulamoqchisiz? Admin <b>Login</b> (yoki Email) ingizni kiriting:`,
      );
    }
    return { handled: true };
  }

  if (cmd === "/uzish") {
    await setChatLoginState(chatId, "");
    const linked = await findStoresByChatId(chatId);
    for (const sid of linked) await disconnectStoreTelegram(sid);
    if (platformToken) {
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `🔓 Telegram hisobingiz do'kondan uzildi. Qayta ulanish uchun /start bosing.`,
        { reply_markup: { remove_keyboard: true } },
      );
    }
    return { handled: true };
  }

  if (REPORT_COMMANDS.has(cmd)) {
    await dispatchReportCommand(platformToken, chatId, cmd);
    return { handled: true };
  }

  if (cmd === "/yordam") {
    await setChatLoginState(chatId, "");
    if (platformToken) {
      const bt = await resolveChatBusinessType(chatId);
      await sendRawTelegramApi(platformToken, chatId, buildBotHelpText(bt), {
        reply_markup: CONNECTED_KEYBOARD,
      });
    }
    return { handled: true };
  }

  if (cmd === "/qidir") {
    const inlineQuery = text.startsWith("🔍") ? "" : text.replace(/^\/qidir(?:@\S+)?/i, "").trim();
    if (inlineQuery) {
      await dispatchSearchQuery(platformToken, chatId, inlineQuery);
    } else {
      await setChatLoginState(chatId, "step:search");
      if (platformToken) {
        const bt = await resolveChatBusinessType(chatId);
        const searchPrompt =
          bt === "construction"
            ? `🔍 Qidirmoqchi bo'lgan <b>tovar nomi, SKU yoki shtrix-kod</b>ni yozing:\n<i>(Masalan: Sement yoki Kabel)</i>`
            : bt === "general"
              ? `🔍 Qidirmoqchi bo'lgan <b>tovar nomi, SKU yoki shtrix-kod</b>ni yozing:`
              : `🔍 Qidirmoqchi bo'lgan <b>tovar nomi, mashina rusumi, SKU yoki shtrix-kod</b>ni yozing:\n<i>(Masalan: Cobalt yoki 5W-30)</i>`;
        await sendRawTelegramApi(platformToken, chatId, searchPrompt, {
          reply_markup: CONNECTED_KEYBOARD,
        });
      }
    }
    return { handled: true };
  }

  const loginState = await getChatLoginState(chatId);
  if (loginState === "step:support") {
    await handleSupportSubmission(platformToken, {
      chatId,
      chatLabel,
      username,
      text,
      photoFileId,
    });
    return { handled: true };
  }

  if (
    msg.reply_to_message?.from?.is_bot &&
    String(msg.reply_to_message?.text || "").includes("AvtoStock Qo'llab-quvvatlash")
  ) {
    await handleSupportSubmission(platformToken, {
      chatId,
      chatLabel,
      username,
      text,
      photoFileId,
    });
    return { handled: true };
  }
  if (loginState === "step:login") {
    const candidateLogin = text.trim();
    await setChatLoginState(chatId, `step:pass:${candidateLogin}`);
    if (platformToken) {
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `🔒 Endi <b>${escapeTgHtml(candidateLogin)}</b> uchun parolni kiriting:`,
      );
    }
    return { handled: true };
  }

  if (loginState.startsWith("step:pass:")) {
    return handlePasswordStep(
      platformToken,
      chatId,
      chatLabel,
      msg,
      loginState.slice("step:pass:".length),
    );
  }

  if (loginState === "step:search") {
    await dispatchSearchQuery(platformToken, chatId, text);
    return { handled: true };
  }

  const existingStores = await findStoresByChatId(chatId);
  if (platformToken) {
    if (existingStores.length > 0) {
      if (!text.startsWith("/") && text.trim().length >= 2) {
        await dispatchSearchQuery(platformToken, chatId, text);
      } else {
        await sendRawTelegramApi(
          platformToken,
          chatId,
          `Kerakli bo'limni pastdagi tugmalardan tanlang yoki tovar nomini yozing 👇`,
          { reply_markup: CONNECTED_KEYBOARD },
        );
      }
    } else {
      await setChatLoginState(chatId, "step:login");
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `Do'koningizga ulanish uchun Admin <b>Login</b> (yoki Email) ingizni kiriting:`,
        { reply_markup: UNLINKED_KEYBOARD },
      );
    }
  }
  return { handled: true };
}
