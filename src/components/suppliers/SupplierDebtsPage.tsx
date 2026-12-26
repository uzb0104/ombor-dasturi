import { useState, useMemo } from "react";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStore } from "@/lib/store";
import { useConfirm } from "@/lib/ui-hooks";
import { formatSom } from "@/lib/constants";
import { useT, useLang } from "@/lib/i18n";
import type { Supplier } from "@/lib/types";
import {
  Plus,
  Search,
  Truck,
  ArrowUpCircle,
  CheckCircle2,
  Phone,
  MapPin,
  Edit,
  Trash2,
  Wallet,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { SupplierCreditDialog } from "./SupplierCreditDialog";
import { SupplierFormDialog, type SupForm } from "@/components/incoming/SupplierFormDialog";
import { SupplierDebtPayDialog } from "@/components/debts/SupplierDebtPayDialog";
import { DebtPaymentHistoryTab } from "@/components/debts/DebtPaymentHistoryTab";
import { AktSverkaDialog } from "@/components/debts/AktSverkaDialog";

export function SupplierDebtsPage() {
  const t = useT();
  const { lang } = useLang();
  const isRu = lang === "ru";

  const {
    suppliers,
    debtPayments,
    addSupplier,
    addSupplierCredit,
    updateSupplier,
    deleteSupplier,
    addDebtPayment,
  } = useStore();
  const { confirmWithReason, confirmNode } = useConfirm();

  const [search, setSearch] = useState("");
  const [onlyDebtors, setOnlyDebtors] = useState(false);

  // Qarzga olish dialogi
  const [creditOpen, setCreditOpen] = useState(false);
  const [creditSupplierId, setCreditSupplierId] = useState<string | null>(null);

  // Ta'minotchini tahrirlash dialogi
  const [editOpen, setEditOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  // Qarzni to'lash dialogi
  const [payOpen, setPayOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<{ id: string; name: string; debt: number } | null>(
    null,
  );
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<"Naqd" | "Karta" | "O'tkazma">("Naqd");
  const [payNote, setPayNote] = useState("");
  const [aktOpen, setAktOpen] = useState(false);
  const [aktSupplierId, setAktSupplierId] = useState<string | null>(null);

  const supplierPayments = useMemo(
    () =>
      [...debtPayments]
        .filter((p) => p.type === "supplier")
        .sort((a, b) => +new Date(b.date) - +new Date(a.date)),
    [debtPayments],
  );

  const summary = useMemo(() => {
    const debtors = suppliers.filter((s) => (Number(s.debt) || 0) > 0);
    const totalDebt = debtors.reduce((sum, s) => sum + (Number(s.debt) || 0), 0);
    const totalPaid = supplierPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    return {
      totalDebt,
      debtorsCount: debtors.length,
      totalPaid,
    };
  }, [suppliers, supplierPayments]);

  const filteredSuppliers = useMemo(() => {
    const q = search.toLowerCase().trim();
    return [...suppliers]
      .filter((s) => {
        if (onlyDebtors && (Number(s.debt) || 0) <= 0) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          (s.phone || "").toLowerCase().includes(q) ||
          (s.address || "").toLowerCase().includes(q) ||
          (s.deliveredProduct || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (Number(b.debt) || 0) - (Number(a.debt) || 0));
  }, [suppliers, search, onlyDebtors]);

  const openCreditFor = (supplierId: string | null) => {
    setCreditSupplierId(supplierId);
    setCreditOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupplier(s);
    setEditOpen(true);
  };

  const handleSaveEdit = (form: SupForm, editingId: string | null) => {
    if (!editingId) return;
    updateSupplier(editingId, {
      name: form.name.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
    });
    toast.success(isRu ? "Поставщик обновлён" : "Ta'minotchi ma'lumotlari yangilandi");
  };

  const handleDeleteSupplier = async (s: Supplier) => {
    const reason = await confirmWithReason({
      title: isRu ? "Удалить поставщика?" : "Ta'minotchini o'chirish",
      description: isRu
        ? `Удалить «${s.name}»?`
        : `"${s.name}" ta'minotchini ro'yxatdan o'chirishni tasdiqlaysizmi?`,
      confirmText: t("common.delete"),
    });
    if (!reason) return;
    deleteSupplier(s.id, reason);
    toast.success(t("toast.deleted"));
  };

  const openPayDialog = (s: Supplier) => {
    setPayTarget({ id: s.id, name: s.name, debt: Number(s.debt) || 0 });
    setPayAmount(Number(s.debt) || 0);
    setPayMethod("Naqd");
    setPayNote("");
    setPayOpen(true);
  };

  const handlePaySubmit = () => {
    if (!payTarget) return;
    if (payAmount <= 0 || payAmount > payTarget.debt) {
      toast.error(t("debts.amountInvalid"));
      return;
    }
    addDebtPayment({
      id: `pay_${Math.random().toString(36).slice(2, 9)}`,
      date: new Date().toISOString(),
      type: "supplier",
      targetId: payTarget.id,
      targetName: payTarget.name,
      amount: payAmount,
      paymentMethod: payMethod,
      note: payNote.trim() || undefined,
    });
    toast.success(t("debts.paymentSuccess"));
    setPayOpen(false);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {confirmNode}

      <PageHeader
        showBack={false}
        title={isRu ? "Закупка в долг (Поставщики)" : "Qarzga olish (Ta'minotchilar)"}
        subtitle={
          isRu
            ? "Учёт долгов поставщикам за привезённый товар и история погашений"
            : "Ta'minotchilardan qarzga olingan tovarlar, qarz hisobi va to'lovlar tarixi"
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setAktSupplierId(null);
                setAktOpen(true);
              }}
            >
              <FileText className="h-4 w-4 mr-1.5 text-primary" />
              {isRu ? "Акт сверки" : "Akt Sverka"}
            </Button>
            <Button onClick={() => openCreditFor(null)}>
              <Plus className="h-4 w-4 mr-1.5" />
              {isRu ? "Взять в долг" : "Qarzga olish"}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label={isRu ? "Общий долг поставщикам" : "Ta'minotchilarga jami qarz"}
          value={formatSom(summary.totalDebt)}
          subValue={
            isRu
              ? `${summary.debtorsCount} поставщиков с долгом`
              : `${summary.debtorsCount} ta qarzdor ta'minotchi`
          }
          icon={ArrowUpCircle}
          accent="destructive"
        />
        <StatCard
          label={isRu ? "Всего поставщиков" : "Jami ta'minotchilar"}
          value={`${suppliers.length} ${isRu ? "шт." : "ta"}`}
          icon={Truck}
          accent="primary"
        />
        <StatCard
          label={isRu ? "Погашено всего" : "Jami to'langan qarz"}
          value={formatSom(summary.totalPaid)}
          subValue={
            isRu ? `${supplierPayments.length} платежей` : `${supplierPayments.length} ta to'lov`
          }
          icon={CheckCircle2}
          accent="success"
        />
      </div>

      <Tabs defaultValue="suppliers" className="space-y-4">
        <TabsList className="w-full sm:w-auto flex flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="suppliers" className="flex-1 sm:flex-initial">
            {isRu ? "Поставщики и долги" : "Ta'minotchilar"} ({suppliers.length})
          </TabsTrigger>
          <TabsTrigger value="history" className="flex-1 sm:flex-initial">
            {t("debts.tab.historyCount", { n: supplierPayments.length })}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="suppliers">
          <Card className="rounded-2xl p-4 card-elevated border-border/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={
                    isRu
                      ? "Поиск по имени, телефону, товару..."
                      : "Nomi, telefon, tovar bo'yicha..."
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 h-9 text-sm"
                />
              </div>
              <div className="flex gap-1.5 p-1 rounded-lg bg-muted/40 border border-border/50">
                <button
                  type="button"
                  onClick={() => setOnlyDebtors(false)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                    !onlyDebtors
                      ? "bg-background shadow-xs text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isRu ? "Все" : "Barchasi"}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyDebtors(true)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                    onlyDebtors
                      ? "bg-background shadow-xs text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isRu ? "Только с долгом" : "Qarzi borlar"} ({summary.debtorsCount})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/60">
              <Table>
                <TableHeader className="bg-muted/30">
                  <TableRow>
                    <TableHead>{t("common.supplier")}</TableHead>
                    <TableHead>{t("common.phone")}</TableHead>
                    <TableHead className="hidden md:table-cell">
                      {isRu ? "Адрес" : "Manzil"}
                    </TableHead>
                    <TableHead>{isRu ? "Товар / Примечание" : "Olingan tovar / Izoh"}</TableHead>
                    <TableHead className="text-right">
                      {isRu ? "Текущий долг" : "Qolgan qarz"}
                    </TableHead>
                    <TableHead className="text-right pr-4">{t("common.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSuppliers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                        {onlyDebtors
                          ? t("debts.noDebtSuppliers")
                          : isRu
                            ? "Поставщики не найдены. Нажмите «Взять в долг»."
                            : "Hozircha ta'minotchilar yo'q. «Qarzga olish» tugmasini bosing."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredSuppliers.map((s) => {
                      const debtVal = Number(s.debt) || 0;
                      return (
                        <TableRow key={s.id} className="hover:bg-muted/40 transition-colors">
                          <TableCell className="font-semibold">{s.name}</TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            <span className="flex items-center gap-1">
                              <Phone className="h-3 w-3 shrink-0" />
                              {s.phone || "—"}
                            </span>
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                            {s.address ? (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-primary shrink-0" />
                                {s.address}
                              </span>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-xs max-w-56">
                            {s.deliveredProduct ? (
                              <span className="text-foreground font-medium">
                                {s.deliveredProduct}
                                {s.deliveredQuantity
                                  ? ` (${s.deliveredQuantity} ${isRu ? "шт." : "dona"})`
                                  : ""}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {debtVal > 0 ? (
                              <span className="font-bold text-destructive">
                                {formatSom(debtVal)}
                              </span>
                            ) : (
                              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-xs">
                                {isRu ? "Нет долга" : "Qarz yo'q"}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right pr-4">
                            <div className="flex justify-end items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => {
                                  setAktSupplierId(s.id);
                                  setAktOpen(true);
                                }}
                                title={isRu ? "Акт сверки" : "Akt Sverka"}
                              >
                                <FileText className="h-3.5 w-3.5 mr-1 text-primary" />
                                {isRu ? "Акт" : "Akt"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => openCreditFor(s.id)}
                              >
                                <Plus className="h-3.5 w-3.5 mr-1" />
                                {isRu ? "Долг" : "Qarz"}
                              </Button>
                              {debtVal > 0 && (
                                <Button
                                  size="sm"
                                  className="h-8 text-xs"
                                  onClick={() => openPayDialog(s)}
                                >
                                  <Wallet className="h-3.5 w-3.5 mr-1" />
                                  {t("debts.payBtn")}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEditSupplier(s)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteSupplier(s)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <DebtPaymentHistoryTab debtPayments={supplierPayments} />
        </TabsContent>
      </Tabs>

      <SupplierCreditDialog
        open={creditOpen}
        onOpenChange={setCreditOpen}
        suppliers={suppliers}
        preselectedSupplierId={creditSupplierId}
        onCreateSupplierWithDebt={(sup) => addSupplier(sup)}
        onAddCreditToSupplier={(id, payload) => addSupplierCredit(id, payload)}
        isRu={isRu}
      />

      <SupplierFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        editingSupplier={editingSupplier}
        onSave={handleSaveEdit}
        isRu={isRu}
      />

      <SupplierDebtPayDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        targetName={payTarget?.name || ""}
        maxDebt={payTarget?.debt || 0}
        amount={payAmount}
        setAmount={setPayAmount}
        payMethod={payMethod}
        setPayMethod={setPayMethod}
        note={payNote}
        setNote={setPayNote}
        onSubmit={handlePaySubmit}
      />

      <AktSverkaDialog
        open={aktOpen}
        onOpenChange={setAktOpen}
        mode="supplier"
        initialTargetId={aktSupplierId}
      />
    </div>
  );
}
