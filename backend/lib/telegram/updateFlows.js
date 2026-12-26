import { isSupabaseConfigured, readLocalDb, supabaseClient } from "../db.js";
import { getStoreById } from "../tenant.js";
import {
  CONNECTED_KEYBOARD,
  PLATFORM_TG_STORE_ID,
  SUPPORT_MODE_KEYBOARD,
  UNLINKED_REPLY_KEYBOARD,
  appendTelegramLog,
  escapeTgHtml,
  sendRawTelegramApi,
} from "./config.js";
import { recordIncomingSupportMessage } from "./supportChat.js";
import { buildDailyReportMessage } from "./reports.js";
import {
  authenticateBotStoreUser,
  bindStoreToChat,
  findStoresByChatId,
  setChatLoginState,
} from "./chatBinding.js";
import { resolveChatBusinessType } from "./updateDispatchers.js";

async function canStoreUseTelegramBot(storeId) {
  const store = await getStoreById(storeId).catch(() => null);
  if (!store || !store.active) return { ok: false, store: null };
  if (Array.isArray(store.allowedModules) && !store.allowedModules.includes("/telegram")) {
    return { ok: false, store };
  }
  return { ok: true, store };
}

/** Handles /start with deep-link binding or restricted welcome info. */
export async function handleStartCommand(platformToken, chatId, chatLabel, text) {
  await setChatLoginState(chatId, "");
  const parts = text.split(/\s+/);
  const code = (parts[1] || "").trim();

  if (code) {
    let candidateStoreId = null;
    if (isSupabaseConfigured) {
      const { data } = await supabaseClient
        .from("telegram_configs")
        .select("store_id")
        .eq("connect_code", code)
        .maybeSingle();
      if (data?.store_id && !data.store_id.startsWith("__chat_")) {
        candidateStoreId = data.store_id;
      }
    } else {
      const db = readLocalDb();
      for (const [sid, cfg] of Object.entries(db.telegram_configs || {})) {
        if (
          sid !== PLATFORM_TG_STORE_ID &&
          !sid.startsWith("__chat_") &&
          cfg?.connectCode === code
        ) {
          candidateStoreId = sid;
          break;
        }
      }
    }

    if (candidateStoreId) {
      const eligibility = await canStoreUseTelegramBot(candidateStoreId);
      if (!eligibility.ok) {
        await setChatLoginState(chatId, "step:support");
        if (platformToken) {
          await sendRawTelegramApi(
            platformToken,
            chatId,
            `⛔ Ushbu do'kon hali faollashtirilmagan yoki Telegram bot ruxsati yoqilmagan.\n\nSavol bo'lsa adminga yozishingiz mumkin 👇`,
            { reply_markup: UNLINKED_REPLY_KEYBOARD },
          );
        }
        return { handled: true };
      }

      const bindRes = await bindStoreToChat(candidateStoreId, chatId, chatLabel);
      if (bindRes.ok) {
        if (platformToken) {
          const storeName = eligibility.store?.name || "Do'kon";
          const welcome = [
            `✅ <b>${escapeTgHtml(storeName)}</b> AvtoStock botiga muvaffaqiyatli ulandi!`,
            ``,
            `Quyidagi tugmalar orqali barcha ma'lumotlarni shu yerning o'zida ko'rishingiz mumkin 👇`,
          ].join("\n");
          await sendRawTelegramApi(platformToken, chatId, welcome, {
            reply_markup: CONNECTED_KEYBOARD,
          });
        }
        await appendTelegramLog(candidateStoreId, {
          type: "connect",
          message: `Ulandi: ${chatLabel} (${chatId})`,
          status: "sent",
        });
        return { handled: true, linkedStoreId: candidateStoreId };
      }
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

  await setChatLoginState(chatId, "step:support");
  if (platformToken) {
    await sendRawTelegramApi(
      platformToken,
      chatId,
      [
        `⚡ <b>AvtoStock</b> — do'kon va omborni to'liq tartibga soluvchi aqlli tizimga xush kelibsiz!`,
        ``,
        `🏪 <b>Kimlar uchun mos:</b>`,
        `• Avto-zapchast do'konlari`,
        `• Qurilish mollari do'konlari`,
        `• Chakana va ulgurji savdo nuqtalari`,
        ``,
        `✨ <b>Asosiy imkoniyatlari:</b>`,
        `• ⚡ <b>Tezkor Kassa (POS)</b> — shtrix-kod skaneri va 80mm / 58mm Xprinter QR cheki`,
        `• 📦 <b>Ombor va Filiallar</b> — aniq qoldiq, kam qolgan tovar eslatmalari, $ va so'm nazorati`,
        `• 💳 <b>Qarzlar va Moliya</b> — mijoz va ta'minotchi qarzlari, Akt Sverka hamda sof foyda`,
        `• 📊 <b>24/7 Telegram nazorat</b> — kunlik hisobotlar va chegirma/o'chirish ogohlantirishlari`,
        `• 💻📱 <b>Har qanday qurilmada</b> — Kompyuter dasturi, Android ilova (APK) va Veb`,
        ``,
        `🔒 <i>Hisobot va kassa bo'limlari do'kon ochilib, boshqaruv panelidagi «Telegram» bo'limi orqali ulangandan keyin faollashadi.</i>`,
        ``,
        `💬 <b>Do'kon ochish, jonli demo yoki adminga murojaat uchun savolingizni shu yerga yozib yuboring</b> 👇`,
      ].join("\n"),
      { reply_markup: UNLINKED_REPLY_KEYBOARD },
    );
  }
  return { handled: true };
}

/** Authenticates an additional store for an already-linked chat during /ulash flow. */
export async function handlePasswordStep(platformToken, chatId, chatLabel, msg, candidateLogin) {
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
        { reply_markup: UNLINKED_REPLY_KEYBOARD },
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
        { reply_markup: UNLINKED_REPLY_KEYBOARD },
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

/** Switches the Telegram chat into SuperAdmin support appeal mode. */
export async function enterSupportMode(platformToken, chatId) {
  await setChatLoginState(chatId, "step:support");
  if (!platformToken) return;
  const linked = await findStoresByChatId(chatId);
  const isLinked = linked.length > 0;
  await sendRawTelegramApi(
    platformToken,
    chatId,
    [
      `💬 <b>Adminga murojaat bo'limi</b>`,
      ``,
      `Savolingiz, taklifingiz yoki xatolik skrinshotini shu yerga yozib yuboring — xabaringiz SuperAdmin paneliga tushadi va javob shu chatga keladi.`,
      isLinked ? `\n<i>Asosiy menyuga qaytish uchun «⬅️ Asosiy menyu» tugmasini bosing.</i>` : ``,
    ].join("\n"),
    { reply_markup: isLinked ? SUPPORT_MODE_KEYBOARD : UNLINKED_REPLY_KEYBOARD },
  );
}

/** Stores a Telegram support message or screenshot and confirms receipt. */
export async function handleSupportSubmission(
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
  const linked = await findStoresByChatId(chatId);
  const markup = linked.length > 0 ? SUPPORT_MODE_KEYBOARD : UNLINKED_REPLY_KEYBOARD;
  if (res.tableMissing) {
    await sendRawTelegramApi(
      platformToken,
      chatId,
      `⚠️ Murojaatlar jadvali hali bazada yaratilmagan. Iltimos, administratorga xabar bering.`,
      { reply_markup: markup },
    );
    return;
  }
  await sendRawTelegramApi(
    platformToken,
    chatId,
    [
      `✅ <b>Xabaringiz adminga yuborildi!</b>`,
      `Tez orada javob shu yerga keladi.`,
      linked.length > 0
        ? `\nYana qo'shimcha ma'lumot yuborishingiz yoki <b>«⬅️ Asosiy menyu»</b> tugmasini bosishingiz mumkin.`
        : `\nYana qo'shimcha ma'lumot yoki skrinshot yuborishingiz mumkin.`,
    ].join("\n"),
    { reply_markup: markup },
  );
}
