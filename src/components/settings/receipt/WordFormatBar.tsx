import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Minus, Plus, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";
import type { ReceiptAlign, ReceiptTemplate, ReceiptTitleSize } from "@/lib/types";

type WordFormatBarProps = {
  bold: boolean;
  italic: boolean;
  align: ReceiptAlign;
  onToggleBold: () => void;
  onToggleItalic: () => void;
  onAlignChange: (align: ReceiptAlign) => void;
  titleSize?: ReceiptTitleSize;
  onTitleSizeChange?: (size: ReceiptTitleSize) => void;
};

export function WordFormatBar({
  bold,
  italic,
  align,
  onToggleBold,
  onToggleItalic,
  onAlignChange,
  titleSize,
  onTitleSizeChange,
}: WordFormatBarProps) {
  const { tr } = useLocale();
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border/70 bg-muted/40 p-1">
      <Button
        type="button"
        variant={bold ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={onToggleBold}
        title={tr("Qalin (Bold)", "Жирный (Bold)")}
      >
        <Bold className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant={italic ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={onToggleItalic}
        title={tr("Qiya (Italic)", "Курсив (Italic)")}
      >
        <Italic className="h-3.5 w-3.5" />
      </Button>

      <div className="h-4 w-px bg-border mx-1" />

      <Button
        type="button"
        variant={align === "left" ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={() => onAlignChange("left")}
        title={tr("Chapga tekislash", "По левому краю")}
      >
        <AlignLeft className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant={align === "center" ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={() => onAlignChange("center")}
        title={tr("Markazga tekislash", "По центру")}
      >
        <AlignCenter className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant={align === "right" ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={() => onAlignChange("right")}
        title={tr("O'ngga tekislash", "По правому краю")}
      >
        <AlignRight className="h-3.5 w-3.5" />
      </Button>

      {titleSize && onTitleSizeChange && (
        <>
          <div className="h-4 w-px bg-border mx-1" />
          {(["sm", "md", "lg", "xl"] as ReceiptTitleSize[]).map((sz) => (
            <Button
              key={sz}
              type="button"
              variant={titleSize === sz ? "default" : "ghost"}
              size="sm"
              className="h-7 px-2 text-[11px] font-semibold"
              onClick={() => onTitleSizeChange(sz)}
            >
              {sz === "sm"
                ? tr("Kichik", "Мелкий")
                : sz === "md"
                  ? tr("O'rta", "Средний")
                  : sz === "lg"
                    ? tr("Katta", "Крупный")
                    : tr("Juda katta", "Огромный")}
            </Button>
          ))}
        </>
      )}
    </div>
  );
}

type FontSizeControlProps = {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  presets: number[];
  onChange: (next: number) => void;
  bold?: boolean;
  onToggleBold?: () => void;
};

export function FontSizeControl({
  label,
  hint,
  value,
  min,
  max,
  presets,
  onChange,
  bold,
  onToggleBold,
}: FontSizeControlProps) {
  const { tr } = useLocale();
  return (
    <div className="rounded-xl border border-border/70 p-3 space-y-2.5 bg-muted/20">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold">{label}</div>
          <div className="text-[11px] text-muted-foreground">{hint}</div>
        </div>
        <div className="flex items-center gap-1">
          {onToggleBold && (
            <Button
              type="button"
              variant={bold ? "default" : "outline"}
              size="icon"
              className="h-7 w-7 mr-1"
              onClick={onToggleBold}
              title={tr("Raqamlarni qalin (Bold) qilish", "Жирный шрифт для цифр")}
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7"
            disabled={value <= min}
            onClick={() => onChange(Math.max(min, value - 1))}
            title={tr("Kichiklashtirish", "Уменьшить")}
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <span className="min-w-[46px] text-center text-xs font-bold tabular-nums">
            {value} px
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7"
            disabled={value >= max}
            onClick={() => onChange(Math.min(max, value + 1))}
            title={tr("Kattalashtirish", "Увеличить")}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {presets.map((pt) => (
          <Button
            key={pt}
            type="button"
            variant={value === pt ? "default" : "ghost"}
            size="sm"
            className="h-6 px-2 text-[11px] tabular-nums"
            onClick={() => onChange(pt)}
          >
            {pt}px
          </Button>
        ))}
      </div>
    </div>
  );
}

export function ReceiptFontSizeSection({
  draft,
  patch,
}: {
  draft: ReceiptTemplate;
  patch: (next: Partial<ReceiptTemplate>) => void;
}) {
  const { tr } = useLocale();
  return (
    <div className="pt-2 border-t border-border/60 space-y-3">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        <Type className="h-3.5 w-3.5 text-primary" />
        {tr("Matn va raqamlarni kattalashtirish", "Размер текста и цифр")}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FontSizeControl
          label={tr("Barcha matnlar o'lchami", "Размер всего текста")}
          hint={tr("Tovar nomlari, sana, izoh va yozuvlar", "Названия товаров, дата, примечание")}
          value={draft.bodyFontSize}
          min={9}
          max={20}
          presets={[10, 11, 12, 14, 16, 18]}
          onChange={(bodyFontSize) => patch({ bodyFontSize })}
        />
        <FontSizeControl
          label={tr("Raqam va summalar o'lchami", "Размер цифр и сумм")}
          hint={tr("Narxlar, miqdor, summa, chegirma, JAMI", "Цены, кол-во, сумма, скидка, ИТОГО")}
          value={draft.numberFontSize}
          min={10}
          max={24}
          presets={[11, 12, 14, 16, 18, 20]}
          bold={draft.numbersBold}
          onToggleBold={() => patch({ numbersBold: !draft.numbersBold })}
          onChange={(numberFontSize) => patch({ numberFontSize })}
        />
      </div>
    </div>
  );
}
