import { useEffect, useMemo, useState } from "react";
import { Printer, Receipt, RotateCcw, Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_RECEIPT_TEMPLATE } from "@/lib/constants";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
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

  return (
    <div className="space-y-5">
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
        <ReceiptDesignerControls draft={draft} patch={patch} storeName={user?.storeName} />
        <ReceiptLivePreview
          draft={draft}
          storeName={user?.storeName}
          branchName={user?.branch}
          sellerName={user?.name}
        />
      </div>
    </div>
  );
}
