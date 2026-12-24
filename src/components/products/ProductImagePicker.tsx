import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ClipboardPaste, ImagePlus, Link2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

function compressImageFile(file: File, maxDim = 380, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi"));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onerror = () => reject(new Error("Rasm formati qo'llab-quvvatlanmaydi"));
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
  const fileRef = useRef<HTMLInputElement>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const processImageFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error("Faqat rasm faylini tanlang (JPG, PNG, WEBP)");
        return;
      }
      setLoading(true);
      try {
        const compressed = await compressImageFile(file);
        onChange(compressed);
        toast.success("Tovar rasmi yuklandi");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Rasmni yuklab bo'lmadi");
      } finally {
        setLoading(false);
      }
    },
    [onChange],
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
      toast.info("Rasmni nusxalab (Ctrl+C), shu oynaning istalgan joyida Ctrl+V bosing.");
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
          toast.success("Rasm havolasi qo'yildi");
          return;
        }
      }
      toast.warning("Buferda rasm topilmadi. Avval rasmni Ctrl+C bilan nusxalang.");
    } catch {
      toast.info("Rasmni qo'yish uchun klaviaturada Ctrl+V bosing.");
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
        <Label className="text-sm font-semibold text-foreground">Tovar rasmi (ixtiyoriy)</Label>
        <button
          type="button"
          onClick={() => setShowUrlInput((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
        >
          <Link2 className="h-3 w-3" />
          {showUrlInput ? "Havolani yashirish" : "Havola (URL) orqali"}
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-16 w-16 rounded-xl border border-border bg-background flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            <img src={value} alt="Tovar rasmi" className="h-full w-full object-cover" />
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
            {loading ? "Siqilmoqda..." : value ? "Almashtirish" : "Rasm / Kamera"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={handlePasteButton}
            className="h-8 text-xs gap-1.5"
            title="Buferdan rasm qo'yish (Ctrl+V)"
          >
            <ClipboardPaste className="h-3.5 w-3.5 text-emerald-500" />
            Ctrl+V qo&apos;yish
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
              O&apos;chirish
            </Button>
          )}

          <p className="w-full text-[11px] text-muted-foreground">
            Rasmni nusxalab (<strong>Ctrl+C</strong>) shu oynada <strong>Ctrl+V</strong> bosing,
            tortib tashlang yoki kamera/fayldan tanlang.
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
