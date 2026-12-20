import { isSupabaseConfigured, supabaseClient, readLocalDb, writeLocalDb } from "../db.js";
import { getStoreById } from "../tenant.js";
import { runSaasExpiryReminders } from "./expiryReminders.js";
import {
  CONNECTED_KEYBOARD,
  PLATFORM_TG_STORE_ID,
  REPORT_QUICK_INLINE,
  UNLINKED_KEYBOARD,
  appendTelegramLog,
  escapeTgHtml,
  getPlatformBotToken,
  getRawTelegramConfig,
  getTashkentDateTime,
  getTashkentOffsetDateStr,
  pollerState,
  sendRawTelegramApi,
  sendTelegramMessage,
  syncPlatformBotCommands,
  toFeTelegramConfig,
} from "./config.js";
import {
  buildBranchesStockMessage,
  buildCashboxMessage,
  buildControlSummaryMessage,
  buildDailyReportMessage,
  buildDebtorsMessages,
  buildLowStockMessages,
  buildPeriodReportMessage,
  buildProductSearchMessages,
  buildReturnsSummaryMessage,
} from "./reports.js";
import {
  authenticateBotStoreUser,
  bindStoreToChat,
  disconnectStoreTelegram,
  findStoresByChatId,
  getChatLoginState,
  normalizeButtonToCommand,
  setChatLoginState,
} from "./chatBinding.js";

async function buildMessagesForReportCmd(storeId, cmd) {
  if (cmd === "/ombor") return { messages: await buildLowStockMessages(storeId), inline: false };
  if (cmd === "/qarzlar") return { messages: await buildDebtorsMessages(storeId), inline: false };
  if (cmd === "/kassa") return { messages: [await buildCashboxMessage(storeId)], inline: true };
  if (cmd === "/nazorat")
    return { messages: [await buildControlSummaryMessage(storeId)], inline: true };
  if (cmd === "/vozvrat")
    return { messages: [await buildReturnsSummaryMessage(storeId)], inline: false };
  if (cmd === "/filiallar")
    return { messages: [await buildBranchesStockMessage(storeId)], inline: false };
  if (cmd === "/kecha") {
    return {
      messages: [await buildDailyReportMessage(storeId, getTashkentOffsetDateStr(-1))],
      inline: true,
    };
  }
  if (cmd === "/hafta") {
    return { messages: [await buildPeriodReportMessage(storeId, 7)], inline: true };
  }
  if (cmd === "/oylik") {
    return { messages: [await buildPeriodReportMessage(storeId, 30)], inline: true };
  }
  return { messages: [await buildDailyReportMessage(storeId)], inline: true };
}

async function dispatchSearchQuery(platformToken, chatId, query) {
  await setChatLoginState(chatId, "");
  const storeIds = await findStoresByChatId(chatId);
  if (storeIds.length === 0) {
    if (platformToken) {
      await setChatLoginState(chatId, "step:login");
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `Siz hali do'koningizga ulanmagansiz.\nDo'kon Admin <b>Login</b> ingizni kiriting:`,
        { reply_markup: UNLINKED_KEYBOARD },
      );
    }
    return;
  }

  for (const sid of storeIds) {
    if (!platformToken) continue;
    try {
      const messages = await buildProductSearchMessages(sid, query);
      for (let i = 0; i < messages.length; i += 1) {
        const isLast = i === messages.length - 1;
        await sendRawTelegramApi(
          platformToken,
          chatId,
          messages[i],
          isLast ? { reply_markup: CONNECTED_KEYBOARD } : {},
        );
      }
    } catch (err) {
      console.error(`❌ Bot qidiruv xatosi (${sid}):`, err?.message || err);
    }
  }
}

function buildBotHelpText() {
  return [
    `🤖 <b>AvtoStock Bot — Tezkor qo'llanma</b>`,
    ``,
    `📊 /hisobot — Bugungi savdo, kassa va sof foyda`,
    `⬅️ /kecha — Kechagi kunlik hisobot`,
    `📅 /hafta — 7 kunlik hisobot va TOP-5 tovar`,
    `🗓 /oylik — 30 kunlik oylik hisobot`,
    `💰 /kassa — Kassa qoldig'i va foyda tafsiloti`,
    `🔍 /qidir <i>so'z</i> — Tovar narxi va filial qoldig'ini topish`,
    `🛡 /nazorat — Ochiq smenalar, kamomad va audit`,
    `📦 /ombor — Kam qolgan va tugagan tovarlar`,
    `💳 /qarzlar — Qarzdor mijozlar ro'yxati`,
    `↩️ /vozvrat — Bugungi qaytarishlar`,
    `🔄 /filiallar — Filiallar kesimidagi qoldiq`,
    ``,
    `💡 <i>Maslahat:</i> Istalgan tovar nomi, mashina rusumi yoki kodini to'g'ridan-to'g'ri yozib yuboring (masalan: <code>Cobalt</code>) — narx va qoldig'ini darrov chiqarib beraman!`,
  ].join("\n");
}

async function dispatchReportCommand(platformToken, chatId, cmd) {
  await setChatLoginState(chatId, "");
  const storeIds = await findStoresByChatId(chatId);
  if (storeIds.length === 0) {
    if (platformToken) {
      await setChatLoginState(chatId, "step:login");
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `Siz hali do'koningizga ulanmagansiz.\nDo'kon Admin <b>Login</b> ingizni kiriting:`,
        { reply_markup: UNLINKED_KEYBOARD },
      );
    }
    return;
  }

  for (const sid of storeIds) {
    if (!platformToken) continue;
    try {
      const { messages, inline } = await buildMessagesForReportCmd(sid, cmd);
      for (let i = 0; i < messages.length; i += 1) {
        const isLast = i === messages.length - 1;
        const markup = isLast
          ? { reply_markup: inline ? REPORT_QUICK_INLINE : CONNECTED_KEYBOARD }
          : {};
        const sendRes = await sendRawTelegramApi(platformToken, chatId, messages[i], markup);
        if (!sendRes.ok) {
          console.error(`❌ Bot hisobot yubora olmadi (${sid}, ${cmd}):`, sendRes.error);
        }
      }
    } catch (err) {
      console.error(`❌ Bot hisobot xatosi (${sid}, ${cmd}):`, err?.message || err);
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `⚠️ Hisobotni tayyorlashda xatolik yuz berdi. Birozdan so'ng qayta urinib ko'ring.`,
        { reply_markup: CONNECTED_KEYBOARD },
      ).catch(() => undefined);
    }
  }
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
    const callbackMap = {
      "rep:today": "/hisobot",
      "rep:yesterday": "/kecha",
      "rep:weekly": "/hafta",
      "rep:monthly": "/oylik",
      "rep:cashbox": "/kassa",
      "rep:audit": "/nazorat",
    };
    if (cq.data && callbackMap[cq.data] && chatId && platformToken) {
      await dispatchReportCommand(platformToken, chatId, callbackMap[cq.data]);
      return { handled: true };
    }
  }

  const msg = update?.message || update?.edited_message;
  if (!msg || !msg.chat?.id) return { handled: false };

  const chatId = String(msg.chat.id);
  const text = String(msg.text || "").trim();
  if (!text) return { handled: false };

  const chatLabel =
    [msg.from?.first_name, msg.from?.last_name, msg.from?.username ? `@${msg.from.username}` : ""]
      .filter(Boolean)
      .join(" ") ||
    msg.chat?.title ||
    chatId;

  if (text.startsWith("/start")) {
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
      await sendRawTelegramApi(
        platformToken,
        chatId,
        `👋 Assalomu alaykum!\n\nSiz ulangan do'kon(lar): <b>${escapeTgHtml(names.join(", "))}</b>\nPastdagi tugmalardan kerakli bo'limni bosing yoki tovar nomini yozing (masalan: <code>Cobalt</code>) 👇`,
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

  const cmd = normalizeButtonToCommand(text);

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
    for (const sid of linked) {
      await disconnectStoreTelegram(sid);
    }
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

  if (
    [
      "/hisobot",
      "/kecha",
      "/hafta",
      "/oylik",
      "/kassa",
      "/nazorat",
      "/ombor",
      "/qarzlar",
      "/vozvrat",
      "/filiallar",
    ].includes(cmd)
  ) {
    await dispatchReportCommand(platformToken, chatId, cmd);
    return { handled: true };
  }

  if (cmd === "/yordam") {
    await setChatLoginState(chatId, "");
    if (platformToken) {
      await sendRawTelegramApi(platformToken, chatId, buildBotHelpText(), {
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
        await sendRawTelegramApi(
          platformToken,
          chatId,
          `🔍 Qidirmoqchi bo'lgan <b>tovar nomi, mashina rusumi, SKU yoki shtrix-kod</b>ni yozing:\n<i>(Masalan: Cobalt yoki 5W-30)</i>`,
          { reply_markup: CONNECTED_KEYBOARD },
        );
      }
    }
    return { handled: true };
  }

  const loginState = await getChatLoginState(chatId);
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
    const candidateLogin = loginState.slice("step:pass:".length);
    const password = text;
    await setChatLoginState(chatId, "");

    if (platformToken && msg.message_id) {
      await fetch(`https://api.telegram.org/bot${platformToken}/deleteMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, message_id: msg.message_id }),
      }).catch(() => undefined);
    }

    const auth = await authenticateBotStoreUser(candidateLogin, password);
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

export async function checkStoreConnectUpdates(storeId) {
  const { config } = await getRawTelegramConfig(storeId);
  if (config.chatId && config.chatId.trim()) {
    return { connected: true, config: toFeTelegramConfig(config, { maskToken: true }) };
  }
  if (pollerState.active) {
    return { connected: false, config: toFeTelegramConfig(config, { maskToken: true }) };
  }

  const token = await getPlatformBotToken();
  if (!token) {
    return { connected: false, config: toFeTelegramConfig(config, { maskToken: true }) };
  }

  try {
    const whResp = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const whBody = await whResp.json().catch(() => ({}));
    if (whBody?.ok && whBody?.result?.url) {
      return { connected: false, config: toFeTelegramConfig(config, { maskToken: true }) };
    }

    const updResp = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=50`);
    const updBody = await updResp.json().catch(() => ({}));
    if (updBody?.ok && Array.isArray(updBody.result)) {
      let maxUpdateId = 0;
      for (const u of updBody.result) {
        if (u.update_id > maxUpdateId) maxUpdateId = u.update_id;
        await handleIncomingTelegramUpdate(u);
      }
      if (maxUpdateId > 0) {
        await fetch(
          `https://api.telegram.org/bot${token}/getUpdates?offset=${maxUpdateId + 1}&limit=1`,
        ).catch(() => undefined);
      }
    }
  } catch {
    // ignore transient network errors
  }

  const { config: refreshed } = await getRawTelegramConfig(storeId);
  return {
    connected: Boolean(refreshed.chatId && refreshed.chatId.trim()),
    config: toFeTelegramConfig(refreshed, { maskToken: true }),
  };
}

export function startTelegramBotPoller() {
  if (pollerState.started || process.env.NODE_ENV === "test" || process.env.VERCEL) return;
  pollerState.started = true;

  let offset = 0;
  let lastCommandsToken = "";

  const loop = async () => {
    while (pollerState.started) {
      try {
        const token = await getPlatformBotToken();
        if (!token) {
          pollerState.active = false;
          await new Promise((r) => setTimeout(r, 10000));
          continue;
        }

        const whResp = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
        const whBody = await whResp.json().catch(() => ({}));
        if (whBody?.ok && whBody?.result?.url) {
          pollerState.active = false;
          await new Promise((r) => setTimeout(r, 30000));
          continue;
        }

        if (lastCommandsToken !== token) {
          lastCommandsToken = token;
          await syncPlatformBotCommands(token);
        }

        pollerState.active = true;
        const updResp = await fetch(
          `https://api.telegram.org/bot${token}/getUpdates?timeout=25&offset=${offset}&limit=50`,
        );
        const updBody = await updResp.json().catch(() => ({}));
        if (updBody?.ok && Array.isArray(updBody.result)) {
          for (const u of updBody.result) {
            if (u.update_id >= offset) offset = u.update_id + 1;
            await handleIncomingTelegramUpdate(u).catch((err) => {
              console.warn("⚠️ Telegram update qayta ishlash xatosi:", err?.message || err);
            });
          }
        } else {
          if (updResp.status === 409) {
            pollerState.active = false;
            await new Promise((r) => setTimeout(r, 15000));
          } else {
            if (updBody?.description) {
              console.warn("⚠️ Telegram polling javobi:", updBody.description);
            }
            await new Promise((r) => setTimeout(r, 5000));
          }
        }
      } catch {
        pollerState.active = false;
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  };

  void loop();
}

export async function runDailyTelegramCron() {
  const { dateStr, hour, minute = 0 } = getTashkentDateTime();
  const sentStores = [];

  let configs = [];
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseClient
        .from("telegram_configs")
        .select("*")
        .eq("enabled", true)
        .eq("daily_report_enabled", true);
      if (!error && data) {
        configs = data
          .filter(
            (row) => row.store_id !== PLATFORM_TG_STORE_ID && !row.store_id.startsWith("__chat_"),
          )
          .map((row) => ({
            storeId: row.store_id,
            ...toFeTelegramConfig(row, { maskToken: false }),
          }));
      }
    } catch {
      return [];
    }
  } else {
    const db = readLocalDb();
    const map = db.telegram_configs || {};
    configs = Object.entries(map)
      .filter(
        ([sid, cfg]) =>
          sid !== PLATFORM_TG_STORE_ID &&
          !sid.startsWith("__chat_") &&
          cfg?.enabled &&
          cfg?.dailyReportEnabled !== false,
      )
      .map(([storeId, cfg]) => ({
        storeId,
        ...toFeTelegramConfig(cfg, { maskToken: false }),
      }));
  }

  for (const cfg of configs) {
    if (cfg.lastDailyReportDate === dateStr) continue;
    if (hour * 60 + minute + 10 < cfg.dailyReportHour * 60) continue;

    const store = await getStoreById(cfg.storeId).catch(() => null);
    if (!store || !store.active) continue;
    if (Array.isArray(store.allowedModules) && !store.allowedModules.includes("/telegram")) {
      continue;
    }

    const msg = await buildDailyReportMessage(cfg.storeId, dateStr);
    const res = await sendTelegramMessage(cfg.storeId, msg, "daily");
    if (res.ok) {
      sentStores.push(cfg.storeId);
      if (isSupabaseConfigured) {
        await supabaseClient
          .from("telegram_configs")
          .update({ last_daily_report_date: dateStr })
          .eq("store_id", cfg.storeId);
      } else {
        const db = readLocalDb();
        if (db.telegram_configs?.[cfg.storeId]) {
          db.telegram_configs[cfg.storeId].lastDailyReportDate = dateStr;
          writeLocalDb(db);
        }
      }
    }
  }

  if (hour >= 9) {
    await runSaasExpiryReminders().catch(() => undefined);
  }

  return sentStores;
}
