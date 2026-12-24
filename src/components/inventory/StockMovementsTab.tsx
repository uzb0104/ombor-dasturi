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
      { label: "Sana va vaqt", key: "date" },
      { label: "Turi", key: "directionLabel" },
      { label: "Manba", key: "label" },
      { label: "Tovar", key: "productName" },
      { label: "Filial", key: "branch" },
      { label: "Miqdor", key: "signedQty" },
      { label: "Summa", key: "totalPrice" },
    ];
    const rows = filtered.map((e) => ({
      date: formatDateTime(e.date),
      directionLabel:
        e.direction === "in" ? "Kirim (+)" : e.direction === "out" ? "Chiqim (-)" : "Ko'chirish",
      label: e.label,
      productName: e.productName,
      branch: e.branch,
      signedQty: e.direction === "in" ? e.qty : e.direction === "out" ? -e.qty : e.qty,
      totalPrice: e.totalPrice,
    }));
    exportToExcel(
      rows,
      headers,
      "Kirim-Chiqim Jurnali",
      `kirim_chiqim_${new Date().toISOString().slice(0, 10)}.xls`,
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Jami Kirim (+)"
          value={`+${formatNumber(stats.totalIn)} dona`}
          icon={ArrowDownCircle}
          accent="success"
        />
        <StatCard
          label="Jami Chiqim (-)"
          value={`-${formatNumber(stats.totalOut)} dona`}
          icon={ArrowUpCircle}
          accent="destructive"
        />
        <StatCard
          label="Davr farqi (Kirim - Chiqim)"
          value={`${stats.net >= 0 ? "+" : ""}${formatNumber(stats.net)} dona`}
          icon={Scale}
          accent="info"
        />
        <StatCard
          label="Hozirgi Ostatka"
          value={`${formatNumber(totalOstatkaQty)} dona`}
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
                placeholder="Tovar, filial yoki izoh..."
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
                <SelectItem value="today">Bugun</SelectItem>
                <SelectItem value="week">Oxirgi 7 kun</SelectItem>
                <SelectItem value="month">Oxirgi 30 kun</SelectItem>
                <SelectItem value="all">Barchasi</SelectItem>
              </SelectContent>
            </Select>

            <Select value={dirFilter} onValueChange={(v) => setDirFilter(v as typeof dirFilter)}>
              <SelectTrigger className="w-[165px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha amaliyotlar</SelectItem>
                <SelectItem value="in">🟢 Faqat Kirim (+)</SelectItem>
                <SelectItem value="out">🔴 Faqat Chiqim (-)</SelectItem>
                <SelectItem value="transfer">🔵 Ko&apos;chirishlar</SelectItem>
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
                <TableHead>Sana</TableHead>
                <TableHead>Turi</TableHead>
                <TableHead>Tovar</TableHead>
                <TableHead>Filial / Yo&apos;nalish</TableHead>
                <TableHead className="hidden md:table-cell">Manba</TableHead>
                <TableHead className="text-right">Miqdor</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Summa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.paged.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    Tanlangan davr bo&apos;yicha kirim-chiqim topilmadi.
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
                            Kirim
                          </Badge>
                        ) : e.direction === "out" ? (
                          <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-0 text-[11px]">
                            <ArrowUpCircle className="h-3 w-3 mr-1" />
                            Chiqim
                          </Badge>
                        ) : (
                          <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border-0 text-[11px]">
                            <ArrowLeftRight className="h-3 w-3 mr-1" />
                            Transfer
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
