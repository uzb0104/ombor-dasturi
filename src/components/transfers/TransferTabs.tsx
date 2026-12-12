import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Eye,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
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
import { PaginationBar } from "@/components/ui-kit";
import { usePagination } from "@/lib/ui-hooks";
import { formatDate, formatNumber } from "@/lib/constants";
import type { Product, StockTransfer, StockTransferStatus } from "@/lib/types";
import { statusBadgeCls } from "./transfer-print";

interface TransferHistoryTabProps {
  transfers: StockTransfer[];
  branches: string[];
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: "all" | StockTransferStatus;
  onStatusFilterChange: (value: "all" | StockTransferStatus) => void;
  branchFilter: string;
  onBranchFilterChange: (value: string) => void;
  busyId: string | null;
  onView: (tr: StockTransfer) => void;
  onConfirm: (tr: StockTransfer) => void;
  onCancel: (tr: StockTransfer) => void;
  onDelete: (tr: StockTransfer) => void;
}

export function TransferHistoryTab({
  transfers,
  branches,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  branchFilter,
  onBranchFilterChange,
  busyId,
  onView,
  onConfirm,
  onCancel,
  onDelete,
}: TransferHistoryTabProps) {
  const historyPg = usePagination(transfers, 30);

  return (
    <Card className="p-4 rounded-2xl">
      <div className="flex flex-col md:flex-row gap-2.5 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Hujjat ID, tovar nomi, filial yoki izoh..."
            className="pl-9 h-9"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => onStatusFilterChange(v as "all" | StockTransferStatus)}
        >
          <SelectTrigger className="w-full md:w-44 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha holatlar</SelectItem>
            <SelectItem value="Tasdiqlangan">Tasdiqlangan</SelectItem>
            <SelectItem value="Kutilmoqda">Kutilmoqda</SelectItem>
            <SelectItem value="Bekor qilingan">Bekor qilingan</SelectItem>
          </SelectContent>
        </Select>
        <Select value={branchFilter} onValueChange={onBranchFilterChange}>
          <SelectTrigger className="w-full md:w-48 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha filiallar</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b} value={b}>
                {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sana / Hujjat</TableHead>
              <TableHead>Yo&apos;nalish</TableHead>
              <TableHead>Tovarlar</TableHead>
              <TableHead className="hidden md:table-cell">Xodim</TableHead>
              <TableHead>Holat</TableHead>
              <TableHead className="text-right">Amallar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {historyPg.paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                  Hozircha ko&apos;chirish hujjatlari yo&apos;q
                </TableCell>
              </TableRow>
            ) : (
              historyPg.paged.map((tr) => {
                const totalQty = tr.items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
                const firstItem = tr.items[0];
                const isBusy = busyId === tr.id;
                return (
                  <TableRow key={tr.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs whitespace-nowrap">
                      <p className="font-medium text-foreground">{formatDate(tr.date)}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{tr.id}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="inline-flex items-center gap-1.5 font-medium">
                        <Badge variant="outline" className="text-[11px]">
                          {tr.fromBranch}
                        </Badge>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <Badge variant="secondary" className="text-[11px]">
                          {tr.toBranch}
                        </Badge>
                      </div>
                      {tr.note && (
                        <p className="text-[11px] text-muted-foreground mt-1 truncate max-w-xs">
                          {tr.note}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-semibold text-foreground tabular-nums">
                        {tr.items.length} xil · {formatNumber(totalQty)} dona
                      </p>
                      {firstItem && (
                        <p className="text-[11px] text-muted-foreground truncate max-w-xs">
                          {firstItem.productName} ({firstItem.qty} dona)
                          {tr.items.length > 1 ? ` + yana ${tr.items.length - 1} ta` : ""}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {tr.createdByName || "—"}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      <Badge className={`text-[10px] border-none ${statusBadgeCls(tr.status)}`}>
                        {tr.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => onView(tr)}
                          title="Batafsil / Chop etish"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {tr.status === "Kutilmoqda" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            className="h-7 px-2 text-xs gap-1 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                            onClick={() => onConfirm(tr)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Tasdiqlash
                          </Button>
                        )}
                        {tr.status !== "Bekor qilingan" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={isBusy}
                            className="h-8 w-8 text-amber-600 dark:text-amber-400"
                            onClick={() => onCancel(tr)}
                            title="Bekor qilish"
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={isBusy}
                          className="h-8 w-8 text-destructive"
                          onClick={() => onDelete(tr)}
                          title="O'chirish"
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
      <PaginationBar
        page={historyPg.page}
        totalPages={historyPg.totalPages}
        totalItems={historyPg.totalItems}
        pageSize={historyPg.pageSize}
        setPage={historyPg.setPage}
      />
    </Card>
  );
}

interface BranchBalancesTabProps {
  products: Product[];
  branches: string[];
  productStockById: Map<string, Record<string, number>>;
  search: string;
  onSearchChange: (value: string) => void;
  branchFilter: string;
  onBranchFilterChange: (value: string) => void;
  onTransferProduct: (product: Product) => void;
}

export function BranchBalancesTab({
  products,
  branches,
  productStockById,
  search,
  onSearchChange,
  branchFilter,
  onBranchFilterChange,
  onTransferProduct,
}: BranchBalancesTabProps) {
  const balancePg = usePagination(products, 40);

  return (
    <Card className="p-4 rounded-2xl">
      <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tovar nomi, SKU yoki avtomobil..."
            className="pl-9 h-9"
          />
        </div>
        <Select value={branchFilter} onValueChange={onBranchFilterChange}>
          <SelectTrigger className="w-full sm:w-52 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha filiallar</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b} value={b}>
                Faqat: {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tovar</TableHead>
              <TableHead className="text-right">Jami qoldiq</TableHead>
              {branches.map((b) => (
                <TableHead key={b} className="text-right whitespace-nowrap">
                  {b}
                </TableHead>
              ))}
              <TableHead className="text-right">Amal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {balancePg.paged.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={branches.length + 3}
                  className="text-center py-10 text-muted-foreground text-sm"
                >
                  Tovarlar topilmadi
                </TableCell>
              </TableRow>
            ) : (
              balancePg.paged.map((p) => {
                const map = productStockById.get(p.id) || {};
                return (
                  <TableRow key={p.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs">
                      <p className="font-medium text-foreground">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.sku || "SKU yo'q"}
                        {p.vehicle ? ` · ${p.vehicle}` : ""}
                      </p>
                    </TableCell>
                    <TableCell className="text-right text-xs font-bold tabular-nums">
                      {formatNumber(p.quantity)}
                    </TableCell>
                    {branches.map((b) => {
                      const qty = map[b] || 0;
                      return (
                        <TableCell
                          key={b}
                          className={`text-right text-xs tabular-nums ${
                            qty > 0 ? "font-semibold text-foreground" : "text-muted-foreground/60"
                          }`}
                        >
                          {formatNumber(qty)}
                        </TableCell>
                      );
                    })}
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs gap-1"
                        disabled={branches.length < 2 || p.quantity <= 0}
                        onClick={() => onTransferProduct(p)}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        Ko&apos;chirish
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      <PaginationBar
        page={balancePg.page}
        totalPages={balancePg.totalPages}
        totalItems={balancePg.totalItems}
        pageSize={balancePg.pageSize}
        setPage={balancePg.setPage}
      />
    </Card>
  );
}
