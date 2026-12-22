import { useEffect, useMemo, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Save,
  Sparkles,
  Type,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_RECEIPT_TEMPLATE, formatSom } from "@/lib/constants";
import { buildQrDataUrl } from "@/lib/qr-svg";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import type {
  Product,
  ReceiptAlign,
  ReceiptFontFamily,
  ReceiptQrSize,
  ReceiptTemplate,
  ReceiptTitleSize,
  Sale,
} from "@/lib/types";
import { printThermalReceipt } from "@/components/sales/thermal-receipt";
import { toast } from "sonner";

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

function WordFormatBar({
  bold,
  italic,
  align,
  onToggleBold,
  onToggleItalic,
  onAlignChange,
  titleSize,
  onTitleSizeChange,
}: WordFormatBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border/70 bg-muted/40 p-1">
      <Button
        type="button"
        variant={bold ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={onToggleBold}
        title="Qalin (Bold)"
      >
        <Bold className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant={italic ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={onToggleItalic}
        title="Qiya (Italic)"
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
        title="Chapga tekislash"
      >
        <AlignLeft className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant={align === "center" ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={() => onAlignChange("center")}
        title="Markazga tekislash"
      >
        <AlignCenter className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant={align === "right" ? "default" : "ghost"}
        size="icon"
        className="h-7 w-7"
        onClick={() => onAlignChange("right")}
        title="O'ngga tekislash"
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
                ? "Kichik"
                : sz === "md"
                  ? "O'rta"
                  : sz === "lg"
                    ? "Katta"
                    : "Juda katta"}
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

function FontSizeControl({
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
              title="Raqamlarni qalin (Bold) qilish"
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
            title="Kichiklashtirish"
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
            title="Kattalashtirish"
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

const PRESETS: Array<{ id: string; label: string; patch: Partial<ReceiptTemplate> }> = [
  {
    id: "default",
    label: "Standart",
    patch: DEFAULT_RECEIPT_TEMPLATE,
  },
  {
    id: "parts",
    label: "Avto-zapchast",
    patch: {
      headerSubtitle: "Original avto ehtiyot qismlar va akkumulyatorlar",
      footerTitle: "Xaridingiz uchun rahmat!",
      footerNote: "Qaytarish va almashtirish — chek bilan 3 kun ichida.",
      extraNote: "Telegram orqali buyurtma va maslahat olishingiz mumkin.",
      headerAlign: "center",
      headerBold: true,
      headerItalic: false,
      headerSize: "lg",
      fontFamily: "mono",
    },
  },
  {
    id: "service",
    label: "Avto-moy / Servis",
    patch: {
      headerSubtitle: "Avto-moy almashtirish va tezkor texnik xizmat",
      footerTitle: "Yo'lingiz bexatar bo'lsin!",
      footerNote: "Keyingi moy almashtirish muddati uchun chekni saqlang.",
      extraNote: "Har 8,000 km da moy va filtrni tekshirtirishni unutmang.",
      headerAlign: "center",
      headerBold: true,
      headerItalic: false,
      headerSize: "lg",
      fontFamily: "sans",
    },
  },
];

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "demo-1",
    name: "Castrol EDGE 5W-30 (4L)",
    vehicle: "Universal",
    category: "Moylar",
    buyPrice: 360000,
    sellPrice: 430000,
    quantity: 12,
    minQty: 2,
  },
  {
    id: "demo-2",
    name: "Moy filtri MANN W712/95",
    vehicle: "Cobalt",
    category: "Filtrlar",
    buyPrice: 55000,
    sellPrice: 85000,
    quantity: 20,
    minQty: 5,
  },
];

const SAMPLE_SALE: Sale = {
  id: "demo-chek-20260042",
  date: new Date().toISOString(),
  customerId: null,
  sellerId: null,
  vehicle: "Cobalt",
  items: [
    {
      productId: "demo-1",
      productName: "Castrol EDGE 5W-30 (4L)",
      qty: 1,
      price: 430000,
      buyPrice: 360000,
    },
    {
      productId: "demo-2",
      productName: "Moy filtri MANN W712/95",
      qty: 2,
      price: 85000,
      buyPrice: 55000,
    },
  ],
  discount: 20000,
  paymentType: "Naqd",
  total: 580000,
  profit: 110000,
  paid: 580000,
  branch: "Asosiy filial",
};

export function ReceiptDesignerCard() {
  const { lang } = useLang();
  const { receiptTemplate, setReceiptTemplate, user } = useStore();
  const [draft, setDraft] = useState<ReceiptTemplate>(() => ({
    ...DEFAULT_RECEIPT_TEMPLATE,
    ...receiptTemplate,
  }));

  useEffect(() => {
    setDraft({ ...DEFAULT_RECEIPT_TEMPLATE, ...receiptTemplate });
  }, [receiptTemplate]);

  const isDirty = useMemo(
    () =>
      JSON.stringify(draft) !== JSON.stringify({ ...DEFAULT_RECEIPT_TEMPLATE, ...receiptTemplate }),
    [draft, receiptTemplate],
  );

  const patch = (next: Partial<ReceiptTemplate>) => setDraft((prev) => ({ ...prev, ...next }));

  const handleSave = () => {
    setReceiptTemplate(draft);
    toast.success("Chek ko'rinishi saqlandi! Barcha chop etish va PDF cheklarga qo'llanadi.");
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_RECEIPT_TEMPLATE });
    toast.info("Standart shablon tiklandi (saqlash uchun Saqlash tugmasini bosing).");
  };

  const handleTestPrint = () => {
    const ok = printThermalReceipt(SAMPLE_SALE, {
      widthMm: draft.paperWidth,
      storeName: user?.storeName || "AvtoStock",
      branchName: user?.branch || "Asosiy filial",
      customerName: "Alisher Karimov",
      customerPhone: "+998 90 123 45 67",
      sellerName: user?.name || "Kassir",
      lang,
      products: SAMPLE_PRODUCTS,
      receivedCash: 600000,
      template: draft,
    });
    if (!ok) {
      toast.error("Brauzer chop etish oynasini blokladi. Pop-up ruxsatini yoqing.");
    }
  };

  const storeTitle = draft.headerTitle.trim() || user?.storeName || "AvtoStock";
  const fontClass =
    draft.fontFamily === "mono"
      ? "font-mono"
      : draft.fontFamily === "serif"
        ? "font-serif"
        : "font-sans";
  const headerAlignClass =
    draft.headerAlign === "left"
      ? "text-left"
      : draft.headerAlign === "right"
        ? "text-right"
        : "text-center";
  const footerAlignClass =
    draft.footerAlign === "left"
      ? "text-left"
      : draft.footerAlign === "right"
        ? "text-right"
        : "text-center";
  const titleSizeClass =
    draft.headerSize === "sm"
      ? "text-sm"
      : draft.headerSize === "md"
        ? "text-base"
        : draft.headerSize === "xl"
          ? "text-xl"
          : "text-lg";
  const bodyFontStyle = { fontSize: `${draft.bodyFontSize}px` };
  const numberFontStyle = { fontSize: `${draft.numberFontSize}px` };
  const numberWeightClass = draft.numbersBold ? "font-bold" : "font-medium";
  const qrSizePx = draft.qrSize === "sm" ? 84 : draft.qrSize === "lg" ? 136 : 108;
  const qrPreviewPayload =
    draft.qrText.trim() || `${storeTitle} | Chek #20260042 | 580,000 so'm | 21/12/2026`;
  const qrPreviewUrl = useMemo(
    () => (draft.showQrCode ? buildQrDataUrl(qrPreviewPayload, qrSizePx) : ""),
    [draft.showQrCode, qrPreviewPayload, qrSizePx],
  );

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <Card className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base">Chek ko&apos;rinishi (Word muharriri)</h3>
              {isDirty && (
                <Badge variant="secondary" className="text-[11px]">
                  Saqlanmagan o&apos;zgarishlar
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Chek yozuvlari, shrift, qalin/qiya uslubi va qog&apos;oz o&apos;lchamini xohlagancha
              sozlang — PDF va termo-printerda darhol aks etadi.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            Standart
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleTestPrint}>
            <Printer className="h-3.5 w-3.5 mr-1.5" />
            Sinov cheki
          </Button>
          <Button type="button" size="sm" onClick={handleSave}>
            <Save className="h-3.5 w-3.5 mr-1.5" />
            Saqlash
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Word Editor Column */}
        <div className="xl:col-span-7 space-y-4">
          {/* Quick Presets & Paper */}
          <Card className="p-5 rounded-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Tayyor shablonlar
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <Button
                    key={p.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => patch(p.patch)}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-border/60">
              <div className="space-y-1.5">
                <Label className="text-xs">Qog&apos;oz kengligi (printer)</Label>
                <div className="grid grid-cols-2 gap-2">
                  {([80, 58] as const).map((mm) => (
                    <Button
                      key={mm}
                      type="button"
                      variant={draft.paperWidth === mm ? "default" : "outline"}
                      size="sm"
                      onClick={() => patch({ paperWidth: mm })}
                    >
                      {mm} mm {mm === 80 ? "(Standart)" : "(Tor)"}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Shrift turi</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "mono", label: "Chek (Mono)" },
                      { id: "sans", label: "Zamonaviy" },
                      { id: "serif", label: "Klassik" },
                    ] as Array<{ id: ReceiptFontFamily; label: string }>
                  ).map((f) => (
                    <Button
                      key={f.id}
                      type="button"
                      variant={draft.fontFamily === f.id ? "default" : "outline"}
                      size="sm"
                      className="text-xs px-2"
                      onClick={() => patch({ fontFamily: f.id })}
                    >
                      {f.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {/* Word Font Size Controls for Body Text & Numbers */}
            <div className="pt-2 border-t border-border/60 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                <Type className="h-3.5 w-3.5 text-primary" />
                Matn va raqamlarni kattalashtirish
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FontSizeControl
                  label="Barcha matnlar o'lchami"
                  hint="Tovar nomlari, sana, izoh va yozuvlar"
                  value={draft.bodyFontSize}
                  min={9}
                  max={20}
                  presets={[10, 11, 12, 14, 16, 18]}
                  onChange={(bodyFontSize) => patch({ bodyFontSize })}
                />
                <FontSizeControl
                  label="Raqam va summalar o'lchami"
                  hint="Narxlar, miqdor, summa, chegirma, JAMI"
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
          </Card>

          {/* Header Editor */}
          <Card className="p-5 rounded-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-sm">1. Chek yuqori qismi (Sarlavha)</h4>
              <WordFormatBar
                bold={draft.headerBold}
                italic={draft.headerItalic}
                align={draft.headerAlign}
                titleSize={draft.headerSize}
                onToggleBold={() => patch({ headerBold: !draft.headerBold })}
                onToggleItalic={() => patch({ headerItalic: !draft.headerItalic })}
                onAlignChange={(headerAlign) => patch({ headerAlign })}
                onTitleSizeChange={(headerSize) => patch({ headerSize })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rc-title" className="text-xs">
                  Do&apos;kon sarlavhasi (bo&apos;sh bo&apos;lsa do&apos;kon nomi chiqadi)
                </Label>
                <Input
                  id="rc-title"
                  placeholder={user?.storeName || "AvtoStock"}
                  value={draft.headerTitle}
                  onChange={(e) => patch({ headerTitle: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rc-sub" className="text-xs">
                  Sarlavha osti yozuvi / shior
                </Label>
                <Input
                  id="rc-sub"
                  placeholder="Avto ehtiyot qismlari & Akkumulyatorlar"
                  value={draft.headerSubtitle}
                  onChange={(e) => patch({ headerSubtitle: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rc-addr" className="text-xs">
                  Manzil
                </Label>
                <Input
                  id="rc-addr"
                  placeholder="Masalan: Jizzax sh., Mustaqillik ko'chasi 14"
                  value={draft.address}
                  onChange={(e) => patch({ address: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rc-phone" className="text-xs">
                  Telefon raqam
                </Label>
                <Input
                  id="rc-phone"
                  placeholder="Masalan: +998 90 123 45 67"
                  value={draft.phone}
                  onChange={(e) => patch({ phone: e.target.value })}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="rc-social" className="text-xs">
                  Ijtimoiy tarmoq / Telegram / Instagram
                </Label>
                <Input
                  id="rc-social"
                  placeholder="Masalan: Instagram: @avtostock.uz | Telegram: @avtostock_bot"
                  value={draft.socialText}
                  onChange={(e) => patch({ socialText: e.target.value })}
                />
              </div>
            </div>
          </Card>

          {/* Visibility Switches */}
          <Card className="p-5 rounded-2xl space-y-3">
            <h4 className="font-semibold text-sm">2. Chek ichida ko&apos;rinadigan maydonlar</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  key: "showBranch" as const,
                  label: "Filial nomi",
                  desc: "Qaysi filialdan sotilgani",
                },
                {
                  key: "showCustomer" as const,
                  label: "Mijoz ismi va telefoni",
                  desc: "Chek tepasida mijoz chiqishi",
                },
                {
                  key: "showSeller" as const,
                  label: "Sotuvchi / Kassir ismi",
                  desc: "Kim sotganini ko'rsatish",
                },
                {
                  key: "showChange" as const,
                  label: "Qabul qilingan naqd va qaytim",
                  desc: "Naqd to'lovda qaytim qatori",
                },
                {
                  key: "showBrandFooter" as const,
                  label: "AvtoStock POS yozuvi",
                  desc: "Chek eng pastidagi brend izohi",
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 p-3"
                >
                  <div>
                    <div className="text-xs font-medium">{item.label}</div>
                    <div className="text-[11px] text-muted-foreground">{item.desc}</div>
                  </div>
                  <Switch
                    checked={draft[item.key]}
                    onCheckedChange={(checked) => patch({ [item.key]: checked })}
                  />
                </div>
              ))}
            </div>
          </Card>

          {/* QR Code Card */}
          <Card className="p-5 rounded-2xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm">QR kod (Yoqish / O&apos;chirish)</h4>
                  <p className="text-[11px] text-muted-foreground">
                    Chek pastida mijoz skanerlashi uchun QR kod chiqarish
                  </p>
                </div>
              </div>
              <Switch
                checked={draft.showQrCode}
                onCheckedChange={(showQrCode) => patch({ showQrCode })}
              />
            </div>

            {draft.showQrCode && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/60">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="rc-qrtext" className="text-xs">
                    QR kod havolasi yoki matni (bo&apos;sh qolsa chek ma&apos;lumoti kodlanadi)
                  </Label>
                  <Input
                    id="rc-qrtext"
                    placeholder="Masalan: https://t.me/avtostock_bot yoki https://instagram.com/avtostock.uz"
                    value={draft.qrText}
                    onChange={(e) => patch({ qrText: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rc-qrlabel" className="text-xs">
                    QR ostidagi yozuv (ixtiyoriy)
                  </Label>
                  <Input
                    id="rc-qrlabel"
                    placeholder="Masalan: Telegram kanalimizga obuna bo'ling"
                    value={draft.qrLabel}
                    onChange={(e) => patch({ qrLabel: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">QR kod kattaligi</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "sm", label: "Kichik" },
                        { id: "md", label: "O'rta" },
                        { id: "lg", label: "Katta" },
                      ] as Array<{ id: ReceiptQrSize; label: string }>
                    ).map((q) => (
                      <Button
                        key={q.id}
                        type="button"
                        variant={draft.qrSize === q.id ? "default" : "outline"}
                        size="sm"
                        className="text-xs"
                        onClick={() => patch({ qrSize: q.id })}
                      >
                        {q.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* Footer Editor */}
          <Card className="p-5 rounded-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-sm">
                3. Chek pastki qismi (Xayrlashuv va kafolat)
              </h4>
              <WordFormatBar
                bold={draft.footerBold}
                italic={draft.footerItalic}
                align={draft.footerAlign}
                onToggleBold={() => patch({ footerBold: !draft.footerBold })}
                onToggleItalic={() => patch({ footerItalic: !draft.footerItalic })}
                onAlignChange={(footerAlign) => patch({ footerAlign })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rc-ftitle" className="text-xs">
                  Asosiy xayrlashuv matni
                </Label>
                <Input
                  id="rc-ftitle"
                  placeholder="Xaridingiz uchun rahmat!"
                  value={draft.footerTitle}
                  onChange={(e) => patch({ footerTitle: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rc-fnote" className="text-xs">
                  Kafolat / qaytarish sharti
                </Label>
                <Input
                  id="rc-fnote"
                  placeholder="Kafolat — chek taqdim etilganda amal qiladi."
                  value={draft.footerNote}
                  onChange={(e) => patch({ footerNote: e.target.value })}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="rc-extra" className="text-xs">
                  Qo&apos;shimcha izoh / reklama matni (ixtiyoriy)
                </Label>
                <Textarea
                  id="rc-extra"
                  rows={3}
                  placeholder="Masalan: Keyingi xaridingizga 5% chegirma! Ish vaqti: 09:00 - 20:00"
                  value={draft.extraNote}
                  onChange={(e) => patch({ extraNote: e.target.value })}
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Right Live Receipt Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-4">
          <Card className="p-5 rounded-2xl bg-muted/30">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="font-semibold text-sm">Jonli ko&apos;rinish</h4>
                <p className="text-[11px] text-muted-foreground">
                  Namuna chek ({draft.paperWidth} mm)
                </p>
              </div>
              <Badge variant="outline" className="text-[11px]">
                {draft.paperWidth} mm • {draft.fontFamily}
              </Badge>
            </div>

            <div className="flex justify-center py-2">
              <div
                style={bodyFontStyle}
                className={`bg-white text-zinc-900 rounded-md border border-zinc-200 shadow-lg p-5 space-y-3 transition-all ${fontClass} ${
                  draft.paperWidth === 58 ? "w-[255px]" : "w-full max-w-[340px]"
                }`}
              >
                {/* Header preview */}
                <div
                  className={`space-y-1 border-b border-dashed border-zinc-300 pb-3 ${headerAlignClass} ${
                    draft.headerItalic ? "italic" : ""
                  }`}
                >
                  <div
                    className={`${titleSizeClass} ${
                      draft.headerBold ? "font-black" : "font-semibold"
                    } uppercase tracking-tight`}
                  >
                    {storeTitle}
                  </div>
                  {draft.headerSubtitle.trim() && (
                    <div className="text-zinc-600">{draft.headerSubtitle.trim()}</div>
                  )}
                  {draft.showBranch && (
                    <div className="text-zinc-500">{user?.branch || "Asosiy filial"}</div>
                  )}
                  {draft.address.trim() && (
                    <div className="text-zinc-600">{draft.address.trim()}</div>
                  )}
                  {draft.phone.trim() && (
                    <div className="text-zinc-600 tabular-nums">{draft.phone.trim()}</div>
                  )}
                  {draft.socialText.trim() && (
                    <div className="text-zinc-600">{draft.socialText.trim()}</div>
                  )}
                  <div className="text-zinc-500 pt-1">Chek #20260042 • 21/12/2026 14:35</div>
                </div>

                {/* Meta preview */}
                {(draft.showCustomer || draft.showSeller) && (
                  <div className="space-y-0.5 border-b border-dashed border-zinc-300 pb-2.5">
                    {draft.showCustomer && (
                      <>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">Mijoz:</span>
                          <span className="font-medium">Alisher Karimov</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">Tel:</span>
                          <span style={numberFontStyle} className="tabular-nums">
                            +998 90 123 45 67
                          </span>
                        </div>
                      </>
                    )}
                    {draft.showSeller && (
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Kassir:</span>
                        <span>{user?.name || "Kassir"}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-zinc-500">To&apos;lov:</span>
                      <span className="font-bold">Naqd</span>
                    </div>
                  </div>
                )}

                {/* Sample items */}
                <div className="space-y-2 border-b border-dashed border-zinc-300 pb-2.5">
                  <div>
                    <div className="font-semibold">Castrol EDGE 5W-30 (4L)</div>
                    <div className="flex justify-between text-zinc-700">
                      <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                        1 × 430,000 so&apos;m
                      </span>
                      <span
                        style={numberFontStyle}
                        className={`tabular-nums text-zinc-900 ${numberWeightClass}`}
                      >
                        430,000 so&apos;m
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold">Moy filtri MANN W712/95</div>
                    <div className="flex justify-between text-zinc-700">
                      <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                        2 × 85,000 so&apos;m
                      </span>
                      <span
                        style={numberFontStyle}
                        className={`tabular-nums text-zinc-900 ${numberWeightClass}`}
                      >
                        170,000 so&apos;m
                      </span>
                    </div>
                  </div>
                </div>

                {/* Totals */}
                <div className="space-y-1">
                  <div className="flex justify-between text-zinc-600">
                    <span>Summa:</span>
                    <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                      {formatSom(600000)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Chegirma:</span>
                    <span style={numberFontStyle} className={`tabular-nums ${numberWeightClass}`}>
                      -{formatSom(20000)}
                    </span>
                  </div>
                  <div
                    style={{ fontSize: `${Math.max(draft.numberFontSize + 2, 14)}px` }}
                    className="flex justify-between font-black pt-1 border-t border-zinc-300"
                  >
                    <span>JAMI:</span>
                    <span className="tabular-nums">{formatSom(580000)}</span>
                  </div>
                  {draft.showChange && (
                    <div className="pt-1 space-y-0.5 text-zinc-600">
                      <div className="flex justify-between">
                        <span>Qabul qilindi:</span>
                        <span
                          style={numberFontStyle}
                          className={`tabular-nums ${numberWeightClass}`}
                        >
                          {formatSom(600000)}
                        </span>
                      </div>
                      <div className="flex justify-between font-bold text-zinc-900">
                        <span>Qaytim:</span>
                        <span style={numberFontStyle} className="tabular-nums font-bold">
                          {formatSom(20000)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* QR Code preview */}
                {draft.showQrCode && qrPreviewUrl && (
                  <div className="pt-2.5 border-t border-dashed border-zinc-300 flex flex-col items-center gap-1">
                    <img
                      src={qrPreviewUrl}
                      alt="Chek QR kodi"
                      width={qrSizePx}
                      height={qrSizePx}
                      className="rounded border border-zinc-200 bg-white p-0.5"
                    />
                    {draft.qrLabel.trim() && (
                      <div className="text-zinc-600 text-center">{draft.qrLabel.trim()}</div>
                    )}
                  </div>
                )}

                {/* Footer preview */}
                <div
                  className={`pt-2.5 border-t border-dashed border-zinc-300 text-zinc-600 space-y-0.5 ${footerAlignClass} ${
                    draft.footerItalic ? "italic" : ""
                  }`}
                >
                  {draft.footerTitle.trim() && (
                    <div className={draft.footerBold ? "font-bold text-zinc-900" : "font-normal"}>
                      {draft.footerTitle.trim()}
                    </div>
                  )}
                  {draft.footerNote.trim() && <div>{draft.footerNote.trim()}</div>}
                  {draft.extraNote.trim() && (
                    <div className="whitespace-pre-line pt-0.5">{draft.extraNote.trim()}</div>
                  )}
                  {draft.showBrandFooter && (
                    <div className="text-[9px] text-zinc-400 pt-1">AvtoStock POS</div>
                  )}
                </div>
              </div>
            </div>

            {/* Word Font Size Controls for Body Text & Numbers */}
            <div className="pt-2 border-t border-border/60 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                <Type className="h-3.5 w-3.5 text-primary" />
                Matn va raqamlarni kattalashtirish
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FontSizeControl
                  label="Barcha matnlar o'lchami"
                  hint="Tovar nomlari, sana, izoh va yozuvlar"
                  value={draft.bodyFontSize}
                  min={9}
                  max={20}
                  presets={[10, 11, 12, 14, 16, 18]}
                  onChange={(bodyFontSize) => patch({ bodyFontSize })}
                />
                <FontSizeControl
                  label="Raqam va summalar o'lchami"
                  hint="Narxlar, miqdor, summa, chegirma, JAMI"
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
          </Card>
        </div>
      </div>
    </div>
  );
}
