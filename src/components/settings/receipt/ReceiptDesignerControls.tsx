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
import { tr, useLocale } from "@/lib/i18n";
import type { ReceiptFontFamily, ReceiptQrSize, ReceiptTemplate } from "@/lib/types";
import { ReceiptFontSizeSection, WordFormatBar } from "./WordFormatBar";

function getPresetsForBusiness(
  businessType: StoreBusinessType,
  isRu: boolean,
): Array<{
  id: string;
  label: string;
  patch: Partial<ReceiptTemplate>;
}> {
  const baseDefault = getDefaultReceiptTemplate(businessType, isRu);
  if (businessType === "construction") {
    return [
      { id: "default", label: isRu ? "Стандарт" : "Standart", patch: baseDefault },
      {
        id: "construction",
        label: isRu ? "Стройматериалы" : "Qurilish mollari",
        patch: {
          headerSubtitle: isRu
            ? "Строительные материалы и хозтовары"
            : "Qurilish materiallari va xo'jalik tovarlari",
          footerTitle: isRu ? "Спасибо за покупку!" : "Xaridingiz uchun rahmat!",
          footerNote: isRu
            ? "Возврат и обмен — по чеку в течение 3 дней."
            : "Qaytarish va almashtirish — chek bilan 3 kun ichida.",
          extraNote: isRu
            ? "По вопросам доставки и опта обращайтесь по телефону."
            : "Yetkazib berish va ulgurji buyurtmalar uchun bog'laning.",
          headerAlign: "center",
          headerBold: true,
          headerItalic: false,
          headerSize: "lg",
          fontFamily: "mono",
        },
      },
      {
        id: "sanitary",
        label: isRu ? "Сантехника и электрика" : "Santexnika & Elektr",
        patch: {
          headerSubtitle: isRu
            ? "Сантехника, электрика и инструменты"
            : "Santexnika, elektr jihozlari va asbob-uskunalar",
          footerTitle: isRu ? "Уюта вашему дому!" : "Uyingiz obod bo'lsin!",
          footerNote: isRu
            ? "Качество и гарантия — при предъявлении чека."
            : "Sifat va kafolat — chek taqdim etilganda amal qiladi.",
          extraNote: isRu
            ? "Специальные оптовые цены для мастеров и строителей."
            : "Ustalar va quruvchilar uchun maxsus optom narxlar.",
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
      { id: "default", label: isRu ? "Стандарт" : "Standart", patch: baseDefault },
      {
        id: "retail",
        label: isRu ? "Розничная торговля" : "Chakana savdo",
        patch: {
          headerSubtitle: isRu
            ? "Качественные товары и выгодные цены"
            : "Sifatli mahsulotlar va qulay narxlar",
          footerTitle: isRu ? "Спасибо за покупку!" : "Xaridingiz uchun rahmat!",
          footerNote: isRu
            ? "Возврат и обмен — по чеку в течение 3 дней."
            : "Qaytarish va almashtirish — chek bilan 3 kun ichida.",
          extraNote: isRu ? "Ждём вас снова!" : "Yana tashrif buyuring!",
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
    { id: "default", label: isRu ? "Стандарт" : "Standart", patch: baseDefault },
    {
      id: "parts",
      label: isRu ? "Автозапчасти" : "Avto-zapchast",
      patch: {
        headerSubtitle: isRu
          ? "Оригинальные автозапчасти и аккумуляторы"
          : "Original avto ehtiyot qismlar va akkumulyatorlar",
        footerTitle: isRu ? "Спасибо за покупку!" : "Xaridingiz uchun rahmat!",
        footerNote: isRu
          ? "Возврат и обмен — по чеку в течение 3 дней."
          : "Qaytarish va almashtirish — chek bilan 3 kun ichida.",
        extraNote: isRu
          ? "Заказы и консультации через Telegram."
          : "Telegram orqali buyurtma va maslahat olishingiz mumkin.",
        headerAlign: "center",
        headerBold: true,
        headerItalic: false,
        headerSize: "lg",
        fontFamily: "mono",
      },
    },
    {
      id: "service",
      label: isRu ? "Автомасла / Сервис" : "Avto-moy / Servis",
      patch: {
        headerSubtitle: isRu
          ? "Замена автомасла и быстрый техосмотр"
          : "Avto-moy almashtirish va tezkor texnik xizmat",
        footerTitle: isRu ? "Счастливого пути!" : "Yo'lingiz bexatar bo'lsin!",
        footerNote: isRu
          ? "Сохраните чек для следующей замены масла."
          : "Keyingi moy almashtirish muddati uchun chekni saqlang.",
        extraNote: isRu
          ? "Не забывайте проверять масло и фильтры каждые 8 000 км."
          : "Har 8,000 km da moy va filtrni tekshirtirishni unutmang.",
        headerAlign: "center",
        headerBold: true,
        headerItalic: false,
        headerSize: "lg",
        fontFamily: "sans",
      },
    },
  ];
}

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
  const { isRu } = useLocale();
  const presets = getPresetsForBusiness(businessType, isRu);
  const subtitlePlaceholder = getDefaultReceiptSubtitle(businessType, isRu);
  const visibilityOptions = [
    {
      key: "showBranch" as const,
      label: tr("Filial nomi", "Название филиала"),
      desc: tr("Qaysi filialdan sotilgani", "Филиал продажи"),
    },
    {
      key: "showCustomer" as const,
      label: tr("Mijoz ismi va telefoni", "Имя и телефон клиента"),
      desc: tr("Chek tepasida mijoz chiqishi", "Показывать клиента в шапке чека"),
    },
    {
      key: "showSeller" as const,
      label: tr("Sotuvchi / Kassir ismi", "Имя продавца / кассира"),
      desc: tr("Kim sotganini ko'rsatish", "Показывать кассира"),
    },
    {
      key: "showChange" as const,
      label: tr("Qabul qilingan naqd va qaytim", "Полученные наличные и сдача"),
      desc: tr("Naqd to'lovda qaytim qatori", "Строка сдачи при оплате наличными"),
    },
    {
      key: "showBrandFooter" as const,
      label: tr("AvtoStock POS yozuvi", "Подпись AvtoStock POS"),
      desc: tr("Chek eng pastidagi brend izohi", "Брендовая подпись внизу чека"),
    },
  ];

  return (
    <div className="xl:col-span-7 space-y-4">
      <Card className="p-5 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            {tr("Tayyor shablonlar", "Готовые шаблоны")}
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
            <Label className="text-xs">
              {tr("Qog'oz kengligi (printer)", "Ширина бумаги (принтер)")}
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {([80, 58] as const).map((mm) => (
                <Button
                  key={mm}
                  type="button"
                  variant={draft.paperWidth === mm ? "default" : "outline"}
                  size="sm"
                  onClick={() => patch({ paperWidth: mm })}
                >
                  {mm} {tr("mm", "мм")}{" "}
                  {mm === 80 ? tr("(Standart)", "(Стандарт)") : tr("(Tor)", "(Узкий)")}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{tr("Shrift turi", "Шрифт")}</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "mono", label: tr("Chek (Mono)", "Чек (Mono)") },
                  { id: "sans", label: tr("Zamonaviy", "Современный") },
                  { id: "serif", label: tr("Klassik", "Классический") },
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
          <h4 className="font-semibold text-sm">
            {tr("1. Chek yuqori qismi (Sarlavha)", "1. Верхняя часть чека (Заголовок)")}
          </h4>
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
              {tr(
                "Do'kon sarlavhasi (bo'sh bo'lsa do'kon nomi chiqadi)",
                "Заголовок магазина (если пусто — название магазина)",
              )}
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
              {tr("Sarlavha osti yozuvi / shior", "Подзаголовок / слоган")}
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
              {tr("Manzil", "Адрес")}
            </Label>
            <Input
              id="rc-addr"
              placeholder={tr(
                "Masalan: Jizzax sh., Mustaqillik ko'chasi 14",
                "Например: г. Ташкент, ул. Навои 14",
              )}
              value={draft.address}
              onChange={(e) => patch({ address: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rc-phone" className="text-xs">
              {tr("Telefon raqam", "Номер телефона")}
            </Label>
            <Input
              id="rc-phone"
              placeholder={tr("Masalan: +998 90 123 45 67", "Например: +998 90 123 45 67")}
              value={draft.phone}
              onChange={(e) => patch({ phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="rc-social" className="text-xs">
              {tr("Ijtimoiy tarmoq / Telegram / Instagram", "Соцсети / Telegram / Instagram")}
            </Label>
            <Input
              id="rc-social"
              placeholder={tr(
                "Masalan: Instagram: @avtostock.uz | Telegram: @avtostock_bot",
                "Например: Instagram: @avtostock.uz | Telegram: @avtostock_bot",
              )}
              value={draft.socialText}
              onChange={(e) => patch({ socialText: e.target.value })}
            />
          </div>
        </div>
      </Card>

      <Card className="p-5 rounded-2xl space-y-3">
        <h4 className="font-semibold text-sm">
          {tr("2. Chek ichida ko'rinadigan maydonlar", "2. Отображаемые поля в чеке")}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibilityOptions.map((item) => (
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
              <h4 className="font-semibold text-sm">
                {tr("QR kod (Yoqish / O'chirish)", "QR-код (Вкл / Выкл)")}
              </h4>
              <p className="text-[11px] text-muted-foreground">
                {tr(
                  "Chek pastida mijoz skanerlashi uchun QR kod chiqarish",
                  "Печатать QR-код внизу чека для сканирования клиентом",
                )}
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
                {tr(
                  "QR kod havolasi yoki matni (bo'sh qolsa chek ma'lumoti kodlanadi)",
                  "Ссылка или текст QR-кода (если пусто — данные чека)",
                )}
              </Label>
              <Input
                id="rc-qrtext"
                placeholder={tr(
                  "Masalan: https://t.me/avtostock_bot yoki https://instagram.com/avtostock.uz",
                  "Например: https://t.me/avtostock_bot или https://instagram.com/avtostock.uz",
                )}
                value={draft.qrText}
                onChange={(e) => patch({ qrText: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rc-qrlabel" className="text-xs">
                {tr("QR ostidagi yozuv (ixtiyoriy)", "Подпись под QR-кодом (необяз.)")}
              </Label>
              <Input
                id="rc-qrlabel"
                placeholder={tr(
                  "Masalan: Telegram kanalimizga obuna bo'ling",
                  "Например: Подпишитесь на наш Telegram-канал",
                )}
                value={draft.qrLabel}
                onChange={(e) => patch({ qrLabel: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{tr("QR kod kattaligi", "Размер QR-кода")}</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "sm", label: tr("Kichik", "Малый") },
                    { id: "md", label: tr("O'rta", "Средний") },
                    { id: "lg", label: tr("Katta", "Большой") },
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
          <h4 className="font-semibold text-sm">
            {tr(
              "3. Chek pastki qismi (Xayrlashuv va kafolat)",
              "3. Нижняя часть чека (Прощание и гарантия)",
            )}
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
              {tr("Asosiy xayrlashuv matni", "Основной текст благодарности")}
            </Label>
            <Input
              id="rc-ftitle"
              placeholder={tr("Xaridingiz uchun rahmat!", "Спасибо за покупку!")}
              value={draft.footerTitle}
              onChange={(e) => patch({ footerTitle: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rc-fnote" className="text-xs">
              {tr("Kafolat / qaytarish sharti", "Условие гарантии / возврата")}
            </Label>
            <Input
              id="rc-fnote"
              placeholder={tr(
                "Kafolat — chek taqdim etilganda amal qiladi.",
                "Гарантия действует при предъявлении чека.",
              )}
              value={draft.footerNote}
              onChange={(e) => patch({ footerNote: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="rc-extra" className="text-xs">
              {tr(
                "Qo'shimcha izoh / reklama matni (ixtiyoriy)",
                "Дополнительный текст / реклама (необяз.)",
              )}
            </Label>
            <Textarea
              id="rc-extra"
              rows={3}
              placeholder={tr(
                "Masalan: Keyingi xaridingizga 5% chegirma! Ish vaqti: 09:00 - 20:00",
                "Например: Скидка 5% на следующую покупку! Режим работы: 09:00 - 20:00",
              )}
              value={draft.extraNote}
              onChange={(e) => patch({ extraNote: e.target.value })}
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
