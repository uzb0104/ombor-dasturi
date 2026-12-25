import { useState, useEffect, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Check, ChevronsUpDown, AlertCircle } from "lucide-react";
import { getProductUnitsForBusiness } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { ProductVehiclesPicker } from "./ProductVehiclesPicker";
import { ProductPriceSection } from "./ProductPriceSection";
import { ProductCategoryAttributes } from "./ProductCategoryAttributes";
import { ProductBarcodeEntry } from "./ProductBarcodeEntry";
import { ProductImagePicker } from "./ProductImagePicker";
import {
  buildValidatedAttributes,
  emptyProductForm,
  extractProductVehicles,
  productToFormState,
  type FormState,
} from "./product-form-helpers";

export type { FormState };

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingId: string | null;
  editingProduct: Product | null;
  categories: readonly string[];
  vehicleBrands: readonly string[];
  products: Product[];
  usdRate: number;
  onSaved: () => void;
}

export function ProductFormDialog({
  open,
  onOpenChange,
  editingId,
  editingProduct,
  categories,
  vehicleBrands,
  products,
  usdRate,
  onSaved,
}: ProductFormDialogProps) {
  const t = useT();
  const { addProduct, updateProduct, simpleMode, businessType } = useStore();
  const isAutoStore = businessType === "auto";
  const [buyCurrency, setBuyCurrency] = useState<"UZS" | "USD">(() => (simpleMode ? "UZS" : "USD"));
  const [showVehiclesInSimple, setShowVehiclesInSimple] = useState(false);
  const [categoryComboOpen, setCategoryComboOpen] = useState(false);
  const [entryMode, setEntryMode] = useState<"scanner" | "manual">("scanner");
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const qtyInputRef = useRef<HTMLInputElement>(null);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
    [categories],
  );

  const [form, setForm] = useState<FormState>(() =>
    emptyProductForm(
      categories[0] || "Dvigatel",
      simpleMode ? "Universal" : vehicleBrands[0] || "",
    ),
  );

  const availableUnits = useMemo(() => {
    const base = [...getProductUnitsForBusiness(businessType)];
    if (form.unit && !base.includes(form.unit)) {
      base.push(form.unit);
    }
    return base;
  }, [businessType, form.unit]);

  useEffect(() => {
    if (editingProduct && editingId) {
      setBuyCurrency(
        editingProduct.currency === "UZS" && !editingProduct.buyPriceUsd ? "UZS" : "USD",
      );
      setForm(productToFormState(editingProduct, categories, vehicleBrands, usdRate));
      setEntryMode(editingProduct.barcode ? "scanner" : "manual");
      setShowVehiclesInSimple(false);
    } else if (open) {
      setBuyCurrency(simpleMode ? "UZS" : "USD");
      setForm(
        emptyProductForm(
          categories[0] || "Dvigatel",
          simpleMode ? "Universal" : vehicleBrands[0] || "",
        ),
      );
      setEntryMode("scanner");
      setShowVehiclesInSimple(false);
      setTimeout(() => barcodeInputRef.current?.focus(), 60);
    }
  }, [editingProduct, editingId, open, categories, vehicleBrands, usdRate, simpleMode]);

  const barcodeMatch = useMemo(() => {
    const code = form.barcode.trim().toLowerCase();
    if (!code || editingId) return null;
    return products.find((p) => p.barcode && p.barcode.trim().toLowerCase() === code) || null;
  }, [editingId, form.barcode, products]);

  const applyScannedExistingProduct = (match: Product) => {
    const vehs = extractProductVehicles(match);
    setForm((f) => ({
      ...f,
      name: match.name,
      barcode: match.barcode || f.barcode,
      sku: match.sku || f.sku,
      vehicles: vehs.length > 0 ? vehs : f.vehicles,
      vehicle: match.vehicle || vehs.join(", "),
      category: match.category || f.category,
      buyPrice: match.buyPrice || f.buyPrice,
      buyPriceUsd: match.buyPriceUsd || f.buyPriceUsd,
      sellPrice: match.sellPrice || f.sellPrice,
      sellPriceUsd: match.sellPriceUsd || f.sellPriceUsd,
      wholesalePrice: Number(match.attributes?.wholesalePrice || f.wholesalePrice || 0),
      wholesalePriceUsd: Number(match.attributes?.wholesalePriceUsd || f.wholesalePriceUsd || 0),
      minQty: match.minQty || f.minQty,
      image: match.image || f.image,
    }));
    toast.info(`"${match.name}" topildi! Qo'shiladigan sonini kiriting.`);
    setTimeout(() => qtyInputRef.current?.focus(), 40);
  };

  const duplicateMatch = useMemo(() => {
    if (editingId) return null;
    if (barcodeMatch) return barcodeMatch;
    if (!form.name.trim()) return null;
    const normName = form.name.trim().toLowerCase();
    const currentVehs = form.vehicles.filter(Boolean);
    const normVehStr = currentVehs.join(", ").toLowerCase();

    return products.find((p) => {
      if ((p.name || "").trim().toLowerCase() !== normName) return false;
      if (currentVehs.length > 0) {
        return (p.vehicle || "").trim().toLowerCase() === normVehStr;
      }
      return true;
    });
  }, [editingId, barcodeMatch, form.name, form.vehicles, products]);

  const submit = () => {
    if (!form.name.trim()) {
      toast.error(t("products.nameRequired"));
      return;
    }
    if (categories.length === 0) {
      toast.error(t("products.categoriesNotLoaded"));
      return;
    }
    const category = categories.includes(form.category)
      ? form.category
      : categories[0] || "Dvigatel";
    const selectedVehicles = !isAutoStore
      ? []
      : form.vehicles.length > 0
        ? Array.from(new Set(form.vehicles.filter(Boolean)))
        : simpleMode
          ? ["Universal"]
          : vehicleBrands[0]
            ? [vehicleBrands[0]]
            : ["Universal"];
    const attrCheck = buildValidatedAttributes(form, category, t);
    if (attrCheck.error) {
      toast.error(attrCheck.error);
      return;
    }

    const payload = {
      name: form.name.trim(),
      barcode: entryMode === "manual" ? "" : form.barcode.trim(),
      sku: form.sku.trim(),
      vehicle: selectedVehicles.join(", "),
      vehicles: selectedVehicles,
      category,
      supplierId: editingId ? products.find((p) => p.id === editingId)?.supplierId || null : null,
      buyPrice: form.buyPrice,
      buyPriceUsd: form.buyPriceUsd,
      sellPrice: form.sellPrice || form.buyPrice,
      sellPriceUsd: form.sellPriceUsd || form.buyPriceUsd,
      quantity: form.quantity,
      minQty: form.minQty,
      image: form.image.trim() || null,
      attributes: attrCheck.attributes,
    };

    if (editingId) {
      updateProduct(editingId, payload);
      toast.success(t("products.updated"));
    } else {
      const normName = payload.name.toLowerCase();
      const normVeh = payload.vehicle.toLowerCase();
      const normBarcode = payload.barcode.toLowerCase();
      const existingProduct = products.find((p) => {
        if (normBarcode && p.barcode && p.barcode.trim().toLowerCase() === normBarcode) return true;
        const pName = (p.name || "").trim().toLowerCase();
        const pVeh = (p.vehicle || "").trim().toLowerCase();
        if (pName !== normName) return false;
        return !(normVeh && pVeh && normVeh !== pVeh);
      });

      if (existingProduct) {
        const oldQty = Number(existingProduct.quantity) || 0;
        const newTotalQty = oldQty + (Number(payload.quantity) || 0);
        updateProduct(existingProduct.id, {
          ...existingProduct,
          barcode: payload.barcode || existingProduct.barcode || "",
          sku: payload.sku || existingProduct.sku || "",
          image: payload.image || existingProduct.image || null,
          quantity: newTotalQty,
          buyPrice: payload.buyPrice > 0 ? payload.buyPrice : existingProduct.buyPrice,
          buyPriceUsd:
            (payload.buyPriceUsd || 0) > 0 ? payload.buyPriceUsd : existingProduct.buyPriceUsd,
          sellPrice: payload.sellPrice > 0 ? payload.sellPrice : existingProduct.sellPrice,
          sellPriceUsd:
            (payload.sellPriceUsd || 0) > 0 ? payload.sellPriceUsd : existingProduct.sellPriceUsd,
          attributes:
            payload.attributes || existingProduct.attributes
              ? { ...(existingProduct.attributes || {}), ...(payload.attributes || {}) }
              : undefined,
          minQty: payload.minQty > 0 ? payload.minQty : existingProduct.minQty,
        });
        toast.success(
          `"${existingProduct.name}" bazada mavjud ekan! Yangi qator ochilmadi, qoldig'i ${oldQty} tadan ${newTotalQty} taga oshirildi.`,
          { duration: 5000 },
        );
      } else {
        addProduct({ id: `prd_${Math.random().toString(36).slice(2, 9)}`, ...payload });
        toast.success(t("products.created"));
      }
    }
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card border rounded-2xl shadow-elevated">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {editingId ? "Tovarni tahrirlash" : "Yangi tovar"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <ProductBarcodeEntry
            entryMode={entryMode}
            onSelectScanner={() => {
              setEntryMode("scanner");
              setTimeout(() => barcodeInputRef.current?.focus(), 40);
            }}
            onSelectManual={() => {
              setEntryMode("manual");
              setForm((f) => ({ ...f, barcode: "" }));
              setTimeout(() => nameInputRef.current?.focus(), 40);
            }}
            barcode={form.barcode}
            sku={form.sku}
            onBarcodeChange={(barcode) => setForm((f) => ({ ...f, barcode }))}
            onSkuChange={(sku) => setForm((f) => ({ ...f, sku }))}
            barcodeInputRef={barcodeInputRef}
            nameInputRef={nameInputRef}
            barcodeMatch={barcodeMatch}
            onApplyMatch={applyScannedExistingProduct}
          />

          <ProductImagePicker
            value={form.image}
            onChange={(image) => setForm((f) => ({ ...f, image }))}
          />

          <div>
            <Label className="text-sm font-semibold text-foreground">Nomi *</Label>
            <Input
              ref={nameInputRef}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={
                businessType === "construction"
                  ? "Masalan: Kabel VVG 3x2.5 yoki Sement M400"
                  : businessType === "general"
                    ? "Masalan: Mahsulot nomi"
                    : "Masalan: Tormoz kolodkasi"
              }
              className="mt-1"
            />
            {duplicateMatch && (
              <div className="mt-2 flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs animate-in fade-in duration-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div>
                  <span className="font-semibold">Bazada mavjud tovar!</span> Hozir omborda{" "}
                  <span className="font-bold underline">{duplicateMatch.quantity} ta</span> bor.
                  Saqlaganingizda yangi qator ochilmaydi, kiritgan miqdoringiz avtomatik mavjud
                  qoldiqqa qo&apos;shiladi.
                </div>
              </div>
            )}
          </div>

          {isAutoStore &&
            (simpleMode && !showVehiclesInSimple ? (
              <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Mashina turi:{" "}
                  <strong className="text-foreground">
                    {form.vehicles.length > 0 ? form.vehicles.join(", ") : "Universal"}
                  </strong>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-primary"
                  onClick={() => setShowVehiclesInSimple(true)}
                >
                  Mashina tanlash (ixtiyoriy)
                </Button>
              </div>
            ) : (
              <ProductVehiclesPicker
                vehicleBrands={vehicleBrands}
                selectedVehicles={form.vehicles}
                onChange={(vehs) =>
                  setForm((f) => ({ ...f, vehicles: vehs, vehicle: vehs.join(", ") }))
                }
              />
            ))}

          <div>
            <Label className="text-sm font-semibold text-foreground">Kategoriya</Label>
            <Popover open={categoryComboOpen} onOpenChange={setCategoryComboOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={categoryComboOpen}
                  className="w-full justify-between mt-1 h-9 px-3 text-left font-normal bg-card hover:bg-muted/40 border-border"
                >
                  <span className="truncate">{form.category || "Kategoriyani tanlang..."}</span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[--radix-popover-trigger-width] min-w-[240px] p-0"
                align="start"
              >
                <Command>
                  <CommandInput placeholder="Kategoriya qidirish..." autoFocus />
                  <CommandList className="max-h-60 overflow-y-auto">
                    <CommandEmpty className="py-3 text-center text-xs text-muted-foreground">
                      Kategoriya topilmadi
                    </CommandEmpty>
                    <CommandGroup>
                      {sortedCategories.map((c) => (
                        <CommandItem
                          key={c}
                          value={c}
                          onSelect={() => {
                            setForm({ ...form, category: c });
                            setCategoryComboOpen(false);
                          }}
                          className="cursor-pointer hover:bg-accent/40 flex items-center justify-between py-2 px-3 text-sm"
                        >
                          <span className="font-medium">{c}</span>
                          <Check
                            className={cn(
                              "h-4 w-4 text-primary ml-2",
                              form.category === c ? "opacity-100" : "opacity-0",
                            )}
                          />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div>
            <Label className="text-sm font-semibold text-foreground">
              Mahsulot brendi (ixtiyoriy)
            </Label>
            <Input
              value={form.unitBrand}
              onChange={(e) => setForm({ ...form, unitBrand: e.target.value })}
              placeholder="Xitoy"
              className="mt-1"
            />
          </div>

          <ProductCategoryAttributes
            category={form.category}
            amperage={form.amperage}
            setAmperage={(v) => setForm({ ...form, amperage: v })}
            voltage={form.voltage}
            setVoltage={(v) => setForm({ ...form, voltage: v })}
            customVoltage={form.customVoltage}
            setCustomVoltage={(v) => setForm({ ...form, customVoltage: v })}
            tireSize={form.tireSize}
            setTireSize={(v) => setForm({ ...form, tireSize: v })}
            tireSeason={form.tireSeason}
            setTireSeason={(v) => setForm({ ...form, tireSeason: v })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-sm font-semibold text-foreground">Soni</Label>
              <Input
                ref={qtyInputRef}
                type="number"
                min="0"
                step="any"
                value={form.quantity || ""}
                placeholder="0"
                onChange={(e) =>
                  setForm({
                    ...form,
                    quantity: e.target.value === "" ? 0 : Math.max(0, +e.target.value),
                  })
                }
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-sm font-semibold text-foreground">O&apos;lchov birligi</Label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {availableUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-sm font-semibold text-foreground">
                Min. qoldiq (ogohlantirish)
              </Label>
              <Input
                type="number"
                min="0"
                step="any"
                value={form.minQty || ""}
                placeholder="0"
                onChange={(e) =>
                  setForm({
                    ...form,
                    minQty: e.target.value === "" ? 0 : Math.max(0, +e.target.value),
                  })
                }
                className="mt-1"
              />
            </div>
          </div>

          <ProductPriceSection
            buyCurrency={buyCurrency}
            setBuyCurrency={setBuyCurrency}
            buyPrice={form.buyPrice}
            buyPriceUsd={form.buyPriceUsd}
            sellPrice={form.sellPrice}
            sellPriceUsd={form.sellPriceUsd}
            wholesalePrice={form.wholesalePrice}
            wholesalePriceUsd={form.wholesalePriceUsd}
            usdRate={usdRate}
            onPriceChange={(val, isUsd) => {
              if (isUsd) {
                setForm((f) => {
                  const shouldSyncSell = !f.sellPriceUsd || f.sellPriceUsd === f.buyPriceUsd;
                  const buyUzs = Math.round(val * usdRate);
                  return {
                    ...f,
                    buyPriceUsd: val,
                    buyPrice: buyUzs,
                    sellPriceUsd: shouldSyncSell ? val : f.sellPriceUsd,
                    sellPrice: shouldSyncSell ? buyUzs : f.sellPrice,
                  };
                });
              } else {
                setForm((f) => {
                  const shouldSyncSell = !f.sellPrice || f.sellPrice === f.buyPrice;
                  const buyUsd = usdRate > 0 ? Number((val / usdRate).toFixed(2)) : 0;
                  return {
                    ...f,
                    buyPrice: val,
                    buyPriceUsd: buyUsd,
                    sellPrice: shouldSyncSell ? val : f.sellPrice,
                    sellPriceUsd: shouldSyncSell ? buyUsd : f.sellPriceUsd,
                  };
                });
              }
            }}
            onSellPriceChange={(val, isUsd) => {
              if (isUsd) {
                setForm((f) => ({
                  ...f,
                  sellPriceUsd: val,
                  sellPrice: Math.round(val * usdRate),
                }));
              } else {
                setForm((f) => ({
                  ...f,
                  sellPrice: val,
                  sellPriceUsd: usdRate > 0 ? Number((val / usdRate).toFixed(2)) : 0,
                }));
              }
            }}
            onWholesalePriceChange={(val, isUsd) => {
              if (isUsd) {
                setForm((f) => ({
                  ...f,
                  wholesalePriceUsd: val,
                  wholesalePrice: Math.round(val * usdRate),
                }));
              } else {
                setForm((f) => ({
                  ...f,
                  wholesalePrice: val,
                  wholesalePriceUsd: usdRate > 0 ? Number((val / usdRate).toFixed(2)) : 0,
                }));
              }
            }}
          />
        </div>

        <DialogFooter className="mt-3">
          <Button
            onClick={submit}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-6 py-2 rounded-xl"
          >
            Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
