import { QrCode, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  getDefaultReceiptSubtitle,
  getDefaultReceiptTemplate,
  type StoreBusinessType,
} from "@/lib/constants";
import type { ReceiptFontFamily, ReceiptQrSize, ReceiptTemplate } from "@/lib/types";
import { ReceiptFontSizeSection, WordFormatBar } from "./WordFormatBar";

function getPresetsForBusiness(businessType: StoreBusinessType): Array<{
  id: string;
  label: string;
  patch: Partial<ReceiptTemplate>;
}> {
  const baseDefault = getDefaultReceiptTemplate(businessType);
  if (businessType === "construction") {
    return [
      { id: "default", label: "Standart", patch: baseDefault },
      {
        id: "construction",
        label: "Qurilish mollari",
        patch: {
          headerSubtitle: "Qurilish materiallari va xo'jalik tovarlari",
          footerTitle: "Xaridingiz uchun rahmat!",
          footerNote: "Qaytarish va almashtirish — chek bilan 3 kun ichida.",
          extraNote: "Yetkazib berish va ulgurji buyurtmalar uchun bog'laning.",
          headerAlign: "center",
          headerBold: true,
          headerItalic: false,
          headerSize: "lg",
          fontFamily: "mono",
        },
      },
      {
        id: "sanitary",
        label: "Santexnika & Elektr",
        patch: {
          headerSubtitle: "Santexnika, elektr jihozlari va asbob-uskunalar",
          footerTitle: "Uyingiz obod bo'lsin!",
          footerNote: "Sifat va kafolat — chek taqdim etilganda amal qiladi.",
          extraNote: "Ustalar va quruvchilar uchun maxsus optom narxlar.",
          headerAlign: "center",
          headerBold: true,
          headerItalic: false,
          headerSize: "lg",
          fontFamily: "sans",
        },
      },
    ];
  }
  if (businessType === "general") {
    return [
      { id: "default", label: "Standart", patch: baseDefault },
      {
        id: "retail",
        label: "Chakana savdo",
        patch: {
          headerSubtitle: "Sifatli mahsulotlar va qulay narxlar",
          footerTitle: "Xaridingiz uchun rahmat!",
          footerNote: "Qaytarish va almashtirish — chek bilan 3 kun ichida.",
          extraNote: "Yana tashrif buyuring!",
          headerAlign: "center",
          headerBold: true,
          headerItalic: false,
          headerSize: "lg",
          fontFamily: "mono",
        },
      },
    ];
  }
  return [
    { id: "default", label: "Standart", patch: baseDefault },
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
}

const VISIBILITY_OPTIONS = [
  { key: "showBranch" as const, label: "Filial nomi", desc: "Qaysi filialdan sotilgani" },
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
];

export function ReceiptDesignerControls({
  draft,
  patch,
  storeName,
  businessType = "auto",
}: {
  draft: ReceiptTemplate;
  patch: (next: Partial<ReceiptTemplate>) => void;
  storeName?: string;
  businessType?: StoreBusinessType;
}) {
  const presets = getPresetsForBusiness(businessType);
  const subtitlePlaceholder = getDefaultReceiptSubtitle(businessType);

  return (
    <div className="xl:col-span-7 space-y-4">
      <Card className="p-5 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Tayyor shablonlar
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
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

        <ReceiptFontSizeSection draft={draft} patch={patch} />
      </Card>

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
              placeholder={storeName || "AvtoStock"}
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
              placeholder={subtitlePlaceholder}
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

      <Card className="p-5 rounded-2xl space-y-3">
        <h4 className="font-semibold text-sm">2. Chek ichida ko&apos;rinadigan maydonlar</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {VISIBILITY_OPTIONS.map((item) => (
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

      <Card className="p-5 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-semibold text-sm">3. Chek pastki qismi (Xayrlashuv va kafolat)</h4>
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
  );
}
