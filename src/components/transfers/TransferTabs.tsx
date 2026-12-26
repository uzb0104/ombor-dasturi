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
import { useLocale } from "@/lib/i18n";
import type { Product, StockTransfer, StockTransferStatus } from "@/lib/types";
import { statusBadgeCls, transferStatusLabel } from "./transfer-print";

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
  const { isRu, tr } = useLocale();
  const historyPg = usePagination(transfers, 30);

  return (
    <Card className="p-4 rounded-2xl">
      <div className="flex flex-col md:flex-row gap-2.5 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={tr(
              "Hujjat ID, tovar nomi, filial yoki izoh...",
              "ID документа, товар, филиал или примечание...",
            )}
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
            <SelectItem value="all">{tr("Barcha holatlar", "Все статусы")}</SelectItem>
            <SelectItem value="Tasdiqlangan">{tr("Tasdiqlangan", "Подтверждён")}</SelectItem>
            <SelectItem value="Kutilmoqda">{tr("Kutilmoqda", "В ожидании")}</SelectItem>
            <SelectItem value="Bekor qilingan">{tr("Bekor qilingan", "Отменён")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={branchFilter} onValueChange={onBranchFilterChange}>
          <SelectTrigger className="w-full md:w-48 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr("Barcha filiallar", "Все филиалы")}</SelectItem>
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
              <TableHead>{tr("Sana / Hujjat", "Дата / Документ")}</TableHead>
              <TableHead>{tr("Yo'nalish", "Направление")}</TableHead>
              <TableHead>{tr("Tovarlar", "Товары")}</TableHead>
              <TableHead className="hidden md:table-cell">{tr("Xodim", "Сотрудник")}</TableHead>
              <TableHead>{tr("Holat", "Статус")}</TableHead>
              <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {historyPg.paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                  {tr("Hozircha ko'chirish hujjatlari yo'q", "Документов перемещения пока нет")}
                </TableCell>
              </TableRow>
            ) : (
              historyPg.paged.map((tRow) => {
                const totalQty = tRow.items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
                const firstItem = tRow.items[0];
                const isBusy = busyId === tRow.id;
                return (
                  <TableRow key={tRow.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs whitespace-nowrap">
                      <p className="font-medium text-foreground">{formatDate(tRow.date)}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{tRow.id}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="inline-flex items-center gap-1.5 font-medium">
                        <Badge variant="outline" className="text-[11px]">
                          {tRow.fromBranch}
                        </Badge>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <Badge variant="secondary" className="text-[11px]">
                          {tRow.toBranch}
                        </Badge>
                      </div>
                      {tRow.note && (
                        <p className="text-[11px] text-muted-foreground mt-1 truncate max-w-xs">
                          {tRow.note}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-semibold text-foreground tabular-nums">
                        {tRow.items.length} {tr("xil", "поз.")} · {formatNumber(totalQty)}{" "}
                        {tr("dona", "шт.")}
                      </p>
                      {firstItem && (
                        <p className="text-[11px] text-muted-foreground truncate max-w-xs">
                          {firstItem.productName} ({firstItem.qty} {tr("dona", "шт.")})
                          {tRow.items.length > 1
                            ? ` + ${tr("yana", "ещё")} ${tRow.items.length - 1} ${tr("ta", "поз.")}`
                            : ""}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {tRow.createdByName || "—"}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      <Badge className={`text-[10px] border-none ${statusBadgeCls(tRow.status)}`}>
                        {transferStatusLabel(tRow.status, isRu)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => onView(tRow)}
                          title={tr("Batafsil / Chop etish", "Подробнее / Печать")}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {tRow.status === "Kutilmoqda" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            className="h-7 px-2 text-xs gap-1 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                            onClick={() => onConfirm(tRow)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {tr("Tasdiqlash", "Подтвердить")}
                          </Button>
                        )}
                        {tRow.status !== "Bekor qilingan" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={isBusy}
                            className="h-8 w-8 text-amber-600 dark:text-amber-400"
                            onClick={() => onCancel(tRow)}
                            title={tr("Bekor qilish", "Отменить")}
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={isBusy}
                          className="h-8 w-8 text-destructive"
                          onClick={() => onDelete(tRow)}
                          title={tr("O'chirish", "Удалить")}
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
  const { tr } = useLocale();
  const balancePg = usePagination(products, 40);

  return (
    <Card className="p-4 rounded-2xl">
      <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={tr("Tovar nomi, SKU yoki avtomobil...", "Название, SKU или авто...")}
            className="pl-9 h-9"
          />
        </div>
        <Select value={branchFilter} onValueChange={onBranchFilterChange}>
          <SelectTrigger className="w-full sm:w-52 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr("Barcha filiallar", "Все филиалы")}</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b} value={b}>
                {tr("Faqat:", "Только:")} {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Tovar", "Товар")}</TableHead>
              <TableHead className="text-right">{tr("Jami qoldiq", "Общий остаток")}</TableHead>
              {branches.map((b) => (
                <TableHead key={b} className="text-right whitespace-nowrap">
                  {b}
                </TableHead>
              ))}
              <TableHead className="text-right">{tr("Amal", "Действие")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {balancePg.paged.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={branches.length + 3}
                  className="text-center py-10 text-muted-foreground text-sm"
                >
                  {tr("Tovarlar topilmadi", "Товары не найдены")}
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
                        {p.sku || tr("SKU yo'q", "Без SKU")}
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
                        {tr("Ko'chirish", "Переместить")}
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
