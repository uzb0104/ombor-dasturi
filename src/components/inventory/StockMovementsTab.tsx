import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { StatCard, PaginationBar } from "@/components/ui-kit";
import { usePagination } from "@/lib/ui-hooks";
import { exportToExcel } from "@/lib/export";
import { formatDateTime, formatNumber, formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { StockMovementEntry } from "@/lib/inventory-movements";
import { useStore } from "@/lib/store";
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  Download,
  Package,
  Search,
  Scale,
} from "lucide-react";

interface StockMovementsTabProps {
  entries: StockMovementEntry[];
  totalOstatkaQty: number;
  canSeeCostAndExport: boolean;
}

export function StockMovementsTab({
  entries,
  totalOstatkaQty,
  canSeeCostAndExport,
}: StockMovementsTabProps) {
  const { tr } = useLocale();
  const isAutoMovements = useStore((s) => s.businessType) === "auto";
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<"today" | "week" | "month" | "all">("month");
  const [dirFilter, setDirFilter] = useState<"all" | "in" | "out" | "transfer">("all");

  const filtered = useMemo(() => {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekAgo = now.getTime() - 7 * 86400000;
    const monthAgo = now.getTime() - 30 * 86400000;
    const q = search.toLowerCase().trim();

    return entries.filter((e) => {
      if (dirFilter !== "all" && e.direction !== dirFilter) return false;
      const ms = new Date(e.date).getTime();
      if (period === "today" && ms < startToday) return false;
      if (period === "week" && ms < weekAgo) return false;
      if (period === "month" && ms < monthAgo) return false;
      if (!q) return true;
      return [e.productName, e.vehicle, e.label, e.branch].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(q),
      );
    });
  }, [entries, search, period, dirFilter]);

  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const e of filtered) {
      if (e.direction === "in") totalIn += e.qty;
      else if (e.direction === "out") totalOut += e.qty;
    }
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [filtered]);

  const pg = usePagination(filtered, 50);

  const handleExport = () => {
    const headers = [
      { label: tr("Sana va vaqt", "Дата и время"), key: "date" },
      { label: tr("Turi", "Тип"), key: "directionLabel" },
      { label: tr("Manba", "Источник"), key: "label" },
      { label: tr("Tovar", "Товар"), key: "productName" },
      { label: tr("Filial", "Филиал"), key: "branch" },
      { label: tr("Miqdor", "Количество"), key: "signedQty" },
      { label: tr("Summa", "Сумма"), key: "totalPrice" },
    ];
    const rows = filtered.map((e) => ({
      date: formatDateTime(e.date),
      directionLabel:
        e.direction === "in"
          ? tr("Kirim (+)", "Приход (+)")
          : e.direction === "out"
            ? tr("Chiqim (-)", "Расход (-)")
            : tr("Ko'chirish", "Перемещение"),
      label: e.label,
      productName: e.productName,
      branch: e.branch,
      signedQty: e.direction === "in" ? e.qty : e.direction === "out" ? -e.qty : e.qty,
      totalPrice: e.totalPrice,
    }));
    exportToExcel(
      rows,
      headers,
      tr("Kirim-Chiqim Jurnali", "Журнал прихода и расхода"),
      `${tr("kirim_chiqim", "prihod_rashod")}_${new Date().toISOString().slice(0, 10)}.xls`,
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label={tr("Jami Kirim (+)", "Всего приход (+)")}
          value={`+${formatNumber(stats.totalIn)} ${tr("dona", "шт.")}`}
          icon={ArrowDownCircle}
          accent="success"
        />
        <StatCard
          label={tr("Jami Chiqim (-)", "Всего расход (-)")}
          value={`-${formatNumber(stats.totalOut)} ${tr("dona", "шт.")}`}
          icon={ArrowUpCircle}
          accent="destructive"
        />
        <StatCard
          label={tr("Davr farqi (Kirim - Chiqim)", "Разница за период")}
          value={`${stats.net >= 0 ? "+" : ""}${formatNumber(stats.net)} ${tr("dona", "шт.")}`}
          icon={Scale}
          accent="info"
        />
        <StatCard
          label={tr("Hozirgi Ostatka", "Текущий остаток")}
          value={`${formatNumber(totalOstatkaQty)} ${tr("dona", "шт.")}`}
          icon={Package}
          accent="primary"
        />
      </div>

      <Card className="p-4 rounded-2xl border-border/60 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={tr("Tovar, filial yoki izoh...", "Товар, филиал или комментарий...")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 text-sm"
              />
            </div>

            <Select value={period} onValueChange={(v) => setPeriod(v as typeof period)}>
              <SelectTrigger className="w-[140px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">{tr("Bugun", "Сегодня")}</SelectItem>
                <SelectItem value="week">{tr("Oxirgi 7 kun", "Последние 7 дней")}</SelectItem>
                <SelectItem value="month">{tr("Oxirgi 30 kun", "Последние 30 дней")}</SelectItem>
                <SelectItem value="all">{tr("Barchasi", "Все")}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={dirFilter} onValueChange={(v) => setDirFilter(v as typeof dirFilter)}>
              <SelectTrigger className="w-[165px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Barcha amaliyotlar", "Все операции")}</SelectItem>
                <SelectItem value="in">
                  {tr("🟢 Faqat Kirim (+)", "🟢 Только приход (+)")}
                </SelectItem>
                <SelectItem value="out">
                  {tr("🔴 Faqat Chiqim (-)", "🔴 Только расход (-)")}
                </SelectItem>
                <SelectItem value="transfer">{tr("🔵 Ko'chirishlar", "🔵 Перемещения")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {canSeeCostAndExport && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={filtered.length === 0}
            >
              <Download className="h-4 w-4 mr-1.5" />
              Excel
            </Button>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/50">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>{tr("Sana", "Дата")}</TableHead>
                <TableHead>{tr("Turi", "Тип")}</TableHead>
                <TableHead>{tr("Tovar", "Товар")}</TableHead>
                <TableHead>{tr("Filial / Yo'nalish", "Филиал / Направление")}</TableHead>
                <TableHead className="hidden md:table-cell">{tr("Manba", "Источник")}</TableHead>
                <TableHead className="text-right">{tr("Miqdor", "Количество")}</TableHead>
                <TableHead className="hidden sm:table-cell text-right">
                  {tr("Summa", "Сумма")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.paged.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    {tr(
                      "Tanlangan davr bo'yicha kirim-chiqim topilmadi.",
                      "За выбранный период операций не найдено.",
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                pg.paged.map((e) => {
                  const hideIncomingCost = !canSeeCostAndExport && e.source === "incoming";
                  return (
                    <TableRow key={e.id} className="hover:bg-muted/30">
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(e.date)}
                      </TableCell>
                      <TableCell>
                        {e.direction === "in" ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-0 text-[11px]">
                            <ArrowDownCircle className="h-3 w-3 mr-1" />
                            {tr("Kirim", "Приход")}
                          </Badge>
                        ) : e.direction === "out" ? (
                          <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-0 text-[11px]">
                            <ArrowUpCircle className="h-3 w-3 mr-1" />
                            {tr("Chiqim", "Расход")}
                          </Badge>
                        ) : (
                          <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border-0 text-[11px]">
                            <ArrowLeftRight className="h-3 w-3 mr-1" />
                            {tr("Transfer", "Перемещение")}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-sm">{e.productName}</div>
                        {isAutoMovements && e.vehicle && (
                          <div className="text-[11px] text-muted-foreground">{e.vehicle}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{e.branch}</TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                        {e.label}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums font-bold text-sm ${
                          e.direction === "in"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : e.direction === "out"
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-sky-600 dark:text-sky-400"
                        }`}
                      >
                        {e.direction === "in" ? "+" : e.direction === "out" ? "-" : ""}
                        {formatNumber(e.qty)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-right tabular-nums text-xs">
                        {hideIncomingCost || e.totalPrice <= 0 ? "—" : formatSom(e.totalPrice)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <PaginationBar {...pg} />
      </Card>
    </div>
  );
}
