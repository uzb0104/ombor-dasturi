import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FestiveTickerStrip } from "@/components/common/FestiveTickerBanner";
import {
  DENSITY_OPTIONS,
  EFFECT_OPTIONS,
  QUICK_STICKERS,
  SCOPE_OPTIONS,
  SPEED_OPTIONS,
  TONE_OPTIONS,
  UZBEKISTAN_HOLIDAY_PRESETS,
} from "@/lib/holiday-presets";
import { useLocale } from "@/lib/i18n";
import type {
  FestiveDensity,
  FestiveEffectType,
  FestiveScope,
  FestiveSpeed,
  FestiveTone,
  PlatformHolidayConfig,
} from "@/lib/types";

interface HolidayBannerSettingsCardProps {
  value: PlatformHolidayConfig;
  onChange: (next: PlatformHolidayConfig) => void;
}

export function HolidayBannerSettingsCard({ value, onChange }: HolidayBannerSettingsCardProps) {
  const { isRu, tr } = useLocale();

  const patch = (partial: Partial<PlatformHolidayConfig>) => {
    onChange({ ...value, ...partial });
  };

  const previewText =
    (isRu
      ? value.tickerTextRu || value.tickerTextUz
      : value.tickerTextUz || value.tickerTextRu
    ).trim() ||
    tr(
      "Bayram tabrigi yoki sayt xabarnomasi shu yerda yurib ko‘rinadi...",
      "Праздничное поздравление или объявление будет бегущей строкой здесь...",
    );

  return (
    <Card className="p-4 sm:p-5 rounded-xl space-y-4 border-border/60 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <h3 className="font-semibold text-sm">
              {tr(
                "Bayramlar, yuqori yuruvchi e'lon va stiker effektlari",
                "Праздники, бегущая строка и эффекты стикеров",
              )}
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            {tr(
              "Kod yozmasdan turib saytning eng tepasidagi yuruvchi tabrik/test qatorini hamda qor, gul, yulduz kabi effektlarni boshqaring.",
              "Управляйте верхней бегущей строкой и сезонными эффектами (снег, лепестки, звёзды, конфетти) без изменения кода.",
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-1.5">
          <Label htmlFor="holiday-ticker-toggle" className="text-xs font-medium cursor-pointer">
            {tr("Yuqori qator yoqilgan", "Верхняя строка")}
          </Label>
          <Switch
            id="holiday-ticker-toggle"
            checked={value.tickerEnabled}
            onCheckedChange={(checked) => patch({ tickerEnabled: checked })}
          />
        </div>
      </div>

      {/* 1-Click Uzbekistan Holiday & Test Mode Presets */}
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">
          {tr(
            "Tayyor shablonlar (1 bosishda to‘ldirish):",
            "Готовые шаблоны (заполнить в 1 клик):",
          )}
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {UZBEKISTAN_HOLIDAY_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              variant={
                preset.id === "off"
                  ? !value.tickerEnabled && value.effect === "none"
                    ? "destructive"
                    : "outline"
                  : value.tickerEnabled &&
                      value.tickerBadge === preset.config.tickerBadge &&
                      value.effect === preset.config.effect
                    ? "default"
                    : "outline"
              }
              size="sm"
              className="h-7 px-2.5 text-xs gap-1"
              onClick={() => onChange({ ...preset.config })}
            >
              <span>{preset.emoji}</span>
              <span>{isRu ? preset.labelRu : preset.labelUz}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* Message & Badge / Sticker Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        <div className="space-y-1.5">
          <Label htmlFor="holiday-text-uz" className="text-xs">
            {tr("Yuruvchi matn (O‘zbekcha)", "Бегущий текст (Узб)")}
          </Label>
          <Input
            id="holiday-text-uz"
            value={value.tickerTextUz}
            onChange={(e) => patch({ tickerTextUz: e.target.value })}
            placeholder={tr(
              "Masalan: Sayt test rejimida ishlamoqda yoki Bayramingiz muborak!",
              "Например: Сайт в тестовом режиме или С праздником!",
            )}
            className="h-9 text-xs"
            maxLength={320}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="holiday-text-ru" className="text-xs">
            {tr("Yuruvchi matn (Ruscha · ixtiyoriy)", "Бегущий текст (Рус · необяз.)")}
          </Label>
          <Input
            id="holiday-text-ru"
            value={value.tickerTextRu}
            onChange={(e) => patch({ tickerTextRu: e.target.value })}
            placeholder="С праздником! Желаем успехов и больших продаж!"
            className="h-9 text-xs"
            maxLength={320}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="holiday-badge" className="text-xs">
            {tr("Yorliq (Badge)", "Бейдж (Метка)")}
          </Label>
          <Input
            id="holiday-badge"
            value={value.tickerBadge}
            onChange={(e) => patch({ tickerBadge: e.target.value })}
            placeholder="TEST · NAVRO‘Z · 2027"
            className="h-9 text-xs uppercase"
            maxLength={32}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="holiday-sticker" className="text-xs">
            {tr("Stiker / Emoji", "Стикер / Эмодзи")}
          </Label>
          <div className="flex items-center gap-1.5">
            <Input
              id="holiday-sticker"
              value={value.tickerSticker}
              onChange={(e) => patch({ tickerSticker: e.target.value })}
              placeholder="❄️"
              className="h-9 w-16 text-center text-sm"
              maxLength={16}
            />
            <div className="flex flex-wrap gap-1">
              {QUICK_STICKERS.slice(0, 6).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => patch({ tickerSticker: em })}
                  className={`h-7 w-7 rounded-md border text-sm transition cursor-pointer ${
                    value.tickerSticker === em
                      ? "border-primary bg-primary/10"
                      : "border-border/60 hover:bg-muted"
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="holiday-link" className="text-xs">
            {tr("Havola (bosganda qayerga o‘tsin)", "Ссылка при клике (необяз.)")}
          </Label>
          <Input
            id="holiday-link"
            value={value.tickerLink}
            onChange={(e) => patch({ tickerLink: e.target.value })}
            placeholder="https://t.me/avtostock_uz yoki #demo-form"
            className="h-9 text-xs"
            maxLength={260}
          />
        </div>
      </div>

      {/* Style, Effect, Speed, Density, Scope */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs">{tr("Ekran effekti", "Эффект экрана")}</Label>
          <Select
            value={value.effect}
            onValueChange={(v) => patch({ effect: v as FestiveEffectType })}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EFFECT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.emoji} {isRu ? opt.labelRu : opt.labelUz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">{tr("Effekt zichligi", "Плотность")}</Label>
          <Select
            value={value.effectDensity}
            onValueChange={(v) => patch({ effectDensity: v as FestiveDensity })}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DENSITY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {isRu ? opt.labelRu : opt.labelUz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">{tr("Qator rangi", "Цвет строки")}</Label>
          <Select
            value={value.tickerTone}
            onValueChange={(v) => patch({ tickerTone: v as FestiveTone })}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TONE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {isRu ? opt.labelRu : opt.labelUz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">{tr("Yurish tezligi", "Скорость")}</Label>
          <Select
            value={value.tickerSpeed}
            onValueChange={(v) => patch({ tickerSpeed: v as FestiveSpeed })}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SPEED_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {isRu ? opt.labelRu : opt.labelUz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">{tr("Qayerda ko‘rinsin", "Где показывать")}</Label>
          <Select value={value.scope} onValueChange={(v) => patch({ scope: v as FestiveScope })}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCOPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {isRu ? opt.labelRu : opt.labelUz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{tr("Jonli ko‘rinishi (oldindan ko‘rish):", "Предпросмотр бегущей строки:")}</span>
          <span>
            {value.tickerEnabled
              ? tr("Holat: Yoqilgan", "Статус: Включена")
              : tr("Holat: O‘chirilgan (faqat effekt)", "Статус: Выключена (только эффект)")}
          </span>
        </div>
        <div className="overflow-hidden rounded-lg border border-border/70">
          <FestiveTickerStrip config={value} text={previewText} preview />
        </div>
      </div>
    </Card>
  );
}
