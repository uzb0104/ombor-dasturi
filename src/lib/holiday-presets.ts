import type {
  FestiveDensity,
  FestiveEffectType,
  FestiveScope,
  FestiveSpeed,
  FestiveTone,
  PlatformHolidayConfig,
} from "./types";

export interface HolidayPreset {
  id: string;
  labelUz: string;
  labelRu: string;
  emoji: string;
  config: PlatformHolidayConfig;
}

export const UZBEKISTAN_HOLIDAY_PRESETS: HolidayPreset[] = [
  {
    id: "test_mode",
    labelUz: "Test rejimi",
    labelRu: "Тестовый режим",
    emoji: "🧪",
    config: {
      tickerEnabled: true,
      tickerBadge: "TEST",
      tickerSticker: "🧪",
      tickerTextUz:
        "Diqqat! Sayt test rejimida ishlamoqda · Taklif va mulohazalar uchun bizga murojaat qiling",
      tickerTextRu:
        "Внимание! Сайт работает в тестовом режиме · По вопросам и предложениям пишите нам",
      tickerLink: "#demo-form",
      tickerTone: "amber",
      tickerSpeed: "normal",
      effect: "none",
      effectDensity: "light",
      scope: "public",
    },
  },
  {
    id: "new_year",
    labelUz: "Yangi yil (1-Yanvar)",
    labelRu: "Новый год (1 Января)",
    emoji: "❄️",
    config: {
      tickerEnabled: true,
      tickerBadge: "2027",
      tickerSticker: "❄️",
      tickerTextUz:
        "Kirib kelayotgan Yangi yilingiz muborak bo‘lsin! AvtoStock bilan biznesingiz yanada barakali bo‘lsin!",
      tickerTextRu: "С наступающим Новым годом! Желаем процветания и больших продаж с AvtoStock!",
      tickerLink: "",
      tickerTone: "emerald",
      tickerSpeed: "normal",
      effect: "snow",
      effectDensity: "light",
      scope: "all",
    },
  },
  {
    id: "defenders",
    labelUz: "14-Yanvar",
    labelRu: "14 Января",
    emoji: "🛡️",
    config: {
      tickerEnabled: true,
      tickerBadge: "14-YANVAR",
      tickerSticker: "🛡️",
      tickerTextUz:
        "14-Yanvar — Vatan himoyachilari kuni muborak bo‘lsin! Tinchlik, jasorat va omad tilaymiz!",
      tickerTextRu: "С Днём защитников Родины — 14 января! Мира, мужества и успехов во всех делах!",
      tickerLink: "",
      tickerTone: "blue",
      tickerSpeed: "normal",
      effect: "confetti",
      effectDensity: "light",
      scope: "all",
    },
  },
  {
    id: "women_day",
    labelUz: "8-Mart",
    labelRu: "8 Марта",
    emoji: "🌷",
    config: {
      tickerEnabled: true,
      tickerBadge: "8-MART",
      tickerSticker: "🌷",
      tickerTextUz:
        "8-Mart — Xalqaro xotin-qizlar kuni muborak bo‘lsin! Barcha ayollarimizga baxt va go‘zallik tilaymiz!",
      tickerTextRu: "С Международным женским днём 8 Марта! Счастья, весны и вдохновения!",
      tickerLink: "",
      tickerTone: "rose",
      tickerSpeed: "normal",
      effect: "hearts",
      effectDensity: "light",
      scope: "all",
    },
  },
  {
    id: "navruz",
    labelUz: "Navro‘z (21-Mart)",
    labelRu: "Навруз (21 Марта)",
    emoji: "🌸",
    config: {
      tickerEnabled: true,
      tickerBadge: "NAVRO‘Z",
      tickerSticker: "🌸",
      tickerTextUz:
        "Navro‘z bayramingiz muborak bo‘lsin! Bahoriy kayfiyat, fayz-baraka va farovonlik tilaymiz!",
      tickerTextRu: "С праздником Навруз! Весеннего настроения, благополучия и процветания!",
      tickerLink: "",
      tickerTone: "emerald",
      tickerSpeed: "normal",
      effect: "petals",
      effectDensity: "medium",
      scope: "all",
    },
  },
  {
    id: "eid",
    labelUz: "Hayit bayrami",
    labelRu: "Праздник Хайит",
    emoji: "🌙",
    config: {
      tickerEnabled: true,
      tickerBadge: "HAYIT",
      tickerSticker: "🌙",
      tickerTextUz:
        "Muqaddas Hayit ayyomingiz muborak bo‘lsin! Xonadoningizga tinchlik, rahmat va baraka tilaymiz!",
      tickerTextRu: "С праздником Хайит! Мира, добра и благословения вашему дому и бизнесу!",
      tickerLink: "",
      tickerTone: "gold",
      tickerSpeed: "normal",
      effect: "stars",
      effectDensity: "light",
      scope: "all",
    },
  },
  {
    id: "independence",
    labelUz: "Mustaqillik (1-Sentabr)",
    labelRu: "День Независимости (1 Сентября)",
    emoji: "🇺🇿",
    config: {
      tickerEnabled: true,
      tickerBadge: "1-SENTABR",
      tickerSticker: "🇺🇿",
      tickerTextUz:
        "O‘zbekiston Mustaqilligi bayrami muborak bo‘lsin! Yurtimiz tinch, osmonimiz musaffo bo‘lsin!",
      tickerTextRu: "С Днём Независимости Узбекистана! Мира, процветания и успехов!",
      tickerLink: "",
      tickerTone: "blue",
      tickerSpeed: "normal",
      effect: "confetti",
      effectDensity: "medium",
      scope: "all",
    },
  },
  {
    id: "teachers",
    labelUz: "1-Oktabr (Ustozlar)",
    labelRu: "1 Октября (День учителей)",
    emoji: "🎓",
    config: {
      tickerEnabled: true,
      tickerBadge: "1-OKTABR",
      tickerSticker: "🎓",
      tickerTextUz:
        "Aziz ustoz va murabbiylar, bayramingiz muborak bo‘lsin! Bilim va mehnatingiz uchun rahmat!",
      tickerTextRu: "С Днём учителей и наставников! Благодарим за знания, терпение и мудрость!",
      tickerLink: "",
      tickerTone: "gold",
      tickerSpeed: "normal",
      effect: "stars",
      effectDensity: "light",
      scope: "all",
    },
  },
  {
    id: "promo",
    labelUz: "Chegirma / Aksiya",
    labelRu: "Акция / Скидка",
    emoji: "🔥",
    config: {
      tickerEnabled: true,
      tickerBadge: "AKSIYA",
      tickerSticker: "🔥",
      tickerTextUz:
        "Maxsus taklif! AvtoStock tizimini 7 kun bepul sinab ko‘ring · Barcha filiallarni ulab berish bepul!",
      tickerTextRu:
        "Спецпредложение! Попробуйте AvtoStock бесплатно 7 дней · Бесплатная настройка!",
      tickerLink: "#demo-form",
      tickerTone: "gold",
      tickerSpeed: "normal",
      effect: "confetti",
      effectDensity: "light",
      scope: "public",
    },
  },
  {
    id: "off",
    labelUz: "Hammasini o‘chirish",
    labelRu: "Отключить всё",
    emoji: "🚫",
    config: {
      tickerEnabled: false,
      tickerBadge: "",
      tickerSticker: "",
      tickerTextUz: "",
      tickerTextRu: "",
      tickerLink: "",
      tickerTone: "blue",
      tickerSpeed: "normal",
      effect: "none",
      effectDensity: "light",
      scope: "public",
    },
  },
];

export const EFFECT_OPTIONS: Array<{
  value: FestiveEffectType;
  emoji: string;
  labelUz: string;
  labelRu: string;
}> = [
  { value: "none", emoji: "🚫", labelUz: "Effektsiz", labelRu: "Без эффекта" },
  { value: "snow", emoji: "❄️", labelUz: "Qor parchalari", labelRu: "Снежинки" },
  { value: "petals", emoji: "🌸", labelUz: "Bahor gullari", labelRu: "Весенние лепестки" },
  { value: "confetti", emoji: "🎉", labelUz: "Bayram konfetti", labelRu: "Конфетти" },
  { value: "stars", emoji: "✨", labelUz: "Oltin yulduzlar", labelRu: "Золотые звёзды" },
  { value: "hearts", emoji: "🌷", labelUz: "Yurakcha / Lola", labelRu: "Сердечки" },
];

export const TONE_OPTIONS: Array<{
  value: FestiveTone;
  labelUz: string;
  labelRu: string;
  barClass: string;
  badgeClass: string;
}> = [
  {
    value: "emerald",
    labelUz: "Zumrad (Yangi yil / Navro‘z)",
    labelRu: "Изумрудный",
    barClass:
      "bg-gradient-to-r from-emerald-950 via-teal-900 to-emerald-950 text-emerald-50 border-emerald-500/30",
    badgeClass: "bg-emerald-500/25 text-emerald-200 border-emerald-400/40",
  },
  {
    value: "gold",
    labelUz: "Bayramona oltin",
    labelRu: "Праздничный золотой",
    barClass:
      "bg-gradient-to-r from-amber-950 via-yellow-900/95 to-amber-950 text-amber-50 border-amber-400/35",
    badgeClass: "bg-amber-400/25 text-amber-100 border-amber-300/45",
  },
  {
    value: "blue",
    labelUz: "AvtoStock ko‘k",
    labelRu: "Фирменный синий",
    barClass:
      "bg-gradient-to-r from-slate-950 via-blue-950 to-slate-950 text-sky-50 border-sky-500/30",
    badgeClass: "bg-sky-500/25 text-sky-200 border-sky-400/40",
  },
  {
    value: "rose",
    labelUz: "Bahor / Gul pushti",
    labelRu: "Весенний розовый",
    barClass:
      "bg-gradient-to-r from-rose-950 via-pink-900/90 to-rose-950 text-rose-50 border-rose-400/30",
    badgeClass: "bg-rose-400/25 text-rose-100 border-rose-300/40",
  },
  {
    value: "amber",
    labelUz: "Test rejimi / Ogohlantirish",
    labelRu: "Тест / Предупреждение",
    barClass:
      "bg-amber-500 text-slate-950 border-amber-600/40 dark:bg-amber-500 dark:text-slate-950",
    badgeClass: "bg-slate-950/15 text-slate-950 border-slate-950/25",
  },
];

export const SPEED_OPTIONS: Array<{
  value: FestiveSpeed;
  labelUz: string;
  labelRu: string;
  durationSec: number;
}> = [
  { value: "slow", labelUz: "Sekin", labelRu: "Медленно", durationSec: 34 },
  { value: "normal", labelUz: "O‘rtacha", labelRu: "Обычно", durationSec: 22 },
  { value: "fast", labelUz: "Tezroq", labelRu: "Быстрее", durationSec: 14 },
];

export const DENSITY_OPTIONS: Array<{
  value: FestiveDensity;
  labelUz: string;
  labelRu: string;
}> = [
  { value: "light", labelUz: "Mayin (ko‘zga og‘ir emas)", labelRu: "Лёгкий (деликатный)" },
  { value: "medium", labelUz: "Bayramona (ko‘proq)", labelRu: "Праздничный" },
];

export const SCOPE_OPTIONS: Array<{
  value: FestiveScope;
  labelUz: string;
  labelRu: string;
}> = [
  {
    value: "public",
    labelUz: "Faqat rasmiy sayt va kirish",
    labelRu: "Только сайт и вход",
  },
  {
    value: "all",
    labelUz: "Hamma joyda (Admin va Kassa ham)",
    labelRu: "Везде (и в Админ/Кассе)",
  },
];

export const QUICK_STICKERS = ["❄️", "🎄", "🧪", "🌸", "🌷", "🌙", "🎉", "🔥", "🇺🇿", "✨"];

export function sanitizePublicTickerLink(raw: string | undefined | null): string | null {
  const val = String(raw || "").trim();
  if (!val) return null;
  if (val.startsWith("#") || val.startsWith("/") || /^https?:\/\//i.test(val)) return val;
  return null;
}

export function isPublicShowcasePath(pathname: string): boolean {
  return pathname === "/" || pathname === "/login";
}
