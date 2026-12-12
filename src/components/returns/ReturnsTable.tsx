import { Search, Eye, Trash2 } from "lucide-react";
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
import { formatDate, formatNumber, formatSom } from "@/lib/constants";
import type { SaleReturn } from "@/lib/types";

interface ReturnsTableProps {
  returns: SaleReturn[];
  branches: string[];
  search: string;
  onSearchChange: (value: string) => void;
  branchFilter: string;
  onBranchFilterChange: (value: string) => void;
  onViewReturn: (ret: SaleReturn) => void;
  onDeleteReturn: (ret: SaleReturn) => void;
}

export function ReturnsTable({
  returns,
  branches,
  search,
  onSearchChange,
  branchFilter,
  onBranchFilterChange,
  onViewReturn,
  onDeleteReturn,
}: ReturnsTableProps) {
  const pg = usePagination(returns, 30);

  return (
    <Card className="p-4 rounded-2xl">
      <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Sotuv ID, mijoz, tovar nomi yoki sabab..."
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
              <TableHead>Sotuv / Mijoz</TableHead>
              <TableHead>Filial</TableHead>
              <TableHead>Qaytarilgan tovarlar</TableHead>
              <TableHead className="text-right">Summa</TableHead>
              <TableHead className="text-right">Amallar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pg.paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                  Hozircha qaytarishlar yo&apos;q
                </TableCell>
              </TableRow>
            ) : (
              pg.paged.map((r) => {
                const totalQty = (r.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
                const first = r.items?.[0];
                return (
                  <TableRow key={r.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs whitespace-nowrap">
                      <p className="font-medium text-foreground">{formatDate(r.date)}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{r.id}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-semibold text-foreground">{r.customerName || "Mijoz"}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{r.saleId}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline" className="text-[10px]">
                        {r.branch}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium text-foreground">
                        {r.items.length} xil · {formatNumber(totalQty)} dona
                      </p>
                      {first && (
                        <p className="text-[11px] text-muted-foreground truncate max-w-xs">
                          {first.productName} ({first.qty} dona)
                          {r.items.length > 1 ? ` + yana ${r.items.length - 1} ta` : ""}
                        </p>
                      )}
                      {r.reason && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 truncate max-w-xs">
                          Sabab: {r.reason}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-xs whitespace-nowrap">
                      <p className="font-bold text-destructive tabular-nums">
                        -{formatSom(r.totalRefund)}
                      </p>
                      {r.debtReduction > 0 && (
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums">
                          Qarzdan: -{formatSom(r.debtReduction)}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => onViewReturn(r)}
                          title="Batafsil"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive"
                          onClick={() => onDeleteReturn(r)}
                          title="Bekor qilish / O'chirish"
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
        page={pg.page}
        setPage={pg.setPage}
        totalPages={pg.totalPages}
        totalItems={pg.totalItems}
        pageSize={pg.pageSize}
      />
    </Card>
  );
}
