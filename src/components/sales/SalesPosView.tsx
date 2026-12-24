import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Package, ShoppingCart } from "lucide-react";
import { formatSom, canAccessCostAndExport } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import type { Sale, Customer, CustomerOrder } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";
import {
  SalesPosCheckoutConfirmDialog,
  type PendingCheckoutData,
} from "./SalesPosCheckoutConfirmDialog";
import { SalesPosDebtDialog } from "./SalesPosDebtDialog";
import { SalesOrderDialog } from "./SalesOrderDialog";
import { SalesPosProductCatalog } from "./SalesPosProductCatalog";
import { SalesPosCart } from "./SalesPosCart";
import { PosTopControlBar } from "./pos/PosTopControlBar";
import { usePosCartState } from "./pos/usePosCartState";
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

  // Cart & Checkout State Hook
  const handleSwitchToCart = useCallback(() => setMobilePane("cart"), []);
  const handleSwitchToCatalog = useCallback(() => setMobilePane("catalog"), []);
  const {
    cart,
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
  } = usePosCartState({
    products,
    usdRate,
    lang,
    user,
    soundEnabled,
    loadedOrder,
    onClearLoadedOrder,
    onMobileSwitchToCart: handleSwitchToCart,
    onMobileSwitchToCatalog: handleSwitchToCatalog,
    searchInputRef,
  });

  // Debt Sale & Order Reservation Dialog State
  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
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

  const resolveSellerId = useCallback(() => {
    const seller =
      employees.find((e) => e.id === user?.id) ||
      employees.find((e) => e.role === "Sotuvchi") ||
      employees[0];
    return seller?.id || "";
  }, [employees, user?.id]);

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
