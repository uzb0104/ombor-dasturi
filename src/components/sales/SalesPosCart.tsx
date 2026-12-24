import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ShoppingCart,
  Trash2,
  HandCoins,
  Minus,
  Plus,
  Banknote,
  BookmarkPlus,
  PauseCircle,
  Tag,
  User,
} from "lucide-react";
import { formatSom } from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Customer } from "@/lib/types";
import type { CartItem } from "./SalesPosView";

interface SalesPosCartProps {
  cart: CartItem[];
  subtotal: number;
  discountAmount: number;
  discountMode: "som" | "pct";
  setDiscountMode: (m: "som" | "pct") => void;
  discountInput: number;
  setDiscountInput: (v: number) => void;
  finalTotal: number;
  priceTier: "retail" | "wholesale";
  onPriceTierChange: (tier: "retail" | "wholesale") => void;
  paymentType: "Naqd" | "Karta" | "O'tkazma" | "Aralash";
  setPaymentType: (t: "Naqd" | "Karta" | "O'tkazma" | "Aralash") => void;
  mixedCash: number;
  setMixedCash: (v: number) => void;
  receivedCash: number;
  setReceivedCash: (v: number) => void;
  customers: Customer[];
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
  updateItemQty: (productId: string, delta: number) => void;
  setItemExactQty: (productId: string, rawVal: number) => void;
  setItemPrice: (productId: string, price: number) => void;
  canSellBelowCost: boolean;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  onHoldCart: () => void;
  onOpenOrderDialog?: () => void;
  onOpenDebtDialog: () => void;
  onCheckout: () => void;
}

export function SalesPosCart({
  cart,
  subtotal,
  discountAmount,
  discountMode,
  setDiscountMode,
  discountInput,
  setDiscountInput,
  finalTotal,
  priceTier,
  onPriceTierChange,
  paymentType,
  setPaymentType,
  mixedCash,
  setMixedCash,
  receivedCash,
  setReceivedCash,
  customers,
  selectedCustomerId,
  setSelectedCustomerId,
  updateItemQty,
  setItemExactQty,
  setItemPrice,
  canSellBelowCost,
  removeFromCart,
  clearCart,
  onHoldCart,
  onOpenOrderDialog,
  onOpenDebtDialog,
  onCheckout,
}: SalesPosCartProps) {
  const { lang } = useLang();
  const businessType = useStore((s) => s.businessType);
  const isAutoStore = businessType === "auto";
  const [showDiscountBox, setShowDiscountBox] = useState(false);

  const quickCashOptions = useMemo(() => {
    if (finalTotal <= 0) return [];
    const rounded50k = Math.ceil(finalTotal / 50000) * 50000;
    const rounded100k = Math.ceil(finalTotal / 100000) * 100000;
    const vals = [finalTotal, rounded50k, rounded100k, rounded100k + 100000];
    return Array.from(new Set(vals)).slice(0, 4);
  }, [finalTotal]);

  const changeAmount = receivedCash > 0 ? receivedCash - finalTotal : 0;
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId],
  );

  return (
    <Card className="rounded-2xl border-border/80 shadow-lg bg-card overflow-hidden flex flex-col">
      {/* Cart Header */}
      <div className="p-4 border-b border-border/60 bg-muted/20 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ShoppingCart className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-foreground truncate">
              {lang === "ru" ? "Корзина кассы" : "Kassa Savati"}
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {cart.length === 0
                ? lang === "ru"
                  ? "Корзина пуста"
                  : "Savat bo'sh"
                : `${cart.length} ${lang === "ru" ? "поз." : "xil mahsulot"}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {cart.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onHoldCart}
              className="h-8 px-2 text-xs font-semibold border-border/80"
              title={
                lang === "ru"
                  ? "Отложить текущий чек"
                  : "Chekni kutishga olib turish (keyingi mijoz uchun)"
              }
            >
              <PauseCircle className="h-3.5 w-3.5 mr-1 text-primary" />
              <span className="hidden sm:inline">
                {lang === "ru" ? "Отложить" : "Kechiktirish"}
              </span>
            </Button>
          )}

          {onOpenOrderDialog && cart.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenOrderDialog}
              className="h-8 px-2 text-xs font-semibold border-sky-500/40 text-sky-600 hover:bg-sky-500/10 dark:text-sky-400"
              title="Mijoz uchun tovarlarni band qilish (Zakaz)"
            >
              <BookmarkPlus className="h-3.5 w-3.5 mr-1" />
              <span>Zakaz</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenDebtDialog}
            disabled={cart.length === 0}
            className="h-8 px-2.5 text-xs font-bold border-amber-500/50 text-amber-600 hover:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/40 shadow-xs transition-colors cursor-pointer"
            title={
              lang === "ru"
                ? "Оформить товары в корзине в долг (F4)"
                : "Savatdagi mahsulotlarni qarzga rasmiylashtirish (F4)"
            }
          >
            <HandCoins className="h-3.5 w-3.5 mr-1 text-amber-500" />
            {lang === "ru" ? "В долг" : "Qarzga"}
          </Button>

          {cart.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={clearCart}
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              title={lang === "ru" ? "Очистить корзину" : "Savatni tozalash"}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Cart Items List */}
      <div className="p-3.5 divide-y divide-border/50 lg:max-h-[280px] lg:overflow-y-auto">
        {cart.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground space-y-2">
            <ShoppingCart className="h-10 w-10 mx-auto opacity-30 stroke-1" />
            <p className="text-xs">
              {lang === "ru" ? "Корзина пока пуста" : "Savat hozircha bo'sh"}
            </p>
            <p className="text-[11px] text-muted-foreground max-w-[210px] mx-auto">
              {lang === "ru"
                ? "Выберите товары слева или отсканируйте штрих-код."
                : "Chap tarafdan tovarlarni tanlang yoki shtrix-kodni skanerlang."}
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <div key={item.productId} className="py-2.5 first:pt-0 last:pb-0 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {isAutoStore && (
                      <Badge
                        variant="outline"
                        className="text-[9px] px-1 py-0 font-normal bg-muted/60 shrink-0"
                      >
                        {item.vehicle}
                      </Badge>
                    )}
                    <h5 className="font-semibold text-xs text-foreground truncate">
                      {item.productName}
                    </h5>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {lang === "ru" ? "На складе:" : "Omborda:"} {item.availableStock} {item.unit}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeFromCart(item.productId)}
                  className="h-6 w-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center border border-border/80 rounded-lg bg-background shadow-xs">
                  <button
                    type="button"
                    onClick={() => updateItemQty(item.productId, -1)}
                    className="h-8 w-8 sm:h-7 sm:w-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-l-lg transition-colors"
                  >
                    <Minus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  </button>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    max={item.availableStock}
                    value={item.qty}
                    onChange={(e) => setItemExactQty(item.productId, Number(e.target.value))}
                    className="w-11 h-8 sm:h-7 text-center text-xs font-bold bg-transparent border-0 focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => updateItemQty(item.productId, 1)}
                    disabled={item.qty >= item.availableStock}
                    className="h-8 w-8 sm:h-7 sm:w-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-r-lg disabled:opacity-30 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  </button>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <div className="flex flex-col items-end">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-muted-foreground">Narx:</span>
                      <input
                        type="number"
                        min={0}
                        value={item.price}
                        onChange={(e) => setItemPrice(item.productId, Number(e.target.value))}
                        className={`w-24 h-6 px-1.5 text-right text-[11px] font-semibold rounded-md border bg-background tabular-nums ${
                          !canSellBelowCost && item.buyPrice > 0 && item.price < item.buyPrice
                            ? "border-destructive text-destructive"
                            : "border-border/70 text-foreground"
                        }`}
                      />
                    </div>
                    <span className="font-bold text-xs sm:text-sm text-foreground tabular-nums block mt-0.5">
                      {formatSom(item.qty * item.price)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Checkout Section */}
      <div className="p-4 border-t border-border/70 bg-muted/15 space-y-3">
        {/* Price Tier (Chakana / Optom) Switch */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-2.5 py-1.5">
          <span className="text-[11px] font-semibold text-muted-foreground">
            {lang === "ru" ? "Тип цены:" : "Narx turi:"}
          </span>
          <div className="inline-flex rounded-lg bg-muted/60 p-0.5 border border-border/50">
            <button
              type="button"
              onClick={() => onPriceTierChange("retail")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                priceTier === "retail"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {lang === "ru" ? "Розница" : "Chakana"}
            </button>
            <button
              type="button"
              onClick={() => onPriceTierChange("wholesale")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                priceTier === "wholesale"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {lang === "ru" ? "Оптом" : "Optom"}
            </button>
          </div>
        </div>

        {/* Optional Customer + Discount toggle row */}
        <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
          <div className="flex items-center gap-1.5 bg-background px-2.5 h-8 rounded-xl border border-border/70">
            <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
              <SelectTrigger className="h-7 border-0 bg-transparent shadow-none p-0 focus:ring-0 text-xs">
                <SelectValue placeholder={lang === "ru" ? "Общий клиент" : "Umumiy mijoz"} />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                <SelectItem value="none">
                  {lang === "ru" ? "Umumiy mijoz (kassa)" : "Umumiy mijoz"}
                </SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant={showDiscountBox || discountAmount > 0 ? "default" : "outline"}
            size="sm"
            onClick={() => setShowDiscountBox((v) => !v)}
            disabled={cart.length === 0}
            className="h-8 px-2.5 rounded-xl text-xs font-semibold gap-1"
          >
            <Tag className="h-3.5 w-3.5" />
            <span>{discountAmount > 0 ? `-${formatSom(discountAmount)}` : "Chegirma"}</span>
          </Button>
        </div>
        {selectedCustomer && selectedCustomer.debt > 0 && (
          <div className="flex items-center justify-between text-[11px] px-1">
            <span className="text-muted-foreground">Mijozning joriy qarzi:</span>
            <Badge
              variant="outline"
              className="text-[10px] border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            >
              {formatSom(selectedCustomer.debt)}
            </Badge>
          </div>
        )}

        {/* Discount editor */}
        {(showDiscountBox || discountAmount > 0) && cart.length > 0 && (
          <div className="p-2.5 rounded-xl border border-border/70 bg-background/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-muted/50 p-0.5 rounded-lg border border-border/60">
                {(["pct", "som"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setDiscountMode(m);
                      setDiscountInput(0);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                      discountMode === m
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    {m === "pct" ? "%" : "so'm"}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {[0, 5, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setDiscountMode("pct");
                      setDiscountInput(pct);
                    }}
                    className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-muted/60 hover:bg-primary/15 hover:text-primary transition"
                  >
                    {pct === 0 ? "0" : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>
            <Input
              type="number"
              min={0}
              max={discountMode === "pct" ? 100 : subtotal}
              value={discountInput || ""}
              onChange={(e) => setDiscountInput(Math.max(0, Number(e.target.value) || 0))}
              placeholder={
                discountMode === "pct" ? "Chegirma foizi (masalan: 5)" : "Chegirma summasi (so'm)"
              }
              className="h-8 text-xs tabular-nums"
            />
          </div>
        )}

        {/* Payment Method Selector */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">
            {lang === "ru" ? "Способ оплаты" : "To'lov usuli"}
          </Label>
          <div className="grid grid-cols-4 gap-1.5">
            {(["Naqd", "Karta", "O'tkazma", "Aralash"] as const).map((type) => {
              const isActive = paymentType === type;
              const label =
                lang === "ru"
                  ? type === "Naqd"
                    ? "Наличные"
                    : type === "Karta"
                      ? "Карта"
                      : type === "Aralash"
                        ? "Смешанная"
                        : "Перевод"
                  : type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPaymentType(type)}
                  className={`h-9 rounded-xl text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1 border px-1 ${
                    isActive
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-background border-border/70 text-foreground hover:bg-muted/50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mixed Cash + Card Inputs */}
        {paymentType === "Aralash" && cart.length > 0 && (
          <div className="p-2.5 rounded-xl border border-primary/30 bg-primary/5 space-y-2">
            <div className="text-[11px] font-semibold text-primary flex items-center justify-between">
              <span>{lang === "ru" ? "Наличные + Карта" : "Aralash to'lov (Naqd + Karta)"}</span>
              <span className="tabular-nums text-muted-foreground font-normal">
                Jami: {formatSom(finalTotal)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px] text-muted-foreground">
                  {lang === "ru" ? "Наличные (сум)" : "Naqd (so'm)"}
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={finalTotal}
                  value={mixedCash || ""}
                  onChange={(e) => {
                    const val = Math.min(
                      finalTotal,
                      Math.max(0, Math.round(Number(e.target.value) || 0)),
                    );
                    setMixedCash(val);
                  }}
                  placeholder="0"
                  className="mt-0.5 h-8 text-xs tabular-nums bg-background"
                />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">
                  {lang === "ru" ? "Карта (сум)" : "Karta (so'm)"}
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={finalTotal}
                  value={Math.max(0, finalTotal - Math.min(finalTotal, mixedCash)) || ""}
                  onChange={(e) => {
                    const cardVal = Math.min(
                      finalTotal,
                      Math.max(0, Math.round(Number(e.target.value) || 0)),
                    );
                    setMixedCash(Math.max(0, finalTotal - cardVal));
                  }}
                  placeholder="0"
                  className="mt-0.5 h-8 text-xs tabular-nums bg-background"
                />
              </div>
            </div>
          </div>
        )}

        {/* Cash Tendered & Change Calculator */}
        {paymentType === "Naqd" && cart.length > 0 && (
          <div className="p-2.5 rounded-xl border border-border/70 bg-background/80 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground font-medium">
                {lang === "ru" ? "Получено наличными:" : "Mijoz bergan naqd:"}
              </span>
              {receivedCash > 0 && (
                <span
                  className={`font-bold tabular-nums ${
                    changeAmount >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"
                  }`}
                >
                  {changeAmount >= 0
                    ? `${lang === "ru" ? "Сдача" : "Qaytim"}: ${formatSom(changeAmount)}`
                    : `${lang === "ru" ? "Не хватает" : "Yetmayapti"}: ${formatSom(Math.abs(changeAmount))}`}
                </span>
              )}
            </div>
            <Input
              type="number"
              min={0}
              value={receivedCash || ""}
              onChange={(e) => setReceivedCash(Math.max(0, Number(e.target.value) || 0))}
              placeholder={`${formatSom(finalTotal)} (ixtiyoriy)`}
              className="h-8 text-xs tabular-nums"
            />
            {quickCashOptions.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {quickCashOptions.map((amt, i) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setReceivedCash(amt)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition tabular-nums ${
                      receivedCash === amt
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/50 border-border/60 hover:bg-muted text-foreground"
                    }`}
                  >
                    {i === 0 ? (lang === "ru" ? "Точно" : "Aniq") : formatSom(amt)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Totals Summary */}
        <div className="space-y-1 pt-2 border-t border-border/60">
          {discountAmount > 0 && (
            <>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{lang === "ru" ? "Сумма:" : "Oraliq summa:"}</span>
                <span className="tabular-nums">{formatSom(subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <span>{lang === "ru" ? "Скидка:" : "Chegirma:"}</span>
                <span className="tabular-nums">-{formatSom(discountAmount)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between items-baseline pt-0.5">
            <span className="text-sm font-bold text-foreground">
              {lang === "ru" ? "ИТОГО К ОПЛАТЕ:" : "JAMI TO'LOV:"}
            </span>
            <span className="text-xl font-black text-primary tabular-nums tracking-tight">
              {formatSom(finalTotal)}
            </span>
          </div>
        </div>

        {/* Checkout CTA */}
        <Button
          size="lg"
          onClick={onCheckout}
          disabled={cart.length === 0}
          className="w-full h-12 rounded-xl text-sm font-bold shadow-md bg-emerald-600 hover:bg-emerald-700 text-white transition-all duration-200"
        >
          <Banknote className="h-5 w-5 mr-2" />
          {lang === "ru" ? "Завершить продажу (F9)" : "Savdoni yakunlash (F9)"}
        </Button>
      </div>
    </Card>
  );
}
