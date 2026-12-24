import { useMemo, useState } from "react";
import { PackagePlus, Plus, Printer, ScanBarcode, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui-kit";
import { useStore } from "@/lib/store";
import { formatSom, getEffectiveSellPrice, getProductUnit } from "@/lib/constants";
import { renderCode128Svg } from "@/lib/barcode-svg";
import type { Product } from "@/lib/types";

type LabelPreset = "40x30" | "58x40" | "a4";

interface PrintQueueItem {
  product: Product;
  code: string;
  copies: number;
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveBarcodeValue(p: Product): string {
  const candidate = (p.barcode || p.sku || p.id || "").trim();
  const ascii = candidate.replace(/[^\x20-\x7e]/g, "");
  return ascii || p.id;
}

export function BarcodePrintPage({ embedded = false }: { embedded?: boolean }) {
  const { products, incoming, usdRate, user, businessType } = useStore();
  const isAutoStore = businessType === "auto";
  const [search, setSearch] = useState("");
  const [preset, setPreset] = useState<LabelPreset>("40x30");
  const [showStoreName, setShowStoreName] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showMeta, setShowMeta] = useState(true);
  const [queue, setQueue] = useState<PrintQueueItem[]>([]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q)) ||
          (p.sku && p.sku.toLowerCase().includes(q)) ||
          (isAutoStore && p.vehicle && p.vehicle.toLowerCase().includes(q))
        );
      })
      .slice(0, 60);
  }, [products, search, isAutoStore]);

  const totalLabels = useMemo(() => queue.reduce((s, q) => s + q.copies, 0), [queue]);

  const addProductToQueue = (p: Product, copies = 1) => {
    setQueue((prev) => {
      const existing = prev.find((it) => it.product.id === p.id);
      if (existing) {
        return prev.map((it) =>
          it.product.id === p.id ? { ...it, copies: Math.min(500, it.copies + copies) } : it,
        );
      }
      return [...prev, { product: p, code: resolveBarcodeValue(p), copies: Math.min(500, copies) }];
    });
  };

  const addFromLatestIncoming = () => {
    const latest = incoming.slice(0, 15);
    if (latest.length === 0) {
      toast.error("Hozircha kirim hujjatlari topilmadi");
      return;
    }
    let added = 0;
    const prodMap = new Map(products.map((p) => [p.id, p]));
    const byProd = new Map<string, { product: Product; copies: number }>();
    for (const inc of latest) {
      const prod = prodMap.get(inc.productId);
      if (!prod) continue;
      const cur = byProd.get(prod.id);
      const q = Math.max(1, Number(inc.qty) || 1);
      if (cur) cur.copies = Math.min(200, cur.copies + q);
      else byProd.set(prod.id, { product: prod, copies: Math.min(200, q) });
      added += 1;
    }
    if (added === 0) {
      toast.error("Mos tovarlar topilmadi");
      return;
    }
    setQueue(
      Array.from(byProd.values()).map(({ product, copies }) => ({
        product,
        code: resolveBarcodeValue(product),
        copies,
      })),
    );
    toast.success(`Oxirgi kirimlardan ${byProd.size} xil tovar navbatga qo'shildi`);
  };

  const handlePrint = () => {
    if (queue.length === 0 || totalLabels === 0) {
      toast.error("Chop etish uchun kamida bitta tovar qo'shing");
      return;
    }
    const win = window.open("", "_blank", "width=850,height=700");
    if (!win) {
      toast.error("Brauzer chop etish oynasini blokladi");
      return;
    }

    const storeTitle = user?.storeName || "AvtoStock";
    const cardsHtml: string[] = [];

    for (const item of queue) {
      const sellSom = getEffectiveSellPrice(item.product, usdRate);
      const svg = renderCode128Svg(item.code, {
        height: preset === "40x30" ? 26 : 34,
        barWidth: preset === "40x30" ? 1.25 : 1.5,
        showText: true,
      });
      const metaParts = [
        item.product.sku ? `SKU: ${item.product.sku}` : "",
        isAutoStore ? item.product.vehicle : getProductUnit(item.product),
      ]
        .filter(Boolean)
        .join(" · ");

      const card = `<div class="label">
        ${showStoreName ? `<div class="store">${escapeHtml(storeTitle)}</div>` : ""}
        <div class="title">${escapeHtml(item.product.name)}</div>
        ${showMeta && metaParts ? `<div class="meta">${escapeHtml(metaParts)}</div>` : ""}
        <div class="barcode">${svg}</div>
        ${showPrice ? `<div class="price">${escapeHtml(formatSom(sellSom))}</div>` : ""}
      </div>`;

      for (let i = 0; i < item.copies; i += 1) {
        cardsHtml.push(card);
      }
    }

    const pageCss =
      preset === "40x30"
        ? `@page { size: 40mm 30mm; margin: 1mm; }
           body { margin: 0; }
           .grid { display: block; }
           .label { width: 38mm; height: 28mm; page-break-after: always; padding: 1mm; box-sizing: border-box; }`
        : preset === "58x40"
          ? `@page { size: 58mm 40mm; margin: 1.5mm; }
             body { margin: 0; }
             .grid { display: block; }
             .label { width: 55mm; height: 37mm; page-break-after: always; padding: 1.5mm; box-sizing: border-box; }`
          : `@page { size: A4; margin: 8mm; }
             body { margin: 0; }
             .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
             .label { border: 1px dashed #bbb; border-radius: 4px; padding: 4mm; break-inside: avoid; }`;

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Shtrix-kod etiketkalar (${totalLabels} dona)</title>
  <style>
    * { font-family: Arial, sans-serif; color: #000; }
    ${pageCss}
    .label { display: flex; flex-direction: column; justify-content: space-between; text-align: center; overflow: hidden; }
    .store { font-size: 8px; text-transform: uppercase; letter-spacing: 0.4px; color: #444; }
    .title { font-size: ${preset === "40x30" ? "9px" : "11px"}; font-weight: 700; line-height: 1.15; max-height: 2.3em; overflow: hidden; }
    .meta { font-size: 8px; color: #555; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .barcode { margin: 1px auto; max-width: 100%; }
    .price { font-size: ${preset === "40x30" ? "11px" : "13px"}; font-weight: 800; }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml.join("")}</div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" className="gap-1.5" onClick={addFromLatestIncoming}>
        <PackagePlus className="h-4 w-4 text-primary" />
        Oxirgi kirimdan qo&apos;shish
      </Button>
      <Button size="sm" className="gap-1.5" onClick={handlePrint} disabled={totalLabels === 0}>
        <Printer className="h-4 w-4" />
        Chop etish ({totalLabels} dona)
      </Button>
    </div>
  );

  return (
    <div className="space-y-5">
      {embedded ? (
        <Card className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ScanBarcode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Barkod etiketka va shtrix-kod chop etish</h3>
              <p className="text-xs text-muted-foreground">
                Termal printer (40×30mm, 58×40mm) yoki A4 qog&apos;ozga cennik va Code-128
                shtrix-kod tayyorlash
              </p>
            </div>
          </div>
          {headerActions}
        </Card>
      ) : (
        <PageHeader
          title="Etiketka va Shtrix-kod chop etish"
          subtitle="Termal printer (40×30mm, 58×40mm) yoki A4 qog'ozga cennik va Code-128 shtrix-kod tayyorlash"
          actions={headerActions}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Chap panel: Tovar qidirish va qo'shish */}
        <Card className="lg:col-span-5 p-4 rounded-2xl space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ScanBarcode className="h-4 w-4 text-primary" />
            Tovarlarni tanlash
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAutoStore
                  ? "Nomi, shtrix-kod, SKU yoki mashina..."
                  : "Nomi, shtrix-kod yoki SKU..."
              }
              className="pl-9 h-9"
            />
          </div>
          <div className="max-h-[420px] overflow-y-auto divide-y divide-border border rounded-xl">
            {filteredProducts.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Mos tovar topilmadi
              </div>
            ) : (
              filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/40 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{p.name}</p>
                    <p className="text-[11px] text-muted-foreground font-mono truncate">
                      {resolveBarcodeValue(p)} · {formatSom(getEffectiveSellPrice(p, usdRate))}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs gap-1 shrink-0"
                    onClick={() => addProductToQueue(p, 1)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Qo&apos;shish
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* O'ng panel: Sozlamalar, navbat va jonli ko'rinish */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="p-4 rounded-2xl space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
              <div>
                <Label className="text-xs">Qog&apos;oz o&apos;lchami</Label>
                <Select value={preset} onValueChange={(v) => setPreset(v as LabelPreset)}>
                  <SelectTrigger className="mt-1 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="40x30">40 × 30 mm (Termal)</SelectItem>
                    <SelectItem value="58x40">58 × 40 mm (Termal)</SelectItem>
                    <SelectItem value="a4">A4 (3 ustunli panjara)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center justify-between sm:justify-start gap-2 text-xs pt-4">
                <Switch checked={showStoreName} onCheckedChange={setShowStoreName} />
                <span>Do&apos;kon nomi</span>
              </label>
              <label className="flex items-center justify-between sm:justify-start gap-2 text-xs pt-4">
                <Switch checked={showPrice} onCheckedChange={setShowPrice} />
                <span>Sotish narxi</span>
              </label>
              <label className="flex items-center justify-between sm:justify-start gap-2 text-xs pt-4">
                <Switch checked={showMeta} onCheckedChange={setShowMeta} />
                <span>{isAutoStore ? "SKU / Mashina" : "SKU / Birlik"}</span>
              </label>
            </div>
          </Card>

          <Card className="p-4 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">
                Chop etish navbati ({queue.length} xil · {totalLabels} dona)
              </span>
              {queue.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs text-destructive"
                  onClick={() => setQueue([])}
                >
                  Tozalash
                </Button>
              )}
            </div>

            {queue.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground border rounded-xl">
                Chap ro&apos;yxatdan tovar qo&apos;shing yoki &quot;Oxirgi kirimdan
                qo&apos;shish&quot; tugmasini bosing.
              </div>
            ) : (
              <div className="overflow-x-auto border rounded-xl">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tovar</TableHead>
                      <TableHead>Shtrix-kod / Kod</TableHead>
                      <TableHead className="w-24 text-right">Nusxa</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {queue.map((item) => (
                      <TableRow key={item.product.id}>
                        <TableCell className="text-xs font-medium">{item.product.name}</TableCell>
                        <TableCell className="text-xs">
                          <Input
                            value={item.code}
                            onChange={(e) =>
                              setQueue((prev) =>
                                prev.map((x) =>
                                  x.product.id === item.product.id
                                    ? { ...x, code: e.target.value }
                                    : x,
                                ),
                              )
                            }
                            className="h-7 text-xs font-mono"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            min={1}
                            max={500}
                            value={item.copies}
                            onChange={(e) =>
                              setQueue((prev) =>
                                prev.map((x) =>
                                  x.product.id === item.product.id
                                    ? {
                                        ...x,
                                        copies: Math.min(
                                          500,
                                          Math.max(1, Number(e.target.value) || 1),
                                        ),
                                      }
                                    : x,
                                ),
                              )
                            }
                            className="h-7 text-xs text-right"
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() =>
                              setQueue((prev) =>
                                prev.filter((x) => x.product.id !== item.product.id),
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Jonli ko'rinish (Preview) */}
            {queue.length > 0 && (
              <div className="pt-2 space-y-2">
                <Label className="text-xs text-muted-foreground">Namuna ko&apos;rinishi</Label>
                <div className="flex flex-wrap gap-3">
                  {queue.slice(0, 3).map((item) => {
                    const svg = renderCode128Svg(item.code, {
                      height: 30,
                      barWidth: 1.3,
                      showText: true,
                    });
                    return (
                      <div
                        key={item.product.id}
                        className="w-48 rounded-lg border bg-white text-black p-2.5 text-center space-y-1 shadow-xs"
                      >
                        {showStoreName && (
                          <div className="text-[9px] uppercase tracking-wide text-neutral-500">
                            {user?.storeName || "AvtoStock"}
                          </div>
                        )}
                        <div className="text-[11px] font-bold leading-tight line-clamp-2">
                          {item.product.name}
                        </div>
                        {showMeta &&
                          (item.product.sku ||
                            (isAutoStore
                              ? item.product.vehicle
                              : getProductUnit(item.product))) && (
                            <div className="text-[9px] text-neutral-500 truncate">
                              {[
                                item.product.sku,
                                isAutoStore ? item.product.vehicle : getProductUnit(item.product),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          )}
                        <div className="py-0.5" dangerouslySetInnerHTML={{ __html: svg }} />
                        {showPrice && (
                          <div className="text-xs font-extrabold">
                            {formatSom(getEffectiveSellPrice(item.product, usdRate))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
