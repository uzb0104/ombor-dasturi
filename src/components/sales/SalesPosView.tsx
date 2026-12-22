import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Maximize2,
  Minimize2,
  Package,
  PauseCircle,
  Receipt,
  ShoppingCart,
  Volume2,
  VolumeX,
  X,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  formatSom,
  canAccessCostAndExport,
  getEffectiveSellPrice,
  getEffectiveBuyPrice,
} from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import type { Product, Sale, Customer } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";
import { SalesPosDebtDialog } from "./SalesPosDebtDialog";
import { SalesPosProductCatalog } from "./SalesPosProductCatalog";
import { SalesPosCart } from "./SalesPosCart";
import { playPosBeep } from "./pos-audio";
import { toast } from "sonner";

export interface CartItem {
  productId: string;
  productName: string;
  vehicle: string;
  category: string;
  availableStock: number;
  qty: number;
  price: number;
  buyPrice: number;
}

interface HeldCart {
  id: string;
  createdAt: string;
  items: CartItem[];
  customerId: string;
  discountMode: "som" | "pct";
  discountInput: number;
  paymentType: "Naqd" | "Karta" | "O'tkazma";
}

export function SalesPosView() {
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
  const [paymentType, setPaymentType] = useState<"Naqd" | "Karta" | "O'tkazma">("Naqd");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("none");
  const [discountMode, setDiscountMode] = useState<"som" | "pct">("pct");
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [receivedCash, setReceivedCash] = useState<number>(0);

  // Debt Sale Dialog State
  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedDebtCustId, setSelectedDebtCustId] = useState<string>("");
  const [newDebtCustName, setNewDebtCustName] = useState("");
  const [newDebtCustPhone, setNewDebtCustPhone] = useState("");
  const [debtInitialPaid, setDebtInitialPaid] = useState<number>(0);

  // Receipt Modal State
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [lastSaleReceivedCash, setLastSaleReceivedCash] = useState<number>(0);

  useEffect(() => {
    searchInputRef.current?.focus();
  }, [isFullscreen]);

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
            item.productId === product.id ? { ...item, qty: item.qty + 1 } : item,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            productName: product.name,
            vehicle: String(product.vehicle || "Universal"),
            category: String(product.category || ""),
            availableStock: product.quantity,
            qty: 1,
            price: getEffectiveSellPrice(product, usdRate),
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
    [cart, lang, soundEnabled, usdRate],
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

  // Global hardware barcode scanner listener (works even when search input isn't focused)
  useEffect(() => {
    let buffer = "";
    let lastKeyTime = 0;

    const onScannerKey = (e: KeyboardEvent) => {
      if (debtDialogOpen || receiptOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      const now = Date.now();
      if (now - lastKeyTime > 80) buffer = "";
      lastKeyTime = now;

      if (e.key === "Enter") {
        const code = buffer.trim().toLowerCase();
        buffer = "";
        if (code.length >= 4) {
          const match = products.find(
            (p) =>
              (p.barcode && p.barcode.toLowerCase() === code) ||
              (p.sku && p.sku.toLowerCase() === code),
          );
          if (match) {
            e.preventDefault();
            addToCart(match);
          }
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onScannerKey);
    return () => window.removeEventListener("keydown", onScannerKey);
  }, [products, addToCart, debtDialogOpen, receiptOpen]);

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
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          if (nextQty > item.availableStock) {
            toast.warning(
              lang === "ru"
                ? `На складе только ${item.availableStock} шт.!`
                : `Omborda faqat ${item.availableStock} ta mavjud!`,
            );
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter((x): x is CartItem => x !== null),
    );
  };

  const setItemExactQty = (productId: string, rawVal: number) => {
    const qty = Math.max(1, Number(rawVal) || 1);
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        if (qty > item.availableStock) {
          toast.warning(
            lang === "ru"
              ? `На складе только ${item.availableStock} шт.!`
              : `Omborda faqat ${item.availableStock} ta mavjud!`,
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
    setSelectedCustomerId("none");
    setMobilePane("catalog");
    searchInputRef.current?.focus();
  }, []);

  // Held Carts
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
        });
      }
      return remaining;
    });
    setCart(hold.items);
    setSelectedCustomerId(hold.customerId || "none");
    setDiscountMode(hold.discountMode);
    setDiscountInput(hold.discountInput);
    setPaymentType(hold.paymentType);
    setReceivedCash(0);
    searchInputRef.current?.focus();
  };

  // Calculations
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

  const totalProfit = useMemo(() => {
    const grossProfit = cart.reduce(
      (sum, item) => sum + (item.price - item.buyPrice) * item.qty,
      0,
    );
    return grossProfit - discountAmount;
  }, [cart, discountAmount]);

  const resolveSellerId = useCallback(() => {
    const seller =
      employees.find((e) => e.id === user?.id) ||
      employees.find((e) => e.role === "Sotuvchi") ||
      employees[0];
    return seller?.id || "";
  }, [employees, user?.id]);

  // Submit Sale
  const handleCheckout = useCallback(() => {
    if (cart.length === 0) {
      toast.error(
        lang === "ru"
          ? "Корзина пуста! Добавьте хотя бы один товар."
          : "Savat bo'sh! Kamida bitta mahsulot qo'shing.",
      );
      return;
    }
    const canBypassCost = canAccessCostAndExport(user);
    const totalCartCost = cart.reduce((s, it) => s + (it.buyPrice || 0) * it.qty, 0);
    if (
      !canBypassCost &&
      (cart.some((it) => it.buyPrice > 0 && it.price < it.buyPrice) ||
        (totalCartCost > 0 && finalTotal < totalCartCost))
    ) {
      toast.error("Tan narxidan past narxda yoki zararga sotish taqiqlangan!");
      return;
    }

    const salePayload: Sale = {
      id: `sale_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: new Date().toISOString(),
      customerId: selectedCustomerId !== "none" ? selectedCustomerId : null,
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
      paymentType,
      total: finalTotal,
      profit: totalProfit,
      paid: finalTotal,
      branch: activeBranch !== "all" ? activeBranch : branches[0] || "Asosiy ombor",
    };

    const cashForReceipt = paymentType === "Naqd" ? receivedCash : 0;
    addSale(salePayload);
    setLastSale(salePayload);
    setLastSaleReceivedCash(cashForReceipt);
    setReceiptOpen(true);
    resetCartState();
    toast.success(
      lang === "ru" ? "Продажа успешно завершена!" : "Savdo muvaffaqiyatli yakunlandi!",
    );
  }, [
    cart,
    lang,
    selectedCustomerId,
    resolveSellerId,
    selectedVehicle,
    discountAmount,
    paymentType,
    finalTotal,
    totalProfit,
    activeBranch,
    branches,
    receivedCash,
    addSale,
    resetCartState,
    user,
  ]);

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
    const canBypassCost = canAccessCostAndExport(user);
    const totalCartCost = cart.reduce((s, it) => s + (it.buyPrice || 0) * it.qty, 0);
    if (
      !canBypassCost &&
      (cart.some((it) => it.buyPrice > 0 && it.price < it.buyPrice) ||
        (totalCartCost > 0 && finalTotal < totalCartCost))
    ) {
      toast.error("Tan narxidan past narxda yoki zararga sotish taqiqlangan!");
      return;
    }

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

    const salePayload: Sale = {
      id: `sale_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: new Date().toISOString(),
      customerId: targetCustId,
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
      paymentType: "Qarz",
      total: finalTotal,
      profit: totalProfit,
      paid: paidVal,
      branch: activeBranch !== "all" ? activeBranch : branches[0] || "Asosiy ombor",
    };

    addSale(salePayload);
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

  // Global keyboard shortcuts for POS speed
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (debtDialogOpen || receiptOpen) return;
      if (e.key === "F4" && cart.length > 0) {
        e.preventDefault();
        handleOpenDebtDialog();
      } else if (e.key === "F9" && cart.length > 0) {
        e.preventDefault();
        handleCheckout();
      } else if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cart.length,
    debtDialogOpen,
    receiptOpen,
    isFullscreen,
    handleCheckout,
    handleOpenDebtDialog,
  ]);

  const posContent = (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-40 bg-background p-4 sm:p-6 overflow-y-auto space-y-4"
          : "space-y-4"
      }
    >
      {/* POS Top Control Bar (Held Carts + Sound + Shortcuts + Fullscreen) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-card/70 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {heldCarts.length === 0 ? (
            <span className="text-xs text-muted-foreground">
              <span className="hidden sm:inline">
                <strong className="text-foreground">Tez tugmalar:</strong>{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F2</kbd>{" "}
                Qidiruv
                {" · "}
                <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F4</kbd> Qarz
                {" · "}
                <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F9</kbd>{" "}
                Sotish
              </span>
              <span className="sm:hidden font-medium text-foreground">Tezkor kassa</span>
            </span>
          ) : (
            heldCarts.map((hold, idx) => {
              const holdTotal = hold.items.reduce((s, it) => s + it.qty * it.price, 0);
              return (
                <div
                  key={hold.id}
                  className="inline-flex items-center gap-1 rounded-xl border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => handleRestoreHeldCart(hold)}
                    className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span>
                      #{idx + 1} ({hold.items.length} ta · {formatSom(holdTotal)})
                    </span>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 border-primary/30">
                      {hold.createdAt}
                    </Badge>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeldCarts((prev) => prev.filter((h) => h.id !== hold.id))}
                    className="ml-0.5 text-muted-foreground hover:text-destructive"
                    title="O'chirish"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <div className="hidden md:flex items-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-xs">
            <span className="text-muted-foreground">Bugun:</span>
            <strong className="text-emerald-700 dark:text-emerald-300 tabular-nums">
              {todayStats.count} ta · {formatSom(todayStats.total)}
            </strong>
          </div>
          {(lastSale || todayStats.latest) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const targetSale = lastSale || todayStats.latest;
                if (targetSale) {
                  setLastSale(targetSale);
                  setReceiptOpen(true);
                }
              }}
              className="h-8 px-2.5 text-xs gap-1.5"
              title="Oxirgi chekni ko'rish / chop etish"
            >
              <Receipt className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Oxirgi chek</span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleSound}
            className="h-8 px-2.5 text-xs gap-1.5"
            title="Shtrix-kod skaner ovozi"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? "Ovoz yoniq" : "Ovoz o'chiq"}</span>
          </Button>
          <Button
            type="button"
            variant={isFullscreen ? "default" : "outline"}
            size="sm"
            onClick={() => setIsFullscreen((v) => !v)}
            className="h-8 px-2.5 text-xs gap-1.5"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Chiqish</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>To&apos;liq ekran</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Mobile POS View Switcher (Catalog vs Cart) */}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`lg:col-span-7 ${mobilePane === "catalog" ? "block" : "hidden lg:block"}`}>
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
            cart={cart}
            addToCart={addToCart}
          />
        </div>

        <div className={`lg:col-span-5 ${mobilePane === "cart" ? "block" : "hidden lg:block"}`}>
          <SalesPosCart
            cart={cart}
            subtotal={subtotal}
            discountAmount={discountAmount}
            discountMode={discountMode}
            setDiscountMode={setDiscountMode}
            discountInput={discountInput}
            setDiscountInput={setDiscountInput}
            finalTotal={finalTotal}
            paymentType={paymentType}
            setPaymentType={setPaymentType}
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
            onOpenDebtDialog={handleOpenDebtDialog}
            onCheckout={handleCheckout}
          />
        </div>
      </div>

      {mobilePane === "catalog" && cart.length > 0 && (
        <div
          className={`lg:hidden fixed left-3 right-3 z-30 ${
            isFullscreen ? "bottom-3" : "bottom-16"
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
