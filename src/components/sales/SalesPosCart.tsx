import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart,
  Trash2,
  HandCoins,
  Minus,
  Plus,
  BookmarkPlus,
  PauseCircle,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatSom, formatUnit } from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Customer } from "@/lib/types";
import type { CartItem } from "./SalesPosView";
import { PosCartCheckoutFooter } from "./pos/PosCartCheckoutFooter";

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
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen?: boolean;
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
  soundEnabled,
  onToggleSound,
  isFullscreen = false,
}: SalesPosCartProps) {
  const { lang } = useLang();
  const isAutoStore = useStore((s) => s.businessType) === "auto";

  const paneHeightClass = isFullscreen ? "lg:h-[calc(100dvh-3rem)]" : "lg:h-full lg:min-h-0";

  return (
    <Card
      className={`rounded-2xl border-border/80 shadow-lg bg-card overflow-hidden flex flex-col ${paneHeightClass}`}
    >
      {/* Cart Header */}
      <div className="px-3.5 py-2.5 border-b border-border/60 bg-muted/20 flex items-center justify-between gap-2 flex-wrap shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ShoppingCart className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-xs sm:text-sm text-foreground truncate leading-tight">
              {lang === "ru" ? "Корзина кассы" : "Kassa Savati"}
            </h3>
            <p className="text-[10px] text-muted-foreground leading-tight">
              {cart.length === 0
                ? lang === "ru"
                  ? "Корзина пуста"
                  : "Savat bo'sh"
                : `${cart.length} ${lang === "ru" ? "поз." : "xil mahsulot"}`}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onToggleSound}
          className="h-7 px-2 text-[11px] font-medium gap-1.5 rounded-lg border border-border/60 bg-background/60 hover:bg-muted/60 cursor-pointer shrink-0"
          title={lang === "ru" ? "Звук сканера штрих-кода" : "Shtrix-kod skaner ovozi"}
        >
          {soundEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
          )}
          <span>
            {soundEnabled
              ? lang === "ru"
                ? "Звук вкл."
                : "Ovoz yoniq"
              : lang === "ru"
                ? "Звук выкл."
                : "Ovoz o'chiq"}
          </span>
        </Button>

        <div className="flex items-center gap-1 shrink-0 flex-wrap">
          {cart.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onHoldCart}
              className="h-7 px-2 text-[11px] font-semibold border-border/80"
              title={
                lang === "ru"
                  ? "Отложить текущий чек"
                  : "Chekni kutishga olib turish (keyingi mijoz uchun)"
              }
            >
              <PauseCircle className="h-3.5 w-3.5 mr-1 text-primary" />
              <span className="hidden xl:inline">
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
              className="h-7 px-2 text-[11px] font-semibold border-sky-500/40 text-sky-600 hover:bg-sky-500/10 dark:text-sky-400"
              title={
                lang === "ru"
                  ? "Забронировать товары для клиента (Заказ)"
                  : "Mijoz uchun tovarlarni band qilish (Zakaz)"
              }
            >
              <BookmarkPlus className="h-3.5 w-3.5 mr-1" />
              <span>{lang === "ru" ? "Заказ" : "Zakaz"}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenDebtDialog}
            disabled={cart.length === 0}
            className="h-7 px-2 text-[11px] font-bold border-amber-500/50 text-amber-600 hover:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/40 shadow-xs transition-colors cursor-pointer"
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
              className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              title={lang === "ru" ? "Очистить корзину" : "Savatni tozalash"}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Cart Items List */}
      <div className="flex-1 min-h-[120px] px-3 py-2 divide-y divide-border/50 overflow-y-auto overflow-x-hidden scrollbar-thin">
        {cart.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground space-y-2">
            <ShoppingCart className="h-9 w-9 mx-auto opacity-30 stroke-1" />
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
            <div key={item.productId} className="py-2 first:pt-0 last:pb-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {isAutoStore && (
                    <Badge
                      variant="outline"
                      className="text-[9px] px-1 py-0 font-normal bg-muted/60 shrink-0 max-w-[110px] truncate"
                    >
                      {item.vehicle}
                    </Badge>
                  )}
                  <h5 className="font-semibold text-xs text-foreground truncate">
                    {item.productName}
                  </h5>
                  <span className="text-[10px] text-muted-foreground shrink-0 hidden sm:inline">
                    ({item.availableStock} {formatUnit(item.unit, lang === "ru")})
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

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center border border-border/80 rounded-lg bg-background shadow-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => updateItemQty(item.productId, -1)}
                    className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-l-lg transition-colors"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    max={item.availableStock}
                    value={item.qty}
                    onChange={(e) => setItemExactQty(item.productId, Number(e.target.value))}
                    className="w-10 h-7 text-center text-xs font-bold bg-transparent border-0 focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => updateItemQty(item.productId, 1)}
                    disabled={item.qty >= item.availableStock}
                    className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-r-lg disabled:opacity-30 transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground">
                      {lang === "ru" ? "Цена:" : "Narx:"}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={item.price}
                      onChange={(e) => setItemPrice(item.productId, Number(e.target.value))}
                      className={`w-20 h-6 px-1.5 text-right text-[11px] font-semibold rounded-md border bg-background tabular-nums ${
                        !canSellBelowCost && item.buyPrice > 0 && item.price < item.buyPrice
                          ? "border-destructive text-destructive"
                          : "border-border/70 text-foreground"
                      }`}
                    />
                  </div>
                  <span className="font-bold text-xs sm:text-sm text-foreground tabular-nums min-w-[76px] text-right">
                    {formatSom(item.qty * item.price)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <PosCartCheckoutFooter
        hasItems={cart.length > 0}
        subtotal={subtotal}
        discountAmount={discountAmount}
        discountMode={discountMode}
        setDiscountMode={setDiscountMode}
        discountInput={discountInput}
        setDiscountInput={setDiscountInput}
        finalTotal={finalTotal}
        priceTier={priceTier}
        onPriceTierChange={onPriceTierChange}
        paymentType={paymentType}
        setPaymentType={setPaymentType}
        mixedCash={mixedCash}
        setMixedCash={setMixedCash}
        receivedCash={receivedCash}
        setReceivedCash={setReceivedCash}
        customers={customers}
        selectedCustomerId={selectedCustomerId}
        setSelectedCustomerId={setSelectedCustomerId}
        onCheckout={onCheckout}
      />
    </Card>
  );
}
