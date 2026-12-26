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
import { useLocale } from "@/lib/i18n";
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
  const { isRu, tr } = useLocale();
  const {
    products,
    categories,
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
  const { confirm, confirmWithReason, confirmNode } = useConfirm();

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

  const handleCreateSubmit = async () => {
    if (branches.length < 2) {
      toast.error(
        tr(
          "Ko'chirish uchun kamida 2 ta filial bo'lishi kerak",
          "Для перемещения нужно минимум 2 филиала",
        ),
      );
      return;
    }
    if (!fromBranch || !toBranch || fromBranch === toBranch) {
      toast.error(
        tr(
          "Chiqish va qabul qiluvchi omborlar har xil bo'lishi kerak",
          "Склад отправления и склад получения должны отличаться",
        ),
      );
      return;
    }
    if (draftItems.length === 0) {
      toast.error(tr("Kamida bitta tovar qo'shing", "Добавьте хотя бы один товар"));
      return;
    }
    for (const item of draftItems) {
      if ((Number(item.qty) || 0) <= 0) {
        toast.error(
          tr(
            `"${item.productName}" miqdori 0 dan katta bo'lishi kerak`,
            `Количество «${item.productName}» должно быть больше 0`,
          ),
        );
        return;
      }
      if (docStatus === "Tasdiqlangan") {
        const available = productStockById.get(item.productId)?.[fromBranch] || 0;
        if (item.qty > available) {
          toast.error(
            tr(
              `"${item.productName}" uchun "${fromBranch}" da yetarli qoldiq yo'q (mavjud: ${available})`,
              `Для «${item.productName}» недостаточно остатка на складе «${fromBranch}» (доступно: ${available})`,
            ),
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
          ? tr("Tovarlar muvaffaqiyatli ko'chirildi", "Товары успешно перемещены")
          : tr(
              "Ko'chirish hujjati kutilmoqda holatida saqlandi",
              "Документ перемещения сохранён в ожидании",
            ),
      );
      setCreateOpen(false);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async (tRow: StockTransfer) => {
    setBusyId(tRow.id);
    try {
      await confirmTransfer(tRow.id);
      toast.success(
        `${tr("Ko'chirish tasdiqlandi:", "Перемещение подтверждено:")} ${tRow.fromBranch} → ${tRow.toBranch}`,
      );
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (tRow: StockTransfer) => {
    const ok = await confirm({
      title: tr("Ko'chirishni bekor qilish", "Отменить перемещение"),
      description:
        tRow.status === "Tasdiqlangan"
          ? tr(
              `${tRow.fromBranch} → ${tRow.toBranch} hujjati bekor qilinadi va tovar qoldiqlari "${tRow.fromBranch}" omboriga qaytariladi. Davom etasizmi?`,
              `Документ ${tRow.fromBranch} → ${tRow.toBranch} будет отменён, а остатки вернутся на склад «${tRow.fromBranch}». Продолжить?`,
            )
          : tr(
              `Kutilayotgan ko'chirish hujjati bekor qilinadi. Davom etasizmi?`,
              `Ожидающий документ перемещения будет отменён. Продолжить?`,
            ),
      destructive: true,
      confirmText: tr("Bekor qilish", "Отменить"),
    });
    if (!ok) return;
    setBusyId(tRow.id);
    try {
      await cancelTransfer(tRow.id);
      toast.success(tr("Ko'chirish bekor qilindi", "Перемещение отменено"));
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (tRow: StockTransfer) => {
    const reason = await confirmWithReason({
      title: tr("Hujjatni o'chirish", "Удалить документ"),
      description:
        tRow.status === "Tasdiqlangan"
          ? tr(
              `"${tRow.id}" hujjati o'chiriladi va ko'chirilgan tovarlar "${tRow.fromBranch}" omboriga qaytariladi. Sababini kiriting:`,
              `Документ «${tRow.id}» будет удалён, товары вернутся на склад «${tRow.fromBranch}». Укажите причину:`,
            )
          : tr(
              `"${tRow.id}" hujjatini o'chirish sababini kiriting:`,
              `Укажите причину удаления документа «${tRow.id}»:`,
            ),
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!reason) return;
    setBusyId(tRow.id);
    try {
      await deleteTransfer(tRow.id, reason);
      toast.success(tr("Ko'chirish hujjati o'chirildi", "Документ перемещения удалён"));
      if (viewingTransfer?.id === tRow.id) setViewingTransfer(null);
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
        title={tr("Filiallar o'rtasida ko'chirish", "Перемещение между филиалами")}
        subtitle={tr(
          "Asosiy ombor va filiallar o'rtasida tovar o'tkazish hujjatlari hamda filial kesimidagi qoldiq",
          "Документы перемещения между основным складом и филиалами, а также остатки по филиалам",
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setBranchesModalOpen(true)}
            >
              <Building2 className="h-4 w-4" />
              {tr("Filiallar", "Филиалы")} ({branches.length})
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => openNewTransfer()}>
              <Plus className="h-4 w-4" />
              {tr("Yangi ko'chirish", "Новое перемещение")}
            </Button>
          </div>
        }
      />

      {transfersTableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              {isRu ? (
                <>
                  В базе Supabase не найдена таблица{" "}
                  <code className="font-mono">stock_transfers</code>. Выполните{" "}
                  <code className="font-mono">
                    backend/migrations/09_transfers_and_branch_stock.sql
                  </code>{" "}
                  в Supabase SQL Editor.
                </>
              ) : (
                <>
                  Supabase bazasida <code className="font-mono">stock_transfers</code> jadvali
                  topilmadi.{" "}
                  <code className="font-mono">
                    backend/migrations/09_transfers_and_branch_stock.sql
                  </code>{" "}
                  skriptini Supabase SQL Editor&apos;da ishga tushiring.
                </>
              )}
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          label={tr("Jami ko'chirish hujjatlari", "Всего документов перемещения")}
          value={String(stats.total)}
          icon={ArrowLeftRight}
          hint={`${branches.length} ${tr("ta ombor/filial", "складов/филиалов")}`}
        />
        <StatCard
          label={tr("Tasdiqlangan o'tkazmalar", "Подтверждённые перемещения")}
          value={String(stats.confirmedCount)}
          icon={CheckCircle2}
          accent="success"
          hint={tr(
            `Jami ${formatNumber(stats.totalMovedUnits)} dona ko'chirilgan`,
            `Всего перемещено ${formatNumber(stats.totalMovedUnits)} шт.`,
          )}
        />
        <StatCard
          label={tr("Yo'lda / Kutilmoqda", "В пути / В ожидании")}
          value={String(stats.pendingCount)}
          icon={Clock}
          accent={stats.pendingCount > 0 ? "warning" : "primary"}
          hint={tr("Tasdiqlashni kutayotgan hujjatlar", "Документы, ожидающие подтверждения")}
        />
      </div>

      <Tabs defaultValue="history" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="history" className="gap-1.5">
            <ArrowLeftRight className="h-4 w-4 text-primary" />
            {tr("Ko'chirish hujjatlari", "Документы перемещения")} ({transfers.length})
          </TabsTrigger>
          <TabsTrigger value="balances" className="gap-1.5">
            <Package className="h-4 w-4 text-emerald-500" />
            {tr("Filiallar kesimidagi qoldiq", "Остатки по филиалам")} ({products.length})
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
        products={products}
        categories={categories}
        date={date}
        onDateChange={setDate}
        docStatus={docStatus}
        onDocStatusChange={setDocStatus}
        fromBranch={fromBranch}
        onFromBranchChange={setFromBranch}
        toBranch={toBranch}
        onToBranchChange={setToBranch}
        onSwapBranches={handleSwapBranches}
        productStockById={productStockById}
        draftItems={draftItems}
        onSetDraftItems={setDraftItems}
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
