import { useCallback, useEffect, useMemo, useState, type RefObject } from "react";
import { toast } from "sonner";
import {
  canAccessCostAndExport,
  getEffectiveBuyPrice,
  getEffectiveSellPrice,
  getEffectiveWholesalePrice,
  getProductUnit,
} from "@/lib/constants";
import { getDateLocale, type Lang } from "@/lib/i18n";
import type { CustomerOrder, Product, SessionUser } from "@/lib/types";
import type { CartItem } from "../SalesPosView";
import { playPosBeep } from "../pos-audio";
import type { HeldCart } from "./PosTopControlBar";

interface UsePosCartStateOptions {
  products: Product[];
  usdRate: number;
  lang: Lang;
  user: SessionUser | null;
  soundEnabled: boolean;
  loadedOrder?: CustomerOrder | null;
  onClearLoadedOrder?: () => void;
  onMobileSwitchToCart: () => void;
  onMobileSwitchToCatalog: () => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

export function usePosCartState({
  products,
  usdRate,
  lang,
  user,
  soundEnabled,
  loadedOrder,
  onClearLoadedOrder,
  onMobileSwitchToCart,
  onMobileSwitchToCatalog,
  searchInputRef,
}: UsePosCartStateOptions) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [priceTier, setPriceTier] = useState<"retail" | "wholesale">("retail");
  const [paymentType, setPaymentType] = useState<"Naqd" | "Karta" | "O'tkazma" | "Aralash">("Naqd");
  const [mixedCash, setMixedCash] = useState<number>(0);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("none");
  const [discountMode, setDiscountMode] = useState<"som" | "pct">("pct");
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [receivedCash, setReceivedCash] = useState<number>(0);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!loadedOrder) return;
    const loadedCart: CartItem[] = (loadedOrder.items || []).map((it) => {
      const prod = products.find((p) => p.id === it.productId);
      const stock = prod ? prod.quantity : it.qty;
      return {
        productId: it.productId,
        productName: it.productName,
        vehicle: String(prod?.vehicle || "Universal"),
        category: String(prod?.category || ""),
        unit: it.unit || getProductUnit(prod),
        availableStock: stock,
        qty: Math.min(stock, it.qty) || it.qty,
        price: it.price,
        buyPrice: it.buyPrice,
      };
    });
    setCart(loadedCart);
    setSelectedCustomerId(loadedOrder.customerId || "none");
    setDiscountMode("som");
    setDiscountInput(loadedOrder.discount || 0);
    setActiveOrderId(loadedOrder.id);
    onMobileSwitchToCart();
    toast.info(
      lang === "ru"
        ? `Заказ «${loadedOrder.customerName}» загружен в кассу`
        : `"${loadedOrder.customerName}" buyurtmasi kassaga yuklandi`,
    );
    onClearLoadedOrder?.();
  }, [loadedOrder, lang, products, onClearLoadedOrder, onMobileSwitchToCart]);

  const resolveTierPrice = useCallback(
    (product: Product, tier: "retail" | "wholesale"): number => {
      if (tier === "wholesale") {
        const ws = getEffectiveWholesalePrice(product, usdRate);
        if (ws > 0) return ws;
      }
      return getEffectiveSellPrice(product, usdRate);
    },
    [usdRate],
  );

  const addToCart = useCallback(
    (product: Product) => {
      if (product.quantity <= 0) {
        toast.error(
          lang === "ru"
            ? `«${product.name}» нет на складе!`
            : `"${product.name}" omborda qolmagan!`,
        );
        return;
      }
      const existing = cart.find((item) => item.productId === product.id);
      if (existing && existing.qty >= product.quantity) {
        toast.warning(
          lang === "ru"
            ? `На складе только ${product.quantity} шт.!`
            : `Omborda faqat ${product.quantity} ta mavjud!`,
        );
        return;
      }
      setCart((prev) => {
        const cur = prev.find((item) => item.productId === product.id);
        if (cur) {
          if (cur.qty >= product.quantity) return prev;
          return prev.map((item) =>
            item.productId === product.id
              ? { ...item, qty: Math.round((item.qty + 1) * 1000) / 1000 }
              : item,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            productName: product.name,
            vehicle: String(product.vehicle || "Universal"),
            category: String(product.category || ""),
            unit: getProductUnit(product),
            availableStock: product.quantity,
            qty: product.quantity < 1 ? product.quantity : 1,
            price: resolveTierPrice(product, priceTier),
            buyPrice: getEffectiveBuyPrice(product, usdRate),
          },
        ];
      });
      if (soundEnabled) playPosBeep();
      toast.success(
        lang === "ru"
          ? `«${product.name}» добавлено в корзину`
          : `"${product.name}" savatga qo'shildi`,
        { duration: 1300 },
      );
    },
    [cart, lang, priceTier, resolveTierPrice, soundEnabled, usdRate],
  );

  const setItemPrice = useCallback((productId: string, nextPrice: number) => {
    const clean = Math.max(0, Math.round(Number(nextPrice) || 0));
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, price: clean } : item)),
    );
  }, []);

  const updateItemQty = useCallback(
    (productId: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) => {
            if (item.productId !== productId) return item;
            const nextQty = Math.round((item.qty + delta) * 1000) / 1000;
            if (nextQty <= 0) return null;
            if (nextQty > item.availableStock) {
              toast.warning(
                lang === "ru"
                  ? `На складе только ${item.availableStock} ${item.unit}!`
                  : `Omborda faqat ${item.availableStock} ${item.unit} mavjud!`,
              );
              return item;
            }
            return { ...item, qty: nextQty };
          })
          .filter((x): x is CartItem => x !== null),
      );
    },
    [lang],
  );

  const setItemExactQty = useCallback(
    (productId: string, rawVal: number) => {
      const parsed = Number(rawVal);
      const qty = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 1000) / 1000 : 0.1;
      setCart((prev) =>
        prev.map((item) => {
          if (item.productId !== productId) return item;
          if (qty > item.availableStock) {
            toast.warning(
              lang === "ru"
                ? `На складе только ${item.availableStock} ${item.unit}!`
                : `Omborda faqat ${item.availableStock} ${item.unit} mavjud!`,
            );
            return { ...item, qty: item.availableStock };
          }
          return { ...item, qty };
        }),
      );
    },
    [lang],
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const resetCartState = useCallback(() => {
    setCart([]);
    setDiscountInput(0);
    setReceivedCash(0);
    setMixedCash(0);
    setSelectedCustomerId("none");
    setPriceTier("retail");
    setActiveOrderId(null);
    onMobileSwitchToCatalog();
    searchInputRef.current?.focus();
  }, [onMobileSwitchToCatalog, searchInputRef]);

  const handlePriceTierChange = useCallback(
    (nextTier: "retail" | "wholesale") => {
      setPriceTier(nextTier);
      setCart((prev) =>
        prev.map((item) => {
          const prod = products.find((p) => p.id === item.productId);
          if (!prod) return item;
          return { ...item, price: resolveTierPrice(prod, nextTier) };
        }),
      );
      toast.info(
        nextTier === "wholesale"
          ? lang === "ru"
            ? "Оптовый режим цен"
            : "Optom (ulgurji) narx rejimi"
          : lang === "ru"
            ? "Розничный режим цен"
            : "Chakana narx rejimi",
        {
          duration: 1300,
        },
      );
    },
    [lang, products, resolveTierPrice],
  );

  const handleHoldCart = useCallback(() => {
    if (cart.length === 0) return;
    if (heldCarts.length >= 4) {
      toast.warning(
        lang === "ru"
          ? "Можно отложить максимум 4 корзины"
          : "Ko'pi bilan 4 ta savatni kutishga olib turish mumkin",
      );
      return;
    }
    const nextHold: HeldCart = {
      id: `hold_${Date.now()}`,
      createdAt: new Date().toLocaleTimeString(getDateLocale(), {
        hour: "2-digit",
        minute: "2-digit",
      }),
      items: cart,
      customerId: selectedCustomerId,
      discountMode,
      discountInput,
      paymentType,
      cashPaid: paymentType === "Aralash" ? mixedCash : undefined,
      priceTier,
      activeOrderId,
    };
    setHeldCarts((prev) => [...prev, nextHold]);
    resetCartState();
    toast.info(lang === "ru" ? "Чек отложен" : "Chek kutishga olib qo'yildi");
  }, [
    activeOrderId,
    cart,
    discountInput,
    discountMode,
    heldCarts.length,
    lang,
    mixedCash,
    paymentType,
    priceTier,
    resetCartState,
    selectedCustomerId,
  ]);

  const handleRestoreHeldCart = useCallback(
    (hold: HeldCart) => {
      setHeldCarts((prev) => {
        const remaining = prev.filter((h) => h.id !== hold.id);
        if (cart.length > 0 && remaining.length < 4) {
          remaining.push({
            id: `hold_${Date.now()}`,
            createdAt: new Date().toLocaleTimeString(getDateLocale(), {
              hour: "2-digit",
              minute: "2-digit",
            }),
            items: cart,
            customerId: selectedCustomerId,
            discountMode,
            discountInput,
            paymentType,
            cashPaid: paymentType === "Aralash" ? mixedCash : undefined,
            priceTier,
            activeOrderId,
          });
        }
        return remaining;
      });
      setCart(hold.items);
      setSelectedCustomerId(hold.customerId || "none");
      setDiscountMode(hold.discountMode);
      setDiscountInput(hold.discountInput);
      setPaymentType(hold.paymentType);
      setMixedCash(hold.cashPaid ?? 0);
      setPriceTier(hold.priceTier || "retail");
      setActiveOrderId(hold.activeOrderId ?? null);
      setReceivedCash(0);
      searchInputRef.current?.focus();
    },
    [
      activeOrderId,
      cart,
      discountInput,
      discountMode,
      mixedCash,
      paymentType,
      priceTier,
      searchInputRef,
      selectedCustomerId,
    ],
  );

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty * item.price, 0),
    [cart],
  );
  const discountAmount = useMemo(() => {
    if (subtotal <= 0 || discountInput <= 0) return 0;
    const raw =
      discountMode === "pct"
        ? Math.round((subtotal * Math.min(100, discountInput)) / 100)
        : Math.round(discountInput);
    return Math.min(subtotal, Math.max(0, raw));
  }, [subtotal, discountMode, discountInput]);
  const finalTotal = Math.max(0, subtotal - discountAmount);
  const totalProfit = useMemo(
    () =>
      cart.reduce((sum, item) => sum + (item.price - item.buyPrice) * item.qty, 0) - discountAmount,
    [cart, discountAmount],
  );

  const validateCartBelowCost = useCallback(() => {
    if (canAccessCostAndExport(user)) return true;
    const totalCartCost = cart.reduce((s, it) => s + (it.buyPrice || 0) * it.qty, 0);
    if (
      cart.some((it) => it.buyPrice > 0 && it.price < it.buyPrice) ||
      (totalCartCost > 0 && finalTotal < totalCartCost)
    ) {
      toast.error(
        lang === "ru"
          ? "Продажа ниже себестоимости или в убыток запрещена!"
          : "Tan narxidan past narxda yoki zararga sotish taqiqlangan!",
      );
      return false;
    }
    return true;
  }, [cart, finalTotal, lang, user]);

  return {
    cart,
    setCart,
    heldCarts,
    setHeldCarts,
    priceTier,
    paymentType,
    setPaymentType,
    mixedCash,
    setMixedCash,
    selectedCustomerId,
    setSelectedCustomerId,
    discountMode,
    setDiscountMode,
    discountInput,
    setDiscountInput,
    receivedCash,
    setReceivedCash,
    activeOrderId,
    subtotal,
    discountAmount,
    finalTotal,
    totalProfit,
    addToCart,
    setItemPrice,
    updateItemQty,
    setItemExactQty,
    removeFromCart,
    resetCartState,
    handlePriceTierChange,
    handleHoldCart,
    handleRestoreHeldCart,
    validateCartBelowCost,
  };
}
