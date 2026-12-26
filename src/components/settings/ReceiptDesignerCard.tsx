import { useEffect, useMemo, useState } from "react";
import { Printer, Receipt, RotateCcw, Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getDefaultReceiptTemplate, type StoreBusinessType } from "@/lib/constants";
import { useStore } from "@/lib/store";
import { tr, useLang } from "@/lib/i18n";
import type { Product, ReceiptTemplate, Sale } from "@/lib/types";
import { printThermalReceipt } from "@/components/sales/thermal-receipt";
import { toast } from "sonner";
import { ReceiptDesignerControls } from "./receipt/ReceiptDesignerControls";
import { ReceiptLivePreview } from "./receipt/ReceiptLivePreview";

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

function buildSampleReceiptData(businessType: StoreBusinessType): {
  products: Product[];
  sale: Sale;
} {
  if (businessType === "construction") {
    const products: Product[] = [
      {
        id: "demo-1",
        name: "Sement M400 (50 kg)",
        vehicle: "",
        category: "Quruq aralashmalar",
        buyPrice: 38000,
        sellPrice: 46000,
        quantity: 40,
        minQty: 10,
        attributes: { unit: "qop" },
      },
      {
        id: "demo-2",
        name: "Kabel VVGng 3x2.5",
        vehicle: "",
        category: "Kabel va Simlar",
        buyPrice: 11000,
        sellPrice: 14000,
        quantity: 120,
        minQty: 20,
        attributes: { unit: "metr" },
      },
    ];
    return {
      products,
      sale: {
        id: "demo-chek-20260042",
        date: new Date().toISOString(),
        customerId: null,
        sellerId: null,
        vehicle: "",
        items: [
          {
            productId: "demo-1",
            productName: "Sement M400 (50 kg)",
            qty: 10,
            price: 46000,
            buyPrice: 38000,
          },
          {
            productId: "demo-2",
            productName: "Kabel VVGng 3x2.5",
            qty: 10,
            price: 14000,
            buyPrice: 11000,
          },
        ],
        discount: 20000,
        paymentType: "Naqd",
        total: 580000,
        profit: 90000,
        paid: 580000,
        branch: "Asosiy filial",
      },
    };
  }

  if (businessType === "general") {
    const products: Product[] = [
      {
        id: "demo-1",
        name: "Namuna mahsulot 1",
        vehicle: "",
        category: "Asosiy tovarlar",
        buyPrice: 360000,
        sellPrice: 430000,
        quantity: 12,
        minQty: 2,
      },
      {
        id: "demo-2",
        name: "Namuna mahsulot 2",
        vehicle: "",
        category: "Aksessuarlar",
        buyPrice: 55000,
        sellPrice: 85000,
        quantity: 20,
        minQty: 5,
      },
    ];
    return {
      products,
      sale: {
        ...SAMPLE_SALE,
        vehicle: "",
        items: [
          {
            productId: "demo-1",
            productName: "Namuna mahsulot 1",
            qty: 1,
            price: 430000,
            buyPrice: 360000,
          },
          {
            productId: "demo-2",
            productName: "Namuna mahsulot 2",
            qty: 2,
            price: 85000,
            buyPrice: 55000,
          },
        ],
      },
    };
  }

  return { products: SAMPLE_PRODUCTS, sale: SAMPLE_SALE };
}

export function ReceiptDesignerCard() {
  const { lang } = useLang();
  const { receiptTemplate, setReceiptTemplate, user, businessType } = useStore();
  const defaultTemplate = useMemo(
    () => getDefaultReceiptTemplate(businessType, lang === "ru"),
    [businessType, lang],
  );
  const sampleData = useMemo(() => buildSampleReceiptData(businessType), [businessType]);
  const [draft, setDraft] = useState<ReceiptTemplate>(() => ({
    ...defaultTemplate,
    ...receiptTemplate,
  }));

  useEffect(() => {
    setDraft({ ...defaultTemplate, ...receiptTemplate });
  }, [defaultTemplate, receiptTemplate]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify({ ...defaultTemplate, ...receiptTemplate }),
    [defaultTemplate, draft, receiptTemplate],
  );

  const patch = (next: Partial<ReceiptTemplate>) => setDraft((prev) => ({ ...prev, ...next }));

  const handleSave = () => {
    setReceiptTemplate(draft);
    toast.success(
      tr(
        "Chek ko'rinishi saqlandi! Barcha chop etish va PDF cheklarga qo'llanadi.",
        "Дизайн чека сохранён и будет применяться ко всем печатным и PDF-чекам.",
      ),
    );
  };

  const handleReset = () => {
    setDraft({ ...defaultTemplate });
    toast.info(
      tr(
        "Standart shablon tiklandi (saqlash uchun Saqlash tugmasini bosing).",
        "Стандартный шаблон восстановлен (нажмите «Сохранить» для применения).",
      ),
    );
  };

  const handleTestPrint = () => {
    const ok = printThermalReceipt(sampleData.sale, {
      widthMm: draft.paperWidth,
      storeName: user?.storeName || "AvtoStock",
      branchName: user?.branch || tr("Asosiy filial", "Основной филиал"),
      customerName: tr("Alisher Karimov", "Алишер Каримов"),
      customerPhone: "+998 90 123 45 67",
      sellerName: user?.name || tr("Kassir", "Кассир"),
      lang,
      products: sampleData.products,
      receivedCash: 600000,
      template: draft,
    });
    if (!ok) {
      toast.error(
        tr(
          "Brauzer chop etish oynasini blokladi. Pop-up ruxsatini yoqing.",
          "Браузер заблокировал окно печати. Разрешите всплывающие окна.",
        ),
      );
    }
  };

  return (
    <div className="space-y-5">
      <Card className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base">
                {tr("Chek ko'rinishi (Word muharriri)", "Дизайн чека (Редактор)")}
              </h3>
              {isDirty && (
                <Badge variant="secondary" className="text-[11px]">
                  {tr("Saqlanmagan o'zgarishlar", "Несохранённые изменения")}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {tr(
                "Chek yozuvlari, shrift, qalin/qiya uslubi va qog'oz o'lchamini xohlagancha sozlang — PDF va termo-printerda darhol aks etadi.",
                "Настройте текст чека, шрифт, стиль и ширину бумаги — изменения сразу отобразятся в PDF и термопринтере.",
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            {tr("Standart", "Стандарт")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleTestPrint}>
            <Printer className="h-3.5 w-3.5 mr-1.5" />
            {tr("Sinov cheki", "Тестовый чек")}
          </Button>
          <Button type="button" size="sm" onClick={handleSave}>
            <Save className="h-3.5 w-3.5 mr-1.5" />
            {tr("Saqlash", "Сохранить")}
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <ReceiptDesignerControls
          draft={draft}
          patch={patch}
          storeName={user?.storeName}
          businessType={businessType}
        />
        <ReceiptLivePreview
          draft={draft}
          storeName={user?.storeName}
          branchName={user?.branch}
          sellerName={user?.name}
          businessType={businessType}
        />
      </div>
    </div>
  );
}
