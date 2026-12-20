import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Plus, AlertTriangle, Wallet, Package, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { useConfirm } from "@/lib/ui-hooks";
import { useStore } from "@/lib/store";
import { formatDate, formatNumber, formatSom } from "@/lib/constants";
import { formatApiError } from "@/lib/api-sync";
import type { Sale, SaleReturn } from "@/lib/types";
import { ReturnsTable } from "./ReturnsTable";
import { CreateReturnDialog, ReturnDetailsDialog, type ReturnPaymentMethod } from "./ReturnDialogs";

interface ReturnsPageProps {
  initialSaleId?: string;
}

export function ReturnsPage({ initialSaleId }: ReturnsPageProps) {
  const {
    sales,
    products,
    customers,
    branches,
    returns,
    returnsTableMissing,
    createReturn,
    deleteReturn,
  } = useStore();
  const { confirmWithReason, confirmNode } = useConfirm();

  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [viewingReturn, setViewingReturn] = useState<SaleReturn | null>(null);
  const [saving, setSaving] = useState(false);

  const [saleSearch, setSaleSearch] = useState("");
  const [selectedSaleId, setSelectedSaleId] = useState("");
  const [targetBranch, setTargetBranch] = useState(() => branches[0] || "Asosiy ombor");
  const [returnDate, setReturnDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState<ReturnPaymentMethod>("Naqd");
  const [reason, setReason] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});

  // Returned quantities per sale & product so partial returns cannot exceed sold qty
  const returnedBySaleProd = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of returns) {
      for (const it of r.items || []) {
        const key = `${r.saleId}::${it.productId}`;
        map.set(key, (map.get(key) || 0) + (Number(it.qty) || 0));
      }
    }
    return map;
  }, [returns]);

  const initReturnForSale = (saleId: string) => {
    const sale = sales.find((s) => s.id === saleId);
    setSelectedSaleId(saleId);
    setTargetBranch(branches[0] || "Asosiy ombor");
    setReturnDate(new Date().toISOString().split("T")[0]);
    setPaymentMethod(sale?.paymentType === "Qarz" ? "Qarzdan chegirish" : "Naqd");
    setReason("");
    setQtyMap({});
    setCreateOpen(true);
  };

  useEffect(() => {
    if (initialSaleId && sales.some((s) => s.id === initialSaleId)) {
      initReturnForSale(initialSaleId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSaleId]);

  const selectedSale: Sale | undefined = useMemo(
    () => sales.find((s) => s.id === selectedSaleId),
    [sales, selectedSaleId],
  );

  const saleRows = useMemo(() => {
    if (!selectedSale) return [];
    const gross = selectedSale.items.reduce(
      (sum, it) => sum + (Number(it.qty) || 0) * (Number(it.price) || 0),
      0,
    );
    const discountRatio =
      gross > 0 ? Math.max(0, 1 - (Number(selectedSale.discount) || 0) / gross) : 1;

    return selectedSale.items.map((it) => {
      const prod = products.find((p) => p.id === it.productId);
      const already = returnedBySaleProd.get(`${selectedSale.id}::${it.productId}`) || 0;
      const remaining = Math.max(0, (Number(it.qty) || 0) - already);
      const unitRefund = Math.round((Number(it.price) || 0) * discountRatio);
      return {
        productId: it.productId,
        productName: prod?.name || it.productName || it.productId,
        soldQty: Number(it.qty) || 0,
        alreadyReturned: already,
        remaining,
        unitRefund,
        buyPrice: Number(it.buyPrice) || 0,
      };
    });
  }, [selectedSale, products, returnedBySaleProd]);

  const returnSummary = useMemo(() => {
    if (!selectedSale) {
      return { totalRefund: 0, profitReduction: 0, debtReduction: 0, totalQty: 0 };
    }
    let rawRefund = 0;
    let rawProfit = 0;
    let totalQty = 0;
    for (const row of saleRows) {
      const q = Math.min(row.remaining, Math.max(0, Number(qtyMap[row.productId]) || 0));
      if (q > 0) {
        rawRefund += row.unitRefund * q;
        rawProfit += (row.unitRefund - row.buyPrice) * q;
        totalQty += q;
      }
    }
    const saleTotal = Math.max(0, Number(selectedSale.total) || 0);
    const totalRefund = Math.min(saleTotal, Math.round(rawRefund));
    const profitReduction =
      saleTotal > 0 && totalRefund === saleTotal
        ? Number(selectedSale.profit) || 0
        : Math.round(rawProfit);

    const cust = selectedSale.customerId
      ? customers.find((c) => c.id === selectedSale.customerId)
      : undefined;
    const saleDebt =
      selectedSale.paymentType === "Qarz"
        ? Math.max(0, saleTotal - (Number(selectedSale.paid) || 0))
        : 0;
    const debtReduction =
      cust && selectedSale.paymentType === "Qarz"
        ? Math.min(totalRefund, saleDebt, Math.max(0, Number(cust.debt) || 0))
        : 0;

    return { totalRefund, profitReduction, debtReduction, totalQty };
  }, [selectedSale, saleRows, qtyMap, customers]);

  const formatSaleOption = (s: Sale) => {
    const cName = customers.find((c) => c.id === s.customerId)?.name || "Umumiy mijoz";
    const firstIt = s.items[0];
    const firstProdName = firstIt
      ? products.find((p) => p.id === firstIt.productId)?.name || firstIt.productName || "Tovar"
      : "Tovar";
    const extra = s.items.length > 1 ? ` (+${s.items.length - 1})` : "";
    return `${formatDate(s.date)} · ${firstProdName}${extra} · ${cName} · ${formatSom(s.total)}`;
  };

  const pickerSales = useMemo(() => {
    const q = saleSearch.trim().toLowerCase();
    return sales
      .filter((s) => {
        const hasRemaining = s.items.some((it) => {
          const already = returnedBySaleProd.get(`${s.id}::${it.productId}`) || 0;
          return (Number(it.qty) || 0) - already > 0;
        });
        if (!hasRemaining) return false;
        if (!q) return true;
        const custName = customers.find((c) => c.id === s.customerId)?.name || "";
        return (
          s.id.toLowerCase().includes(q) ||
          formatDate(s.date).toLowerCase().includes(q) ||
          custName.toLowerCase().includes(q) ||
          s.items.some((it) => {
            const pName = products.find((p) => p.id === it.productId)?.name || it.productName || "";
            return pName.toLowerCase().includes(q);
          })
        );
      })
      .slice(0, 60);
  }, [sales, customers, products, returnedBySaleProd, saleSearch]);

  const stats = useMemo(() => {
    const totalRefund = returns.reduce((acc, r) => acc + (Number(r.totalRefund) || 0), 0);
    const totalDebtReduction = returns.reduce((acc, r) => acc + (Number(r.debtReduction) || 0), 0);
    const totalUnits = returns.reduce(
      (acc, r) => acc + (r.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0),
      0,
    );
    return {
      count: returns.length,
      totalRefund,
      totalDebtReduction,
      totalUnits,
    };
  }, [returns]);

  const filteredReturns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return returns.filter((r) => {
      if (branchFilter !== "all" && r.branch !== branchFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.saleId.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.items.some((it) => it.productName.toLowerCase().includes(q))
      );
    });
  }, [returns, branchFilter, search]);

  const handleSubmitReturn = async () => {
    if (!selectedSale) {
      toast.error("Sotuv chekini tanlang");
      return;
    }
    const chosenItems = saleRows
      .map((r) => ({
        productId: r.productId,
        qty: Math.min(r.remaining, Math.max(0, Number(qtyMap[r.productId]) || 0)),
      }))
      .filter((x) => x.qty > 0);

    if (chosenItems.length === 0) {
      toast.error("Kamida bitta tovar miqdorini kiriting");
      return;
    }

    setSaving(true);
    try {
      await createReturn({
        saleId: selectedSale.id,
        branch: targetBranch,
        date: returnDate,
        paymentMethod,
        reason: reason.trim(),
        items: chosenItems,
      });
      toast.success("Vozvrat muvaffaqiyatli rasmiylashtirildi");
      setCreateOpen(false);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReturn = async (ret: SaleReturn) => {
    const reason = await confirmWithReason({
      title: "Vozvratni bekor qilish",
      description: `"${ret.id}" qaytarish hujjati o'chiriladi, ombor qoldig'i va sotuv summasi avvalgi holatiga qaytadi. Sababini kiriting:`,
      confirmText: "O'chirish",
    });
    if (!reason) return;
    try {
      await deleteReturn(ret.id, reason);
      toast.success("Vozvrat hujjati o'chirildi");
      if (viewingReturn?.id === ret.id) setViewingReturn(null);
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      {confirmNode}

      <PageHeader
        title="Qaytarishlar (Vozvrat)"
        subtitle="Mijoz qaytargan tovarlarni filial omboriga qaytarish, foyda va qarzni avtomatik tuzatish"
        actions={
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setSaleSearch("");
              setSelectedSaleId("");
              setTargetBranch(branches[0] || "Asosiy ombor");
              setReturnDate(new Date().toISOString().split("T")[0]);
              setPaymentMethod("Naqd");
              setReason("");
              setQtyMap({});
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Yangi vozvrat
          </Button>
        }
      />

      {returnsTableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              Supabase bazasida <code className="font-mono">sale_returns</code> jadvali topilmadi.{" "}
              <code className="font-mono">backend/migrations/10_returns_and_telegram.sql</code>{" "}
              skriptini Supabase SQL Editor&apos;da ishga tushiring.
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Jami qaytarishlar"
          value={String(stats.count)}
          icon={RotateCcw}
          hint="Rasmiylashtirilgan hujjatlar"
        />
        <StatCard
          label="Qaytarilgan summa"
          value={formatSom(stats.totalRefund)}
          icon={TrendingDown}
          accent="destructive"
          hint="Sotuv tushumidan chegirilgan"
        />
        <StatCard
          label="Qarzdan chegirilgan"
          value={formatSom(stats.totalDebtReduction)}
          icon={Wallet}
          accent="info"
          hint="Mijoz qarzidan kamaytirilgan"
        />
        <StatCard
          label="Omborga qaytgan tovar"
          value={`${formatNumber(stats.totalUnits)} dona`}
          icon={Package}
          accent="success"
          hint="Ombor va filial balansiga qo'shildi"
        />
      </div>

      <ReturnsTable
        returns={filteredReturns}
        branches={branches}
        search={search}
        onSearchChange={setSearch}
        branchFilter={branchFilter}
        onBranchFilterChange={setBranchFilter}
        onViewReturn={setViewingReturn}
        onDeleteReturn={(ret) => void handleDeleteReturn(ret)}
      />

      <CreateReturnDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        saleSearch={saleSearch}
        onSaleSearchChange={setSaleSearch}
        selectedSaleId={selectedSaleId}
        onSelectSale={(v) => {
          const s = sales.find((x) => x.id === v);
          setSelectedSaleId(v);
          setQtyMap({});
          setPaymentMethod(s?.paymentType === "Qarz" ? "Qarzdan chegirish" : "Naqd");
        }}
        selectedSale={selectedSale}
        pickerSales={pickerSales}
        formatSaleOption={formatSaleOption}
        branches={branches}
        targetBranch={targetBranch}
        onTargetBranchChange={setTargetBranch}
        paymentMethod={paymentMethod}
        onPaymentMethodChange={setPaymentMethod}
        returnDate={returnDate}
        onReturnDateChange={setReturnDate}
        saleRows={saleRows}
        qtyMap={qtyMap}
        onQtyChange={(productId, qty) => setQtyMap((prev) => ({ ...prev, [productId]: qty }))}
        reason={reason}
        onReasonChange={setReason}
        returnSummary={returnSummary}
        saving={saving}
        onSubmit={() => void handleSubmitReturn()}
      />

      <ReturnDetailsDialog viewingReturn={viewingReturn} onClose={() => setViewingReturn(null)} />
    </div>
  );
}
