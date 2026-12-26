import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ClipboardPaste, ImagePlus, Link2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { tr as trStatic, useLocale } from "@/lib/i18n";

function compressImageFile(file: File, maxDim = 380, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error(trStatic("Rasmni o'qib bo'lmadi", "Не удалось прочитать изображение")));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onerror = () =>
        reject(
          new Error(
            trStatic("Rasm formati qo'llab-quvvatlanmaydi", "Формат изображения не поддерживается"),
          ),
        );
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

interface ProductImagePickerProps {
  value: string;
  onChange: (nextUrl: string) => void;
}

export function ProductImagePicker({ value, onChange }: ProductImagePickerProps) {
  const { isRu, tr } = useLocale();
  const fileRef = useRef<HTMLInputElement>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const processImageFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error(
          tr(
            "Faqat rasm faylini tanlang (JPG, PNG, WEBP)",
            "Выберите изображение (JPG, PNG, WEBP)",
          ),
        );
        return;
      }
      setLoading(true);
      try {
        const compressed = await compressImageFile(file);
        onChange(compressed);
        toast.success(tr("Tovar rasmi yuklandi", "Фото товара загружено"));
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : tr("Rasmni yuklab bo'lmadi", "Не удалось загрузить фото"),
        );
      } finally {
        setLoading(false);
      }
    },
    [onChange, tr],
  );

  // Global Ctrl+V clipboard paste listener while ProductFormDialog is open
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void processImageFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, [processImageFile]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processImageFile(file);
  };

  const handlePasteButton = async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      toast.info(
        tr(
          "Rasmni nusxalab (Ctrl+C), shu oynaning istalgan joyida Ctrl+V bosing.",
          "Скопируйте картинку (Ctrl+C) и нажмите Ctrl+V в любом месте окна.",
        ),
      );
      return;
    }
    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const ci of clipboardItems) {
        const imgType = ci.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await ci.getType(imgType);
          const file = new File([blob], "pasted.png", { type: imgType });
          await processImageFile(file);
          return;
        }
      }
      const textType = clipboardItems.find((ci) => ci.types.includes("text/plain"));
      if (textType) {
        const txt = await (await textType.getType("text/plain")).text();
        if (/^https?:\/\/\S+/i.test(txt.trim())) {
          onChange(txt.trim());
          toast.success(tr("Rasm havolasi qo'yildi", "Ссылка на изображение вставлена"));
          return;
        }
      }
      toast.warning(
        tr(
          "Buferda rasm topilmadi. Avval rasmni Ctrl+C bilan nusxalang.",
          "Изображение в буфере не найдено. Сначала скопируйте фото (Ctrl+C).",
        ),
      );
    } catch {
      toast.info(
        tr(
          "Rasmni qo'yish uchun klaviaturada Ctrl+V bosing.",
          "Чтобы вставить изображение, нажмите Ctrl+V на клавиатуре.",
        ),
      );
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void processImageFile(file);
      }}
      className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
        dragging ? "border-primary bg-primary/10" : "border-border/70 bg-muted/20"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <Label className="text-sm font-semibold text-foreground">
          {tr("Tovar rasmi (ixtiyoriy)", "Фото товара (необязательно)")}
        </Label>
        <button
          type="button"
          onClick={() => setShowUrlInput((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
        >
          <Link2 className="h-3 w-3" />
          {showUrlInput
            ? tr("Havolani yashirish", "Скрыть ссылку")
            : tr("Havola (URL) orqali", "По ссылке (URL)")}
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-16 w-16 rounded-xl border border-border bg-background flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            <img
              src={value}
              alt={tr("Tovar rasmi", "Фото товара")}
              className="h-full w-full object-cover"
            />
          ) : (
            <ImagePlus className="h-6 w-6 text-muted-foreground/60" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => fileRef.current?.click()}
            className="h-8 text-xs gap-1.5"
          >
            <Camera className="h-3.5 w-3.5 text-primary" />
            {loading
              ? tr("Siqilmoqda...", "Сжатие...")
              : value
                ? tr("Almashtirish", "Заменить")
                : tr("Rasm / Kamera", "Фото / Камера")}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={handlePasteButton}
            className="h-8 text-xs gap-1.5"
            title={tr("Buferdan rasm qo'yish (Ctrl+V)", "Вставить из буфера (Ctrl+V)")}
          >
            <ClipboardPaste className="h-3.5 w-3.5 text-emerald-500" />
            {tr("Ctrl+V qo'yish", "Вставить Ctrl+V")}
          </Button>

          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange("")}
              className="h-8 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {tr("O'chirish", "Удалить")}
            </Button>
          )}

          <p className="w-full text-[11px] text-muted-foreground">
            {isRu ? (
              <>
                Скопируйте фото (<strong>Ctrl+C</strong>) и нажмите <strong>Ctrl+V</strong> здесь,
                перетащите файл или выберите камеру/файл.
              </>
            ) : (
              <>
                Rasmni nusxalab (<strong>Ctrl+C</strong>) shu oynada <strong>Ctrl+V</strong> bosing,
                tortib tashlang yoki kamera/fayldan tanlang.
              </>
            )}
          </p>
        </div>
      </div>

      {showUrlInput && (
        <Input
          value={value.startsWith("data:") ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://example.com/mahsulot.jpg"
          className="h-8 text-xs"
        />
      )}
    </div>
  );
}
