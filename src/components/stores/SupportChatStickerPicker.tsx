import { useState } from "react";
import { Smile, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLocale } from "@/lib/i18n";

const STICKERS = [
  { emoji: "👍", label: "Zo'r", labelRu: "Супер" },
  { emoji: "✅", label: "Tayyor", labelRu: "Готово" },
  { emoji: "🙏", label: "Rahmat", labelRu: "Спасибо" },
  { emoji: "🤝", label: "Kelishdik", labelRu: "Договорились" },
  { emoji: "👋", label: "Salom", labelRu: "Привет" },
  { emoji: "🔥", label: "Ajoyib", labelRu: "Огонь" },
  { emoji: "🎉", label: "Tabrik", labelRu: "Ура" },
  { emoji: "⚡", label: "Tezda", labelRu: "Скоро" },
  { emoji: "👌", label: "Xo'p", labelRu: "Ок" },
  { emoji: "❤️", label: "Mamnun", labelRu: "Рад" },
  { emoji: "🚀", label: "Start", labelRu: "Старт" },
  { emoji: "😊", label: "Yaxshi", labelRu: "Хорошо" },
  { emoji: "💯", label: "100%", labelRu: "100%" },
  { emoji: "👏", label: "Barakalla", labelRu: "Молодец" },
  { emoji: "🙌", label: "Qoyil", labelRu: "Класс" },
  { emoji: "😎", label: "Zo'r!", labelRu: "Круто!" },
] as const;

const EMOJIS = [
  "😊",
  "👍",
  "✅",
  "🙏",
  "⚡",
  "🔥",
  "📦",
  "💳",
  "🖨️",
  "📱",
  "📞",
  "🤝",
  "❤️",
  "🎉",
  "⚠️",
  "💡",
  "📊",
  "🛒",
  "🏪",
  "👋",
  "👌",
  "🚀",
  "✨",
  "🙌",
];

const QUICK_REPLIES_UZ = [
  "Assalomu alaykum! Qanday yordam bera olaman? 👋",
  "Tekshirib ko'ryapmiz, birozdan so'ng javob beramiz ⏳",
  "Muammo bartaraf etildi, dasturni yangilab qayta urinib ko'ring ✅",
  "Iltimos, xatolik ko'rinib turgan skrinshotni yuboring 📸",
  "Rahmat! Yana savolingiz bo'lsa bemalol yozing 🙏",
];

const QUICK_REPLIES_RU = [
  "Здравствуйте! Чем я могу помочь? 👋",
  "Проверяем, скоро ответим вам ⏳",
  "Проблема устранена, обновите программу и попробуйте снова ✅",
  "Пожалуйста, отправьте скриншот, где видна ошибка 📸",
  "Спасибо! Если появятся вопросы — смело пишите 🙏",
];

interface SupportChatStickerPickerProps {
  disabled?: boolean;
  onSendSticker: (emoji: string) => void;
  onInsertText: (text: string) => void;
}

export function SupportChatStickerPicker({
  disabled,
  onSendSticker,
  onInsertText,
}: SupportChatStickerPickerProps) {
  const { isRu, tr } = useLocale();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"stickers" | "emoji" | "quick">("stickers");
  const quickReplies = isRu ? QUICK_REPLIES_RU : QUICK_REPLIES_UZ;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled}
          className="h-10 w-10 rounded-xl shrink-0"
          title={tr("Stiker va emoji", "Стикеры и эмодзи")}
        >
          <Smile className="h-4 w-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-80 p-2.5 rounded-2xl">
        <div className="flex items-center gap-1 pb-2 mb-2 border-b border-border">
          <button
            type="button"
            onClick={() => setTab("stickers")}
            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              tab === "stickers"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted/60"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {tr("Stikerlar", "Стикеры")}
          </button>
          <button
            type="button"
            onClick={() => setTab("emoji")}
            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              tab === "emoji"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted/60"
            }`}
          >
            <Smile className="h-3 w-3" />
            {tr("Emoji", "Эмодзи")}
          </button>
          <button
            type="button"
            onClick={() => setTab("quick")}
            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              tab === "quick"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted/60"
            }`}
          >
            <Zap className="h-3 w-3" />
            {tr("Tez javob", "Быстрые")}
          </button>
        </div>

        {tab === "stickers" && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-4 gap-1.5">
              {STICKERS.map((st) => (
                <button
                  key={st.emoji}
                  type="button"
                  onClick={() => {
                    onSendSticker(st.emoji);
                    setOpen(false);
                  }}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 hover:bg-muted transition cursor-pointer"
                  title={tr(`${st.label} stikerini yuborish`, `Отправить стикер «${st.labelRu}»`)}
                >
                  <span className="text-3xl leading-none">{st.emoji}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {isRu ? st.labelRu : st.label}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground text-center pt-1">
              {tr(
                "Bosilgan stiker darrov Telegram'ga katta stiker bo'lib ketadi",
                "Нажатый стикер сразу отправляется в Telegram крупным стикером",
              )}
            </p>
          </div>
        )}

        {tab === "emoji" && (
          <div className="grid grid-cols-6 gap-1">
            {EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => onInsertText(em)}
                className="grid h-9 w-full place-items-center rounded-lg text-lg hover:bg-muted transition cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {tab === "quick" && (
          <div className="space-y-1 max-h-56 overflow-y-auto">
            {quickReplies.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => {
                  onInsertText(phrase);
                  setOpen(false);
                }}
                className="w-full text-left rounded-xl px-2.5 py-2 text-xs hover:bg-muted transition cursor-pointer leading-snug"
              >
                {phrase}
              </button>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
