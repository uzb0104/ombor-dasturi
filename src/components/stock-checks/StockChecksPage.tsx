import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { stockChecksApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { formatDate, formatNumber, formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useConfirm } from "@/lib/ui-hooks";
import type { CreateStockCheckPayload, StockCheck, StockCheckStatus } from "@/lib/types";
import { CreateStockCheckDialog, StockCheckDetailsDialog } from "./StockCheckDialogs";

export function StockChecksPage() {
  const { isRu, tr } = useLocale();
  const { products, branches, loadFromBackend } = useStore();
  const { confirmWithReason, confirmNode } = useConfirm();

  const [checks, setChecks] = useState<StockCheck[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StockCheckStatus>("all");
  const [branchFilter, setBranchFilter] = useState("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [viewing, setViewing] = useState<StockCheck | null>(null);

  const fetchChecks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockChecksApi.getAll();
      setChecks(res.checks || []);
      setTableMissing(!!res.tableMissing);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchChecks();
  }, [fetchChecks]);

  const stats = useMemo(() => {
    const confirmed = checks.filter((c) => c.status === "Tasdiqlangan");
    const drafts = checks.filter((c) => c.status === "Qoralama");
    const totalDiffMoney = confirmed.reduce((s, c) => s + Number(c.totalDiffAmount || 0), 0);
    return {
      total: checks.length,
      confirmed: confirmed.length,
      drafts: drafts.length,
      totalDiffMoney,
    };
  }, [checks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return checks.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (branchFilter !== "all" && c.branch !== branchFilter) return false;
      if (!q) return true;
      return (
        c.branch.toLowerCase().includes(q) ||
        (c.note || "").toLowerCase().includes(q) ||
        (c.createdByName || "").toLowerCase().includes(q) ||
        c.items.some((i) => i.productName.toLowerCase().includes(q))
      );
    });
  }, [checks, statusFilter, branchFilter, search]);

  const handleCreate = async (payload: CreateStockCheckPayload) => {
    setSaving(true);
    try {
      const created = await stockChecksApi.create(payload);
      setChecks((prev) => [created, ...prev]);
      if (created.status === "Tasdiqlangan") {
        void loadFromBackend();
        toast.success(
          tr(
            "Inventarizatsiya tasdiqlandi va ombor qoldiqlari yangilandi",
            "Инвентаризация подтверждена, остатки склада обновлены",
          ),
        );
      } else {
        toast.success(tr("Reviziya qoralama sifatida saqlandi", "Ревизия сохранена как черновик"));
      }
      return true;
    } catch (err) {
      toast.error(formatApiError(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async (id: string) => {
    setBusyId(id);
    try {
      const updated = await stockChecksApi.confirm(id);
      setChecks((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setViewing((prev) => (prev?.id === id ? updated : prev));
      void loadFromBackend();
      toast.success(
        tr(
          "Reviziya tasdiqlandi va qoldiqlar yangilandi",
          "Ревизия подтверждена, остатки обновлены",
        ),
      );
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (c: StockCheck) => {
    const reason = await confirmWithReason({
      title: tr("Reviziya hujjatini o'chirish", "Удалить документ ревизии"),
      description: tr(
        `${formatDate(c.date)} sanadagi "${c.branch}" reviziya hujjati o'chirilsinmi? (Ombordagi hozirgi qoldiq o'zgarmaydi)`,
        `Удалить документ ревизии «${c.branch}» от ${formatDate(c.date)}? (Текущие остатки склада не изменятся)`,
      ),
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!reason) return;
    setBusyId(c.id);
    try {
      await stockChecksApi.delete(c.id, reason);
      setChecks((prev) => prev.filter((x) => x.id !== c.id));
      toast.success(tr("Hujjat o'chirildi", "Документ удалён"));
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const statusLabel = (s: StockCheckStatus) =>
    !isRu ? s : s === "Tasdiqlangan" ? "Подтверждена" : "Черновик";

  return (
    <div className="space-y-5 pb-10">
      {confirmNode}
      <PageHeader
        title={tr("Inventarizatsiya (Reviziya)", "Инвентаризация (Ревизия)")}
        subtitle={tr(
          "Ombordagi haqiqiy tovarlarni sanash, kamomad/ortiqchani aniqlash va qoldiqni moslash",
          "Пересчёт фактических товаров на складе, выявление недостачи/излишков и корректировка остатков",
        )}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl gap-1.5"
              onClick={() => void fetchChecks()}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {tr("Yangilash", "Обновить")}
            </Button>
            <Button size="sm" className="rounded-xl gap-1.5" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {tr("Yangi reviziya", "Новая ревизия")}
            </Button>
          </>
        }
      />

      {tableMissing && (
        <Card className="p-4 rounded-2xl border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            {isRu ? (
              <>
                <strong>Таблица Supabase не найдена:</strong> Для работы инвентаризации выполните
                файл <code>backend/migrations/12_shifts_and_stock_checks.sql</code> в Supabase SQL
                Editor.
              </>
            ) : (
              <>
                <strong>Supabase jadvali topilmadi:</strong> Inventarizatsiya ishlashi uchun
                Supabase SQL Editor&apos;da{" "}
                <code>backend/migrations/12_shifts_and_stock_checks.sql</code> faylini ishga
                tushiring.
              </>
            )}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label={tr("Jami reviziyalar", "Всего ревизий")}
          value={String(stats.total)}
          icon={ClipboardCheck}
          accent="primary"
        />
        <StatCard
          label={tr("Tasdiqlangan", "Подтверждены")}
          value={String(stats.confirmed)}
          icon={CheckCircle2}
          accent="success"
        />
        <StatCard
          label={tr("Qoralamalar", "Черновики")}
          value={String(stats.drafts)}
          icon={Clock}
          accent="warning"
        />
        <StatCard
          label={tr("Umumiy farq (tannarx)", "Общая разница (себест.)")}
          value={`${stats.totalDiffMoney > 0 ? "+" : ""}${formatSom(stats.totalDiffMoney)}`}
          icon={TrendingDown}
          accent={stats.totalDiffMoney < 0 ? "destructive" : "info"}
        />
      </div>

      <Card className="card-elevated rounded-2xl border-border/60 p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr(
                "Filial, tovar nomi, mas'ul yoki izoh bo'yicha...",
                "По филиалу, товару, ответственному или примечанию...",
              )}
              className="pl-9 rounded-xl"
            />
          </div>
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="w-[180px] rounded-xl">
              <SelectValue placeholder={tr("Barcha omborlar", "Все склады")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tr("Barcha omborlar", "Все склады")}</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b} value={b}>
                  {b}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as "all" | StockCheckStatus)}
          >
            <SelectTrigger className="w-[160px] rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tr("Barcha holatlar", "Все статусы")}</SelectItem>
              <SelectItem value="Tasdiqlangan">{tr("Tasdiqlangan", "Подтверждена")}</SelectItem>
              <SelectItem value="Qoralama">{tr("Qoralama", "Черновик")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-xl border border-border/60 overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>{tr("Sana", "Дата")}</TableHead>
                <TableHead>{tr("Ombor / Filial", "Склад / Филиал")}</TableHead>
                <TableHead className="text-right">{tr("Tovarlar", "Товары")}</TableHead>
                <TableHead className="text-right">{tr("Miqdor farqi", "Разница кол-ва")}</TableHead>
                <TableHead className="text-right">{tr("Summa farqi", "Разница суммы")}</TableHead>
                <TableHead>{tr("Mas'ul", "Ответственный")}</TableHead>
                <TableHead>{tr("Holat", "Статус")}</TableHead>
                <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                    {tr("Yuklanmoqda...", "Загрузка...")}
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-center py-10 text-xs text-muted-foreground"
                  >
                    {tr(
                      "Hozircha inventarizatsiya hujjatlari mavjud emas.",
                      "Документы инвентаризации пока отсутствуют.",
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((c) => (
                  <TableRow key={c.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs">{formatDate(c.date)}</TableCell>
                    <TableCell className="text-xs font-medium">{c.branch}</TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      {c.items.length} {tr("ta", "поз.")}
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold tabular-nums">
                      <span
                        className={
                          c.totalDiffQty < 0
                            ? "text-destructive"
                            : c.totalDiffQty > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground"
                        }
                      >
                        {c.totalDiffQty > 0 ? "+" : ""}
                        {formatNumber(c.totalDiffQty)} {tr("dona", "шт.")}
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      <span
                        className={
                          c.totalDiffAmount < 0
                            ? "text-destructive"
                            : c.totalDiffAmount > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground"
                        }
                      >
                        {c.totalDiffAmount > 0 ? "+" : ""}
                        {formatSom(c.totalDiffAmount)}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.createdByName || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={c.status === "Tasdiqlangan" ? "default" : "secondary"}
                        className="rounded-lg text-[11px]"
                      >
                        {statusLabel(c.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          title={tr("Batafsil", "Подробнее")}
                          onClick={() => setViewing(c)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {c.status === "Qoralama" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-emerald-600 dark:text-emerald-400"
                            title={tr("Tasdiqlash", "Подтвердить")}
                            disabled={busyId === c.id}
                            onClick={() => void handleConfirm(c.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          title={tr("O'chirish", "Удалить")}
                          disabled={busyId === c.id}
                          onClick={() => void handleDelete(c)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <CreateStockCheckDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        branches={branches}
        products={products}
        saving={saving}
        onSubmit={handleCreate}
      />

      <StockCheckDetailsDialog
        check={viewing}
        onOpenChange={(open) => !open && setViewing(null)}
        busy={busyId === viewing?.id}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
