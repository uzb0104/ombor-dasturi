import { useState, useMemo, useCallback, type RefObject } from "react";
import { toast } from "sonner";
import { formatSom } from "@/lib/constants";
import type { Customer, CustomerOrder, Employee, Sale, SessionUser } from "@/lib/types";
import type { CartItem } from "../SalesPosView";
import type { PendingCheckoutData } from "../SalesPosCheckoutConfirmDialog";

interface UsePosCheckoutHandlersProps {
  cart: CartItem[];
  customers: Customer[];
  employees: Employee[];
  user: SessionUser | null;
  branches: string[];
  activeBranch: string;
  selectedVehicle: string;
  selectedCustomerId: string;
  paymentType: "Naqd" | "Karta" | "O'tkazma" | "Aralash";
  mixedCash: number;
  receivedCash: number;
  discountAmount: number;
  finalTotal: number;
  totalProfit: number;
  activeOrderId: string | null;
  lang: "uz" | "ru" | "uz_cyr";
  searchInputRef: RefObject<HTMLInputElement | null>;
  addSale: (sale: Sale) => void;
  addCustomer: (customer: Customer) => void;
  createCustomerOrder: (order: CustomerOrder) => void | Promise<unknown>;
  updateCustomerOrder: (id: string, patch: Partial<CustomerOrder>) => void | Promise<unknown>;
  resetCartState: () => void;
  validateCartBelowCost: () => boolean;
}

/** Manages POS cash/card/mixed checkout confirmation, debt sales, order reservations, and receipt state. */
export function usePosCheckoutHandlers({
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
}: UsePosCheckoutHandlersProps) {
  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedDebtCustId, setSelectedDebtCustId] = useState<string>("");
  const [newDebtCustName, setNewDebtCustName] = useState("");
  const [newDebtCustPhone, setNewDebtCustPhone] = useState("");
  const [debtInitialPaid, setDebtInitialPaid] = useState<number>(0);

  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckoutData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [lastSaleReceivedCash, setLastSaleReceivedCash] = useState<number>(0);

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
    [
      activeOrderId,
      addSale,
      lang,
      pendingCheckout,
      resetCartState,
      searchInputRef,
      updateCustomerOrder,
    ],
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
    toast.success(
      lang === "ru"
        ? "Заказ сохранён, товары забронированы!"
        : "Buyurtma (Zakaz) saqlandi va tovarlar band qilindi!",
    );
  };

  return {
    debtDialogOpen,
    setDebtDialogOpen,
    orderDialogOpen,
    setOrderDialogOpen,
    customerMode,
    setCustomerMode,
    selectedDebtCustId,
    setSelectedDebtCustId,
    selectedDebtCust,
    newDebtCustName,
    setNewDebtCustName,
    newDebtCustPhone,
    setNewDebtCustPhone,
    debtInitialPaid,
    setDebtInitialPaid,
    pendingCheckout,
    setPendingCheckout,
    receiptOpen,
    setReceiptOpen,
    lastSale,
    setLastSale,
    lastSaleReceivedCash,
    handleCheckout,
    handleFinalizePendingCheckout,
    handleOpenDebtDialog,
    handleConfirmDebtSale,
    handleConfirmOrder,
  };
}
