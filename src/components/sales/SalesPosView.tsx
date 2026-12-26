import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Package, ShoppingCart } from "lucide-react";
import { formatSom, canAccessCostAndExport } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { useStore } from "@/lib/store";
import { useLang, tr } from "@/lib/i18n";
import type { CustomerOrder } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";
import { SalesPosCheckoutConfirmDialog } from "./SalesPosCheckoutConfirmDialog";
import { SalesPosDebtDialog } from "./SalesPosDebtDialog";
import { SalesOrderDialog } from "./SalesOrderDialog";
import { SalesPosProductCatalog } from "./SalesPosProductCatalog";
import { SalesPosCart } from "./SalesPosCart";
import { PosTopControlBar } from "./pos/PosTopControlBar";
import { usePosCartState } from "./pos/usePosCartState";
import { usePosCheckoutHandlers } from "./pos/usePosCheckoutHandlers";
import { usePosScannerAndShortcuts } from "./pos/usePosScannerAndShortcuts";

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

  const checkout = usePosCheckoutHandlers({
    cart,
    customers,
    employees,
    user,
    branches,
    activeBranch,
    selectedVehicle,
    selectedCustomerId,
    paymentType,
    mixedCash,
    receivedCash,
    discountAmount,
    finalTotal,
    totalProfit,
    activeOrderId,
    lang,
    searchInputRef,
    addSale,
    addCustomer,
    createCustomerOrder,
    updateCustomerOrder,
    resetCartState,
    validateCartBelowCost,
  });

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

  usePosScannerAndShortcuts({
    products,
    addToCart,
    disabled:
      checkout.debtDialogOpen ||
      checkout.orderDialogOpen ||
      checkout.receiptOpen ||
      Boolean(checkout.pendingCheckout),
    cartCount: cart.length,
    isFullscreen,
    setIsFullscreen,
    searchInputRef,
    onOpenDebtDialog: checkout.handleOpenDebtDialog,
    onCheckout: checkout.handleCheckout,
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
        lastSale={checkout.lastSale}
        onOpenLastReceipt={(sale) => {
          checkout.setLastSale(sale);
          checkout.setReceiptOpen(true);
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
          <span>
            {tr("Tovarlar", "Товары")} ({filteredProducts.length})
          </span>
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
          <span>
            {tr("Savat", "Корзина")} ({cart.reduce((s, it) => s + it.qty, 0)} {tr("ta", "шт")})
          </span>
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
              if (cart.length > 0) checkout.setOrderDialogOpen(true);
            }}
            onOpenDebtDialog={checkout.handleOpenDebtDialog}
            onCheckout={checkout.handleCheckout}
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
              <span>
                {tr("Savatda", "В корзине")} {cart.reduce((s, it) => s + it.qty, 0)}{" "}
                {tr("ta tovar", "шт")}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-sm font-black tabular-nums">
              <span>{formatSom(finalTotal)}</span>
              <ArrowRight className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      <SalesPosDebtDialog
        open={checkout.debtDialogOpen}
        onOpenChange={checkout.setDebtDialogOpen}
        subtotal={finalTotal}
        cartCount={cart.length}
        customers={customers}
        customerMode={checkout.customerMode}
        setCustomerMode={checkout.setCustomerMode}
        selectedDebtCustId={checkout.selectedDebtCustId}
        setSelectedDebtCustId={checkout.setSelectedDebtCustId}
        selectedDebtCust={checkout.selectedDebtCust}
        newDebtCustName={checkout.newDebtCustName}
        setNewDebtCustName={checkout.setNewDebtCustName}
        newDebtCustPhone={checkout.newDebtCustPhone}
        setNewDebtCustPhone={checkout.setNewDebtCustPhone}
        debtInitialPaid={checkout.debtInitialPaid}
        setDebtInitialPaid={checkout.setDebtInitialPaid}
        onConfirm={checkout.handleConfirmDebtSale}
      />

      <SalesOrderDialog
        open={checkout.orderDialogOpen}
        onOpenChange={checkout.setOrderDialogOpen}
        total={finalTotal}
        itemsCount={cart.length}
        customers={customers}
        initialCustomerId={selectedCustomerId}
        onConfirm={checkout.handleConfirmOrder}
      />

      <SalesPosCheckoutConfirmDialog
        open={Boolean(checkout.pendingCheckout)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) checkout.setPendingCheckout(null);
        }}
        pending={checkout.pendingCheckout}
        onConfirm={checkout.handleFinalizePendingCheckout}
      />

      <ReceiptModal
        open={checkout.receiptOpen}
        onOpenChange={checkout.setReceiptOpen}
        sale={checkout.lastSale}
        receivedCash={checkout.lastSaleReceivedCash}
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
