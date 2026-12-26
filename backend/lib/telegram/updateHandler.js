import {
  CONNECTED_KEYBOARD,
  UNLINKED_REPLY_KEYBOARD,
  escapeTgHtml,
  getPlatformBotToken,
  sendRawTelegramApi,
} from "./config.js";
import {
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
  promptUnlinkedLogin,
  resolveChatBusinessType,
} from "./updateDispatchers.js";
import {
  enterSupportMode,
  handlePasswordStep,
  handleStartCommand,
  handleSupportSubmission,
} from "./updateFlows.js";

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
    if (cq.data === "tg_login_start" && chatId) {
      const existing = await findStoresByChatId(chatId);
      if (existing.length > 0 && platformToken) {
        await setChatLoginState(chatId, "step:login");
        await sendRawTelegramApi(
          platformToken,
          chatId,
          `🔐 Do'koningiz <b>Login</b> (yoki Email) ini yuboring:\n<i>Masalan: admin@avtostock.uz yoki do'kon logini</i>\n\nBekor qilish uchun /start yuboring.`,
        );
      } else {
        await promptUnlinkedLogin(platformToken, chatId);
      }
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
    const existing = await findStoresByChatId(chatId);
    if (existing.length > 0) {
      await setChatLoginState(chatId, "");
      if (platformToken) {
        await sendRawTelegramApi(
          platformToken,
          chatId,
          `Kerakli bo'limni pastdagi tugmalardan tanlang 👇`,
          { reply_markup: CONNECTED_KEYBOARD },
        );
      }
    } else {
      await promptUnlinkedLogin(platformToken, chatId);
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
    const existing = await findStoresByChatId(chatId);
    if (existing.length === 0) {
      await promptUnlinkedLogin(platformToken, chatId);
      return { handled: true };
    }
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
    const linked = await findStoresByChatId(chatId);
    if (linked.length === 0) {
      await promptUnlinkedLogin(platformToken, chatId);
      return { handled: true };
    }
    await setChatLoginState(chatId, "");
    for (const sid of linked) await disconnectStoreTelegram(sid);
    if (platformToken) {
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `🔓 Telegram hisobingiz do'kondan uzildi. Qayta ulanish uchun dastur orqali ulang yoki adminga murojaat qiling.`,
        { reply_markup: UNLINKED_REPLY_KEYBOARD },
      );
    }
    return { handled: true };
  }

  if (REPORT_COMMANDS.has(cmd)) {
    await dispatchReportCommand(platformToken, chatId, cmd);
    return { handled: true };
  }

  if (cmd === "/yordam") {
    const existing = await findStoresByChatId(chatId);
    if (existing.length === 0) {
      await promptUnlinkedLogin(platformToken, chatId);
      return { handled: true };
    }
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
    const existing = await findStoresByChatId(chatId);
    if (existing.length === 0) {
      await promptUnlinkedLogin(platformToken, chatId);
      return { handled: true };
    }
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
  if (existingStores.length > 0) {
    if (platformToken) {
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
    }
    return { handled: true };
  }

  // Do'konga ulanmagan foydalanuvchilar uchun faqat adminga murojaat ishlaydi
  await setChatLoginState(chatId, "step:support");
  if (!text.startsWith("/")) {
    await handleSupportSubmission(platformToken, {
      chatId,
      chatLabel,
      username,
      text,
      photoFileId,
    });
  } else {
    await promptUnlinkedLogin(platformToken, chatId);
  }
  return { handled: true };
}
