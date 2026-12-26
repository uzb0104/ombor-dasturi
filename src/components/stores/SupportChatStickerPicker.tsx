import { useState } from "react";
import { Smile, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const STICKERS = [
  { emoji: "👍", label: "Zo'r" },
  { emoji: "✅", label: "Tayyor" },
  { emoji: "🙏", label: "Rahmat" },
  { emoji: "🤝", label: "Kelishdik" },
  { emoji: "👋", label: "Salom" },
  { emoji: "🔥", label: "Ajoyib" },
  { emoji: "🎉", label: "Tabrik" },
  { emoji: "⚡", label: "Tezda" },
  { emoji: "👌", label: "Xo'p" },
  { emoji: "❤️", label: "Mamnun" },
  { emoji: "🚀", label: "Start" },
  { emoji: "😊", label: "Yaxshi" },
  { emoji: "💯", label: "100%" },
  { emoji: "👏", label: "Barakalla" },
  { emoji: "🙌", label: "Qoyil" },
  { emoji: "😎", label: "Zo'r!" },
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

const QUICK_REPLIES = [
  "Assalomu alaykum! Qanday yordam bera olaman? 👋",
  "Tekshirib ko'ryapmiz, birozdan so'ng javob beramiz ⏳",
  "Muammo bartaraf etildi, dasturni yangilab qayta urinib ko'ring ✅",
  "Iltimos, xatolik ko'rinib turgan skrinshotni yuboring 📸",
  "Rahmat! Yana savolingiz bo'lsa bemalol yozing 🙏",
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
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"stickers" | "emoji" | "quick">("stickers");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled}
          className="h-10 w-10 rounded-xl shrink-0"
          title="Stiker va emoji"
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
            Stikerlar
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
            Emoji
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
            Tez javob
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
                  title={`${st.label} stikerini yuborish`}
                >
                  <span className="text-3xl leading-none">{st.emoji}</span>
                  <span className="text-[10px] text-muted-foreground">{st.label}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground text-center pt-1">
              Bosilgan stiker darrov Telegram&apos;ga katta stiker bo&apos;lib ketadi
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
            {QUICK_REPLIES.map((phrase) => (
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
