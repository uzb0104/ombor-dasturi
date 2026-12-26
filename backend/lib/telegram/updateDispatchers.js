import { isSupabaseConfigured, readLocalDb, supabaseClient } from "../db.js";
import {
  CONNECTED_KEYBOARD,
  REPORT_QUICK_INLINE,
  UNLINKED_REPLY_KEYBOARD,
  getTashkentOffsetDateStr,
  sendRawTelegramApi,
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
import { findStoresByChatId, setChatLoginState } from "./chatBinding.js";

export const CALLBACK_CMD_MAP = {
  "rep:today": "/hisobot",
  "rep:yesterday": "/kecha",
  "rep:weekly": "/hafta",
  "rep:monthly": "/oylik",
  "rep:cashbox": "/kassa",
  "rep:audit": "/nazorat",
};

export const REPORT_COMMANDS = new Set([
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
]);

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

export async function promptUnlinkedLogin(platformToken, chatId) {
  await setChatLoginState(chatId, "step:support");
  if (!platformToken) return;
  await sendRawTelegramApi(
    platformToken,
    chatId,
    [
      `🔒 Botning hisobot va ombor bo'limlari faqat do'kon ochilib, do'kon egasi tomonidan dasturdagi <b>«Telegram»</b> bo'limi orqali ulangandan keyin ochiladi.`,
      ``,
      `💬 Savolingiz yoki do'kon ochish bo'yicha murojaatingiz bo'lsa, shu yerga yozib yuboring — xabaringiz adminga yetkaziladi 👇`,
    ].join("\n"),
    { reply_markup: UNLINKED_REPLY_KEYBOARD },
  );
}

export async function dispatchSearchQuery(platformToken, chatId, query) {
  await setChatLoginState(chatId, "");
  const storeIds = await findStoresByChatId(chatId);
  if (storeIds.length === 0) {
    await promptUnlinkedLogin(platformToken, chatId);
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

export async function dispatchReportCommand(platformToken, chatId, cmd) {
  await setChatLoginState(chatId, "");
  const storeIds = await findStoresByChatId(chatId);
  if (storeIds.length === 0) {
    await promptUnlinkedLogin(platformToken, chatId);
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

export async function resolveChatBusinessType(chatId) {
  try {
    const linked = await findStoresByChatId(chatId);
    const sid = linked?.[0];
    if (!sid) return "auto";
    if (isSupabaseConfigured) {
      const { data } = await supabaseClient
        .from("app_settings")
        .select("receipt_template")
        .eq("id", sid)
        .maybeSingle();
      const bt = data?.receipt_template?._businessType;
      if (bt === "construction" || bt === "general") return bt;
      return "auto";
    }
    const db = readLocalDb();
    const bt = db.store_settings?.[sid]?.businessType;
    return bt === "construction" || bt === "general" ? bt : "auto";
  } catch {
    return "auto";
  }
}

export function buildBotHelpText(businessType = "auto") {
  const hint =
    businessType === "construction"
      ? "Istalgan tovar nomi yoki kodini to'g'ridan-to'g'ri yozib yuboring (masalan: <code>Sement</code>)"
      : businessType === "general"
        ? "Istalgan tovar nomi yoki kodini to'g'ridan-to'g'ri yozib yuboring"
        : "Istalgan tovar nomi, mashina rusumi yoki kodini to'g'ridan-to'g'ri yozib yuboring (masalan: <code>Cobalt</code>)";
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
    `💬 /murojaat — Adminga savol yoki skrinshot yuborish`,
    ``,
    `💡 <i>Maslahat:</i> ${hint} — narx va qoldig'ini darrov chiqarib beraman!`,
  ].join("\n");
}
