import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Clock,
  Package,
  Plus,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { useConfirm } from "@/lib/ui-hooks";
import { useStore } from "@/lib/store";
import { normalizeBranchStock } from "@/lib/branch-stock";
import { formatNumber } from "@/lib/constants";
import { formatApiError } from "@/lib/api-sync";
import type { Product, StockTransfer, StockTransferStatus } from "@/lib/types";
import { printTransferDocument } from "./transfer-print";
import { TransferHistoryTab, BranchBalancesTab } from "./TransferTabs";
import {
  BranchesManagementDialog,
  CreateTransferDialog,
  TransferDetailsDialog,
  type DraftItem,
} from "./TransferDialogs";

export function TransfersPage() {
  const {
    products,
    branches,
    addBranch,
    updateBranch,
    deleteBranch,
    transfers,
    transfersTableMissing,
    createTransfer,
    confirmTransfer,
    cancelTransfer,
    deleteTransfer,
    user,
  } = useStore();
  const { confirm, confirmNode } = useConfirm();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StockTransferStatus>("all");
  const [branchFilter, setBranchFilter] = useState("all");

  const [balanceSearch, setBalanceSearch] = useState("");
  const [balanceBranchFilter, setBalanceBranchFilter] = useState("all");

  const [branchesModalOpen, setBranchesModalOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewingTransfer, setViewingTransfer] = useState<StockTransfer | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [fromBranch, setFromBranch] = useState(() => branches[0] || "Asosiy ombor");
  const [toBranch, setToBranch] = useState(() => branches[1] || branches[0] || "Filial 1");
  const [docStatus, setDocStatus] = useState<"Tasdiqlangan" | "Kutilmoqda">("Tasdiqlangan");
  const [note, setNote] = useState("");
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [productQuery, setProductQuery] = useState("");
  const [selectedProdId, setSelectedProdId] = useState("");
  const [selectedQty, setSelectedQty] = useState<number>(1);

  const productStockById = useMemo(() => {
    const map = new Map<string, Record<string, number>>();
    for (const p of products) {
      map.set(p.id, normalizeBranchStock(p, branches));
    }
    return map;
  }, [products, branches]);

  const stats = useMemo(() => {
    const confirmed = transfers.filter((t) => t.status === "Tasdiqlangan");
    const pending = transfers.filter((t) => t.status === "Kutilmoqda");
    const totalMovedUnits = confirmed.reduce(
      (acc, tr) => acc + tr.items.reduce((s, it) => s + (Number(it.qty) || 0), 0),
      0,
    );
    return {
      total: transfers.length,
      confirmedCount: confirmed.length,
      pendingCount: pending.length,
      totalMovedUnits,
    };
  }, [transfers]);

  const filteredTransfers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((tr) => {
      if (statusFilter !== "all" && tr.status !== statusFilter) return false;
      if (
        branchFilter !== "all" &&
        tr.fromBranch !== branchFilter &&
        tr.toBranch !== branchFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        tr.id.toLowerCase().includes(q) ||
        tr.fromBranch.toLowerCase().includes(q) ||
        tr.toBranch.toLowerCase().includes(q) ||
        tr.createdByName.toLowerCase().includes(q) ||
        tr.note.toLowerCase().includes(q) ||
        tr.items.some(
          (it) =>
            it.productName.toLowerCase().includes(q) ||
            (it.sku && it.sku.toLowerCase().includes(q)),
        )
      );
    });
  }, [transfers, statusFilter, branchFilter, search]);

  const filteredBalanceProducts = useMemo(() => {
    const q = balanceSearch.trim().toLowerCase();
    return products.filter((p) => {
      const map = productStockById.get(p.id) || {};
      if (balanceBranchFilter !== "all" && (map[balanceBranchFilter] || 0) <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.vehicle && p.vehicle.toLowerCase().includes(q))
      );
    });
  }, [products, productStockById, balanceBranchFilter, balanceSearch]);

  const pickerProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.sku && p.sku.toLowerCase().includes(q)) ||
          (p.vehicle && p.vehicle.toLowerCase().includes(q))
        );
      })
      .slice(0, 60);
  }, [products, productQuery]);

  const openNewTransfer = (prefillProduct?: Product) => {
    const defaultFrom = branches[0] || "Asosiy ombor";
    const defaultTo = branches.find((b) => b !== defaultFrom) || defaultFrom;

    let chosenFrom = defaultFrom;
    if (prefillProduct) {
      const stockMap = productStockById.get(prefillProduct.id) || {};
      const bestBranch = branches.find((b) => (stockMap[b] || 0) > 0);
      if (bestBranch) chosenFrom = bestBranch;
    }
    const chosenTo = branches.find((b) => b !== chosenFrom) || defaultTo;

    setDate(new Date().toISOString().split("T")[0]);
    setFromBranch(chosenFrom);
    setToBranch(chosenTo);
    setDocStatus("Tasdiqlangan");
    setNote("");
    setProductQuery("");
    setSelectedProdId("");
    setSelectedQty(1);
    setDraftItems(
      prefillProduct
        ? [
            {
              productId: prefillProduct.id,
              productName: prefillProduct.name,
              sku: prefillProduct.sku || null,
              qty: 1,
            },
          ]
        : [],
    );
    setCreateOpen(true);
  };

  const handleSwapBranches = () => {
    setFromBranch(toBranch);
    setToBranch(fromBranch);
  };

  const handleAddDraftItem = () => {
    const p = products.find((x) => x.id === selectedProdId);
    if (!p) {
      toast.error("Tovarni tanlang");
      return;
    }
    const qtyNum = Number(selectedQty) || 0;
    if (qtyNum <= 0) {
      toast.error("Miqdor 0 dan katta bo'lishi kerak");
      return;
    }
    const available = productStockById.get(p.id)?.[fromBranch] || 0;
    const alreadyAdded = draftItems.find((d) => d.productId === p.id)?.qty || 0;
    if (docStatus === "Tasdiqlangan" && alreadyAdded + qtyNum > available) {
      toast.error(`"${fromBranch}" omborida faqat ${available} dona mavjud`);
      return;
    }

    setDraftItems((prev) => {
      const existing = prev.find((it) => it.productId === p.id);
      if (existing) {
        return prev.map((it) => (it.productId === p.id ? { ...it, qty: it.qty + qtyNum } : it));
      }
      return [...prev, { productId: p.id, productName: p.name, sku: p.sku || null, qty: qtyNum }];
    });
    setSelectedProdId("");
    setSelectedQty(1);
  };

  const handleCreateSubmit = async () => {
    if (branches.length < 2) {
      toast.error("Ko'chirish uchun kamida 2 ta filial bo'lishi kerak");
      return;
    }
    if (!fromBranch || !toBranch || fromBranch === toBranch) {
      toast.error("Chiqish va qabul qiluvchi omborlar har xil bo'lishi kerak");
      return;
    }
    if (draftItems.length === 0) {
      toast.error("Kamida bitta tovar qo'shing");
      return;
    }
    for (const item of draftItems) {
      if ((Number(item.qty) || 0) <= 0) {
        toast.error(`"${item.productName}" miqdori 0 dan katta bo'lishi kerak`);
        return;
      }
      if (docStatus === "Tasdiqlangan") {
        const available = productStockById.get(item.productId)?.[fromBranch] || 0;
        if (item.qty > available) {
          toast.error(
            `"${item.productName}" uchun "${fromBranch}" da yetarli qoldiq yo'q (mavjud: ${available})`,
          );
          return;
        }
      }
    }

    setSaving(true);
    try {
      await createTransfer({
        date,
        fromBranch,
        toBranch,
        status: docStatus,
        note: note.trim(),
        items: draftItems,
      });
      toast.success(
        docStatus === "Tasdiqlangan"
          ? "Tovarlar muvaffaqiyatli ko'chirildi"
          : "Ko'chirish hujjati kutilmoqda holatida saqlandi",
      );
      setCreateOpen(false);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async (tr: StockTransfer) => {
    setBusyId(tr.id);
    try {
      await confirmTransfer(tr.id);
      toast.success(`Ko'chirish tasdiqlandi: ${tr.fromBranch} → ${tr.toBranch}`);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (tr: StockTransfer) => {
    const ok = await confirm({
      title: "Ko'chirishni bekor qilish",
      description:
        tr.status === "Tasdiqlangan"
          ? `${tr.fromBranch} → ${tr.toBranch} hujjati bekor qilinadi va tovar qoldiqlari "${tr.fromBranch}" omboriga qaytariladi. Davom etasizmi?`
          : `Kutilayotgan ko'chirish hujjati bekor qilinadi. Davom etasizmi?`,
      destructive: true,
      confirmText: "Bekor qilish",
    });
    if (!ok) return;
    setBusyId(tr.id);
    try {
      await cancelTransfer(tr.id);
      toast.success("Ko'chirish bekor qilindi");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (tr: StockTransfer) => {
    const ok = await confirm({
      title: "Hujjatni o'chirish",
      description:
        tr.status === "Tasdiqlangan"
          ? `"${tr.id}" hujjati o'chiriladi va ko'chirilgan tovarlar "${tr.fromBranch}" omboriga qaytariladi. Davom etasizmi?`
          : `"${tr.id}" hujjatini o'chirasizmi?`,
      destructive: true,
      confirmText: "O'chirish",
    });
    if (!ok) return;
    setBusyId(tr.id);
    try {
      await deleteTransfer(tr.id);
      toast.success("Ko'chirish hujjati o'chirildi");
      if (viewingTransfer?.id === tr.id) setViewingTransfer(null);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {confirmNode}

      <PageHeader
        title="Filiallar o'rtasida ko'chirish"
        subtitle="Asosiy ombor va filiallar o'rtasida tovar o'tkazish hujjatlari hamda filial kesimidagi qoldiq"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setBranchesModalOpen(true)}
            >
              <Building2 className="h-4 w-4" />
              Filiallar ({branches.length})
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => openNewTransfer()}>
              <Plus className="h-4 w-4" />
              Yangi ko&apos;chirish
            </Button>
          </div>
        }
      />

      {transfersTableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              Supabase bazasida <code className="font-mono">stock_transfers</code> jadvali
              topilmadi.{" "}
              <code className="font-mono">
                backend/migrations/09_transfers_and_branch_stock.sql
              </code>{" "}
              skriptini Supabase SQL Editor&apos;da ishga tushiring.
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          label="Jami ko'chirish hujjatlari"
          value={String(stats.total)}
          icon={ArrowLeftRight}
          hint={`${branches.length} ta ombor/filial`}
        />
        <StatCard
          label="Tasdiqlangan o'tkazmalar"
          value={String(stats.confirmedCount)}
          icon={CheckCircle2}
          accent="success"
          hint={`Jami ${formatNumber(stats.totalMovedUnits)} dona ko'chirilgan`}
        />
        <StatCard
          label="Yo'lda / Kutilmoqda"
          value={String(stats.pendingCount)}
          icon={Clock}
          accent={stats.pendingCount > 0 ? "warning" : "primary"}
          hint="Tasdiqlashni kutayotgan hujjatlar"
        />
      </div>

      <Tabs defaultValue="history" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="history" className="gap-1.5">
            <ArrowLeftRight className="h-4 w-4 text-primary" />
            Ko&apos;chirish hujjatlari ({transfers.length})
          </TabsTrigger>
          <TabsTrigger value="balances" className="gap-1.5">
            <Package className="h-4 w-4 text-emerald-500" />
            Filiallar kesimidagi qoldiq ({products.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="space-y-4">
          <TransferHistoryTab
            transfers={filteredTransfers}
            branches={branches}
            search={search}
            onSearchChange={setSearch}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            branchFilter={branchFilter}
            onBranchFilterChange={setBranchFilter}
            busyId={busyId}
            onView={setViewingTransfer}
            onConfirm={(tr) => void handleConfirm(tr)}
            onCancel={(tr) => void handleCancel(tr)}
            onDelete={(tr) => void handleDelete(tr)}
          />
        </TabsContent>

        <TabsContent value="balances" className="space-y-4">
          <BranchBalancesTab
            products={filteredBalanceProducts}
            branches={branches}
            productStockById={productStockById}
            search={balanceSearch}
            onSearchChange={setBalanceSearch}
            branchFilter={balanceBranchFilter}
            onBranchFilterChange={setBalanceBranchFilter}
            onTransferProduct={openNewTransfer}
          />
        </TabsContent>
      </Tabs>

      <BranchesManagementDialog
        open={branchesModalOpen}
        onOpenChange={setBranchesModalOpen}
        branches={branches}
        addBranch={addBranch}
        updateBranch={updateBranch}
        deleteBranch={deleteBranch}
      />

      <CreateTransferDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        branches={branches}
        date={date}
        onDateChange={setDate}
        docStatus={docStatus}
        onDocStatusChange={setDocStatus}
        fromBranch={fromBranch}
        onFromBranchChange={setFromBranch}
        toBranch={toBranch}
        onToBranchChange={setToBranch}
        onSwapBranches={handleSwapBranches}
        productQuery={productQuery}
        onProductQueryChange={setProductQuery}
        pickerProducts={pickerProducts}
        productStockById={productStockById}
        selectedProdId={selectedProdId}
        onSelectedProdIdChange={setSelectedProdId}
        selectedQty={selectedQty}
        onSelectedQtyChange={setSelectedQty}
        onAddDraftItem={handleAddDraftItem}
        draftItems={draftItems}
        onUpdateDraftItemQty={(productId, qty) =>
          setDraftItems((prev) =>
            prev.map((row) => (row.productId === productId ? { ...row, qty } : row)),
          )
        }
        onRemoveDraftItem={(productId) =>
          setDraftItems((prev) => prev.filter((row) => row.productId !== productId))
        }
        note={note}
        onNoteChange={setNote}
        saving={saving}
        onSubmit={() => void handleCreateSubmit()}
      />

      <TransferDetailsDialog
        transfer={viewingTransfer}
        onClose={() => setViewingTransfer(null)}
        onPrint={(tr) => printTransferDocument(tr, user?.storeName)}
      />
    </div>
  );
}
