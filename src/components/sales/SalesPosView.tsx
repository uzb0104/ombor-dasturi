import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Package, ShoppingCart } from "lucide-react";
import {
  formatSom,
  canAccessCostAndExport,
  getEffectiveSellPrice,
  getEffectiveWholesalePrice,
  getEffectiveBuyPrice,
  getProductUnit,
} from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import type { Product, Sale, Customer, CustomerOrder } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";
import {
  SalesPosCheckoutConfirmDialog,
  type PendingCheckoutData,
} from "./SalesPosCheckoutConfirmDialog";
import { SalesPosDebtDialog } from "./SalesPosDebtDialog";
import { SalesOrderDialog } from "./SalesOrderDialog";
import { SalesPosProductCatalog } from "./SalesPosProductCatalog";
import { SalesPosCart } from "./SalesPosCart";
import { playPosBeep } from "./pos-audio";
import { PosTopControlBar, type HeldCart } from "./pos/PosTopControlBar";
import { usePosScannerAndShortcuts } from "./pos/usePosScannerAndShortcuts";
import { toast } from "sonner";

export interface CartItem {
  productId: string;
  productName: string;
  vehicle: string;
  category: string;
  unit: string;
  availableStock: number;
  qty: number;
  price: number;
  buyPrice: number;
}

export function SalesPosView({
  loadedOrder = null,
  onClearLoadedOrder,
}: {
  loadedOrder?: CustomerOrder | null;
  onClearLoadedOrder?: () => void;
} = {}) {
  const { lang } = useLang();
  const {
    products: rawProducts,
    branches,
    activeBranch,
    customers,
    addCustomer,
    employees,
    user,
    vehicleBrands,
    categories,
    sales,
    usdRate,
    addSale,
    customerOrders,
    createCustomerOrder,
    updateCustomerOrder,
  } = useStore();

  const products = useMemo(
    () =>
      activeBranch === "all"
        ? rawProducts
        : rawProducts.map((p) => ({
            ...p,
            quantity: getProductBranchQty(p, activeBranch, branches),
          })),
    [rawProducts, activeBranch, branches],
  );

  // Search, Filters & View Mode
  const [search, setSearch] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"catalog" | "cart">("catalog");
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.localStorage.getItem("zapzap-pos-sound") !== "off";
  });
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Active Cart & Checkout State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [priceTier, setPriceTier] = useState<"retail" | "wholesale">("retail");
  const [paymentType, setPaymentType] = useState<"Naqd" | "Karta" | "O'tkazma" | "Aralash">("Naqd");
  const [mixedCash, setMixedCash] = useState<number>(0);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("none");
  const [discountMode, setDiscountMode] = useState<"som" | "pct">("pct");
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [receivedCash, setReceivedCash] = useState<number>(0);

  // Debt Sale & Order Reservation Dialog State
  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedDebtCustId, setSelectedDebtCustId] = useState<string>("");
  const [newDebtCustName, setNewDebtCustName] = useState("");
  const [newDebtCustPhone, setNewDebtCustPhone] = useState("");
  const [debtInitialPaid, setDebtInitialPaid] = useState<number>(0);

  // Receipt Modal & Checkout Confirm State
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckoutData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [lastSaleReceivedCash, setLastSaleReceivedCash] = useState<number>(0);

  useEffect(() => {
    searchInputRef.current?.focus();
  }, [isFullscreen]);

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
    setMobilePane("cart");
    toast.info(`"${loadedOrder.customerName}" buyurtmasi kassaga yuklandi`);
    onClearLoadedOrder?.();
  }, [loadedOrder, products, onClearLoadedOrder]);

  const reservedByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const ord of customerOrders) {
      if (ord.status !== "Band qilingan" || ord.id === activeOrderId) continue;
      for (const it of ord.items || []) {
        map.set(it.productId, (map.get(it.productId) || 0) + (Number(it.qty) || 0));
      }
    }
    return map;
  }, [customerOrders, activeOrderId]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("zapzap-pos-sound", next ? "on" : "off");
    }
  };

  // Filtered Products
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (inStockOnly && p.quantity <= 0) return false;
      const matchVeh =
        selectedVehicle === "all" ||
        p.vehicle === selectedVehicle ||
        (p.vehicles && p.vehicles.includes(selectedVehicle)) ||
        (p.vehicle && p.vehicle.includes(selectedVehicle)) ||
        p.vehicle === "Barchasi" ||
        p.vehicle === "Universal";
      const matchCat = selectedCategory === "all" || p.category === selectedCategory;
      if (!matchVeh || !matchCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        Boolean(p.barcode && p.barcode.toLowerCase().includes(q)) ||
        Boolean(p.sku && p.sku.toLowerCase().includes(q)) ||
        Boolean(p.vehicle && p.vehicle.toLowerCase().includes(q))
      );
    });
  }, [products, search, selectedVehicle, selectedCategory, inStockOnly]);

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

  // Cart operations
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

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && search.trim()) {
      const q = search.trim().toLowerCase();
      const exactBarcode = products.find(
        (p) => (p.barcode && p.barcode.toLowerCase() === q) || (p.sku && p.sku.toLowerCase() === q),
      );
      if (exactBarcode) {
        addToCart(exactBarcode);
        setSearch("");
        return;
      }
      if (filteredProducts.length === 1) {
        addToCart(filteredProducts[0]);
        setSearch("");
      }
    }
  };

  const setItemPrice = (productId: string, nextPrice: number) => {
    const clean = Math.max(0, Math.round(Number(nextPrice) || 0));
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, price: clean } : item)),
    );
  };

  const topProducts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sales) {
      for (const it of s.items || []) {
        counts.set(it.productId, (counts.get(it.productId) || 0) + (Number(it.qty) || 0));
      }
    }
    return products
      .filter((p) => p.quantity > 0)
      .slice()
      .sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0))
      .slice(0, 6);
  }, [products, sales]);

  const todayStats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const primaryBr = branches[0] || "Asosiy ombor";
    const list = sales.filter((s) => {
      const sameDay = new Date(s.date).toISOString().slice(0, 10) === todayStr;
      const sameBr = activeBranch === "all" || (s.branch || primaryBr) === activeBranch;
      return sameDay && sameBr;
    });
    return {
      count: list.length,
      total: list.reduce((acc, s) => acc + (Number(s.total) || 0), 0),
      latest: list[0] || null,
    };
  }, [sales, branches, activeBranch]);

  const updateItemQty = (productId: string, delta: number) => {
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
  };

  const setItemExactQty = (productId: string, rawVal: number) => {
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
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const resetCartState = useCallback(() => {
    setCart([]);
    setDiscountInput(0);
    setReceivedCash(0);
    setMixedCash(0);
    setSelectedCustomerId("none");
    setPriceTier("retail");
    setActiveOrderId(null);
    setMobilePane("catalog");
    searchInputRef.current?.focus();
  }, []);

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
      toast.info(nextTier === "wholesale" ? "Optom (ulgurji) narx rejimi" : "Chakana narx rejimi", {
        duration: 1300,
      });
    },
    [products, resolveTierPrice],
  );

  const handleHoldCart = () => {
    if (cart.length === 0) return;
    if (heldCarts.length >= 4) {
      toast.warning("Ko'pi bilan 4 ta savatni kutishga olib turish mumkin");
      return;
    }
    const nextHold: HeldCart = {
      id: `hold_${Date.now()}`,
      createdAt: new Date().toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }),
      items: cart,
      customerId: selectedCustomerId,
      discountMode,
      discountInput,
      paymentType,
      cashPaid: paymentType === "Aralash" ? mixedCash : undefined,
      priceTier,
    };
    setHeldCarts((prev) => [...prev, nextHold]);
    resetCartState();
    toast.info("Chek kutishga olib qo'yildi");
  };

  const handleRestoreHeldCart = (hold: HeldCart) => {
    setHeldCarts((prev) => {
      const remaining = prev.filter((h) => h.id !== hold.id);
      if (cart.length > 0 && remaining.length < 4) {
        remaining.push({
          id: `hold_${Date.now()}`,
          createdAt: new Date().toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }),
          items: cart,
          customerId: selectedCustomerId,
          discountMode,
          discountInput,
          paymentType,
          cashPaid: paymentType === "Aralash" ? mixedCash : undefined,
          priceTier,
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
    setReceivedCash(0);
    searchInputRef.current?.focus();
  };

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

  const resolveSellerId = useCallback(() => {
    const seller =
      employees.find((e) => e.id === user?.id) ||
      employees.find((e) => e.role === "Sotuvchi") ||
      employees[0];
    return seller?.id || "";
  }, [employees, user?.id]);

  const validateCartBelowCost = useCallback(() => {
    if (canAccessCostAndExport(user)) return true;
    const totalCartCost = cart.reduce((s, it) => s + (it.buyPrice || 0) * it.qty, 0);
    if (
      cart.some((it) => it.buyPrice > 0 && it.price < it.buyPrice) ||
      (totalCartCost > 0 && finalTotal < totalCartCost)
    ) {
      toast.error("Tan narxidan past narxda yoki zararga sotish taqiqlangan!");
      return false;
    }
    return true;
  }, [cart, finalTotal, user]);

  const buildSalePayload = useCallback(
    (
      overrides: Pick<Sale, "customerId" | "paymentType" | "paid" | "cashPaid" | "cardPaid">,
    ): Sale => {
      const isMixed = overrides.paymentType === "Aralash";
      return {
        id: `${isMixed ? "sale_mix" : "sale"}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        date: new Date().toISOString(),
        customerId: overrides.customerId,
        sellerId: resolveSellerId(),
        vehicle: selectedVehicle !== "all" ? selectedVehicle : "",
        items: cart.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          qty: item.qty,
          price: item.price,
          buyPrice: item.buyPrice,
        })),
        discount: discountAmount,
        paymentType: overrides.paymentType,
        total: finalTotal,
        profit: totalProfit,
        paid: overrides.paid,
        ...(isMixed
          ? { cashPaid: overrides.cashPaid ?? 0, cardPaid: overrides.cardPaid ?? 0 }
          : {}),
        branch: activeBranch !== "all" ? activeBranch : branches[0] || "Asosiy ombor",
      };
    },
    [
      activeBranch,
      branches,
      cart,
      discountAmount,
      finalTotal,
      resolveSellerId,
      selectedVehicle,
      totalProfit,
    ],
  );

  const handleCheckout = useCallback(() => {
    if (cart.length === 0) {
      toast.error(
        lang === "ru"
          ? "Корзина пуста! Добавьте хотя бы один товар."
          : "Savat bo'sh! Kamida bitta mahsulot qo'shing.",
      );
      return;
    }
    if (!validateCartBelowCost()) return;

    let cashPart = 0;
    let cardPart = 0;
    if (paymentType === "Aralash") {
      cashPart = Math.min(finalTotal, Math.max(0, Math.round(Number(mixedCash) || 0)));
      cardPart = Math.max(0, finalTotal - cashPart);
      if (cashPart <= 0 || cardPart <= 0) {
        toast.error(
          lang === "ru"
            ? "Для смешанной оплаты укажите суммы наличными и картой (> 0)"
            : "Aralash to'lov uchun ham Naqd, ham Karta summasini kiriting",
        );
        return;
      }
    }

    const salePayload = buildSalePayload({
      customerId: selectedCustomerId !== "none" ? selectedCustomerId : null,
      paymentType,
      paid: finalTotal,
      ...(paymentType === "Aralash" ? { cashPaid: cashPart, cardPaid: cardPart } : {}),
    });
    const cashForReceipt = paymentType === "Naqd" ? receivedCash : 0;
    const customerName =
      selectedCustomerId !== "none"
        ? customers.find((c) => c.id === selectedCustomerId)?.name || null
        : null;
    const changeAmount =
      paymentType === "Naqd" && receivedCash > finalTotal ? receivedCash - finalTotal : 0;

    setPendingCheckout({
      salePayload,
      cashForReceipt,
      customerName,
      itemsCount: cart.length,
      changeAmount,
    });
  }, [
    buildSalePayload,
    cart.length,
    customers,
    finalTotal,
    lang,
    mixedCash,
    paymentType,
    receivedCash,
    selectedCustomerId,
    validateCartBelowCost,
  ]);

  const handleFinalizePendingCheckout = useCallback(
    (withReceipt: boolean) => {
      if (!pendingCheckout) return;
      const { salePayload, cashForReceipt } = pendingCheckout;
      const finishedOrderId = activeOrderId;
      addSale(salePayload);
      if (finishedOrderId) {
        void updateCustomerOrder(finishedOrderId, { status: "Yakunlangan" });
      }
      setLastSale(salePayload);
      setLastSaleReceivedCash(cashForReceipt);
      setPendingCheckout(null);
      resetCartState();
      if (withReceipt) {
        setReceiptOpen(true);
        toast.success(
          lang === "ru" ? "Продажа успешно завершена!" : "Savdo muvaffaqiyatli yakunlandi!",
        );
      } else {
        toast.success(lang === "ru" ? "Продажа сохранена без чека!" : "Savdo cheksiz saqlandi!");
        setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    },
    [activeOrderId, addSale, lang, pendingCheckout, resetCartState, updateCustomerOrder],
  );

  const selectedDebtCust = useMemo(
    () => customers.find((c) => c.id === selectedDebtCustId) || null,
    [customers, selectedDebtCustId],
  );

  const handleOpenDebtDialog = useCallback(() => {
    if (cart.length === 0) {
      toast.error(lang === "ru" ? "Корзина пуста!" : "Savat bo'sh!");
      return;
    }
    setDebtInitialPaid(0);
    const hasCustomers = customers.length > 0;
    setCustomerMode(hasCustomers ? "existing" : "new");
    if (selectedCustomerId !== "none" && customers.some((c) => c.id === selectedCustomerId)) {
      setSelectedDebtCustId(selectedCustomerId);
    } else if (hasCustomers) {
      setSelectedDebtCustId(customers[0].id);
    } else {
      setSelectedDebtCustId("");
    }
    setNewDebtCustName("");
    setNewDebtCustPhone("");
    setDebtDialogOpen(true);
  }, [cart.length, customers, lang, selectedCustomerId]);

  const handleConfirmDebtSale = () => {
    if (cart.length === 0) {
      toast.error(lang === "ru" ? "Корзина пуста!" : "Savat bo'sh!");
      return;
    }
    if (!validateCartBelowCost()) return;

    let targetCustId = "";
    if (customerMode === "existing") {
      const found = customers.find((c) => c.id === selectedDebtCustId);
      if (!found) {
        toast.error(
          lang === "ru"
            ? "Пожалуйста, выберите клиента из списка!"
            : "Iltimos, ro'yxatdan mijozni tanlang!",
        );
        return;
      }
      targetCustId = found.id;
    } else {
      if (!newDebtCustName.trim()) {
        toast.error(
          lang === "ru"
            ? "Пожалуйста, введите имя нового клиента!"
            : "Iltimos, yangi mijoz ismini kiriting!",
        );
        return;
      }
      targetCustId = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newCust: Customer = {
        id: targetCustId,
        name: newDebtCustName.trim(),
        phone: newDebtCustPhone.trim(),
        address: "",
        vehicle: selectedVehicle !== "all" ? selectedVehicle : "",
        totalPurchases: 0,
        debt: 0,
      };
      addCustomer(newCust);
    }

    const paidVal = Math.min(finalTotal, Math.max(0, Number(debtInitialPaid) || 0));
    const remainingDebt = Math.max(0, finalTotal - paidVal);
    const salePayload = buildSalePayload({
      customerId: targetCustId,
      paymentType: "Qarz",
      paid: paidVal,
    });

    const finishedOrderId = activeOrderId;
    addSale(salePayload);
    if (finishedOrderId) {
      void updateCustomerOrder(finishedOrderId, { status: "Yakunlangan" });
    }
    setLastSale(salePayload);
    setLastSaleReceivedCash(0);
    setReceiptOpen(true);
    resetCartState();
    setDebtDialogOpen(false);
    toast.success(
      lang === "ru"
        ? `Продажа в долг оформлена! ${formatSom(remainingDebt)} добавлено в раздел Задолженность.`
        : `Qarzga sotuv rasmiylashtirildi! ${formatSom(remainingDebt)} Qarzlar bo'limiga qo'shildi.`,
      { duration: 4000 },
    );
  };

  const handleConfirmOrder = (payload: {
    customerId: string | null;
    customerName: string;
    customerPhone: string;
    dueDate: string;
    prepaid: number;
    note: string;
  }) => {
    if (cart.length === 0) return;
    const newOrder: CustomerOrder = {
      id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      dueDate: payload.dueDate,
      customerId: payload.customerId,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      sellerId: resolveSellerId(),
      branch: activeBranch !== "all" ? activeBranch : branches[0] || "Asosiy ombor",
      items: cart.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        unit: it.unit,
        qty: it.qty,
        price: it.price,
        buyPrice: it.buyPrice,
      })),
      discount: discountAmount,
      total: finalTotal,
      prepaid: payload.prepaid,
      note: payload.note,
      status: "Band qilingan",
    };
    void createCustomerOrder(newOrder);
    setOrderDialogOpen(false);
    resetCartState();
    toast.success("Buyurtma (Zakaz) saqlandi va tovarlar band qilindi!");
  };

  usePosScannerAndShortcuts({
    products,
    addToCart,
    disabled: debtDialogOpen || orderDialogOpen || receiptOpen || Boolean(pendingCheckout),
    cartCount: cart.length,
    isFullscreen,
    setIsFullscreen,
    searchInputRef,
    onOpenDebtDialog: handleOpenDebtDialog,
    onCheckout: handleCheckout,
  });

  const posContent = (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-40 bg-background p-3 sm:p-6 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-6 overflow-y-auto space-y-4"
          : "space-y-4"
      }
    >
      <PosTopControlBar
        heldCarts={heldCarts}
        onRestoreHeldCart={handleRestoreHeldCart}
        onRemoveHeldCart={(id) => setHeldCarts((prev) => prev.filter((h) => h.id !== id))}
        todayStats={todayStats}
        lastSale={lastSale}
        onOpenLastReceipt={(sale) => {
          setLastSale(sale);
          setReceiptOpen(true);
        }}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((v) => !v)}
      />

      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("catalog")}
          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
            mobilePane === "catalog"
              ? "bg-primary text-primary-foreground border-primary shadow-xs"
              : "bg-card text-muted-foreground border-border/70"
          }`}
        >
          <Package className="h-4 w-4" />
          <span>Tovarlar ({filteredProducts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("cart")}
          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
            mobilePane === "cart"
              ? "bg-primary text-primary-foreground border-primary shadow-xs"
              : "bg-card text-muted-foreground border-border/70"
          }`}
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Savat ({cart.reduce((s, it) => s + it.qty, 0)} ta)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className={`lg:col-span-7 min-w-0 lg:sticky lg:top-0 ${mobilePane === "catalog" ? "block" : "hidden lg:block"} ${
            mobilePane === "catalog" && cart.length > 0 ? "pb-16 lg:pb-0" : ""
          }`}
        >
          <SalesPosProductCatalog
            search={search}
            setSearch={setSearch}
            searchInputRef={searchInputRef}
            onSearchKeyDown={handleSearchKeyDown}
            selectedVehicle={selectedVehicle}
            setSelectedVehicle={setSelectedVehicle}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            inStockOnly={inStockOnly}
            setInStockOnly={setInStockOnly}
            viewMode={viewMode}
            setViewMode={setViewMode}
            vehicleBrands={vehicleBrands}
            categories={categories}
            filteredProducts={filteredProducts}
            topProducts={topProducts}
            usdRate={usdRate}
            priceTier={priceTier}
            reservedByProduct={reservedByProduct}
            isFullscreen={isFullscreen}
            cart={cart}
            addToCart={addToCart}
          />
        </div>

        <div
          className={`lg:col-span-5 min-w-0 lg:sticky lg:top-0 ${mobilePane === "cart" ? "block" : "hidden lg:block"}`}
        >
          <SalesPosCart
            cart={cart}
            subtotal={subtotal}
            discountAmount={discountAmount}
            discountMode={discountMode}
            setDiscountMode={setDiscountMode}
            discountInput={discountInput}
            setDiscountInput={setDiscountInput}
            finalTotal={finalTotal}
            priceTier={priceTier}
            onPriceTierChange={handlePriceTierChange}
            paymentType={paymentType}
            setPaymentType={(nextType) => {
              setPaymentType(nextType);
              if (nextType === "Aralash" && finalTotal > 0 && mixedCash <= 0) {
                setMixedCash(Math.round(finalTotal / 2));
              }
            }}
            mixedCash={mixedCash}
            setMixedCash={setMixedCash}
            receivedCash={receivedCash}
            setReceivedCash={setReceivedCash}
            customers={customers}
            selectedCustomerId={selectedCustomerId}
            setSelectedCustomerId={setSelectedCustomerId}
            updateItemQty={updateItemQty}
            setItemExactQty={setItemExactQty}
            setItemPrice={setItemPrice}
            canSellBelowCost={canAccessCostAndExport(user)}
            removeFromCart={removeFromCart}
            clearCart={resetCartState}
            onHoldCart={handleHoldCart}
            onOpenOrderDialog={() => {
              if (cart.length === 0) {
                toast.error("Savat bo'sh!");
                return;
              }
              setOrderDialogOpen(true);
            }}
            onOpenDebtDialog={handleOpenDebtDialog}
            onCheckout={handleCheckout}
            isFullscreen={isFullscreen}
          />
        </div>
      </div>

      {mobilePane === "catalog" && cart.length > 0 && (
        <div
          className={`lg:hidden fixed left-3 right-3 z-30 ${
            isFullscreen ? "bottom-3" : "bottom-[calc(3.75rem+env(safe-area-inset-bottom))]"
          }`}
        >
          <button
            type="button"
            onClick={() => setMobilePane("cart")}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-emerald-600 px-4 py-3 text-white shadow-xl active:scale-[0.99] transition cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <ShoppingCart className="h-4 w-4" />
              <span>Savatda {cart.reduce((s, it) => s + it.qty, 0)} ta tovar</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm font-black tabular-nums">
              <span>{formatSom(finalTotal)}</span>
              <ArrowRight className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      <SalesPosDebtDialog
        open={debtDialogOpen}
        onOpenChange={setDebtDialogOpen}
        subtotal={finalTotal}
        cartCount={cart.length}
        customers={customers}
        customerMode={customerMode}
        setCustomerMode={setCustomerMode}
        selectedDebtCustId={selectedDebtCustId}
        setSelectedDebtCustId={setSelectedDebtCustId}
        selectedDebtCust={selectedDebtCust}
        newDebtCustName={newDebtCustName}
        setNewDebtCustName={setNewDebtCustName}
        newDebtCustPhone={newDebtCustPhone}
        setNewDebtCustPhone={setNewDebtCustPhone}
        debtInitialPaid={debtInitialPaid}
        setDebtInitialPaid={setDebtInitialPaid}
        onConfirm={handleConfirmDebtSale}
      />

      <SalesOrderDialog
        open={orderDialogOpen}
        onOpenChange={setOrderDialogOpen}
        total={finalTotal}
        itemsCount={cart.length}
        customers={customers}
        initialCustomerId={selectedCustomerId}
        onConfirm={handleConfirmOrder}
      />

      <SalesPosCheckoutConfirmDialog
        open={Boolean(pendingCheckout)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingCheckout(null);
        }}
        pending={pendingCheckout}
        onConfirm={handleFinalizePendingCheckout}
      />

      <ReceiptModal
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        sale={lastSale}
        receivedCash={lastSaleReceivedCash}
        isNewSaleSuccess={true}
        onNewSale={() => {
          searchInputRef.current?.focus();
        }}
      />
    </div>
  );

  if (isFullscreen && typeof document !== "undefined") {
    return createPortal(posContent, document.body);
  }
  return posContent;
}
