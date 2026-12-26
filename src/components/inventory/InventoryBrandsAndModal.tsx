import { useState } from "react";
import { Car, ChevronLeft, Edit, Plus, Search, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BulkBar, PageHeader, PaginationBar, SelectCell, StatusBadge } from "@/components/ui-kit";
import { formatNumber, formatSom } from "@/lib/constants";
import { matchesVehicleBrand } from "@/lib/inventory-movements";
import type { usePagination, useSelection } from "@/lib/ui-hooks";
import { useLocale, type useT } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { toast } from "sonner";

interface BrandProductsViewProps {
  brand: string;
  brandProducts: Product[];
  pg: ReturnType<typeof usePagination<Product>>;
  sel: ReturnType<typeof useSelection>;
  search: string;
  setSearch: (v: string) => void;
  onBack: () => void;
  onRemoveOne: (id: string, name: string) => void;
  onRemoveBulk: () => void;
  canSeeCostAndExport: boolean;
  canManageCatalog: boolean;
  t: ReturnType<typeof useT>;
}

export function InventoryBrandProductsView({
  brand,
  brandProducts,
  pg,
  sel,
  search,
  setSearch,
  onBack,
  onRemoveOne,
  onRemoveBulk,
  canSeeCostAndExport,
  canManageCatalog,
  t,
}: BrandProductsViewProps) {
  const pageIds = pg.paged.map((p) => p.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => sel.has(id));

  return (
    <div className="space-y-5">
      <PageHeader
        title={brand}
        subtitle={t("inventory.brandCount", { n: brandProducts.length })}
        actions={
          <Button variant="outline" onClick={onBack}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            {t("dashboard.backBrands")}
          </Button>
        }
      />
      <Card className="p-4 rounded-2xl">
        <div className="relative max-w-md mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("dashboard.searchProduct")}
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <BulkBar
          count={sel.count}
          onDelete={onRemoveBulk}
          onClear={sel.clear}
          label={t("inventory.bulk")}
        />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(v) => sel.toggleAll(pageIds, !!v)}
                  />
                </TableHead>
                <TableHead>{t("products.title")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("products.category")}</TableHead>
                <TableHead className="text-right">{t("products.qty")}</TableHead>
                {canSeeCostAndExport && (
                  <TableHead className="hidden sm:table-cell text-right">
                    {t("products.buyPrice")}
                  </TableHead>
                )}
                <TableHead className="hidden sm:table-cell text-right">
                  {t("products.sellPrice")}
                </TableHead>
                <TableHead className="hidden lg:table-cell text-right">
                  {t("dashboard.totalValue")}
                </TableHead>
                <TableHead className="hidden sm:table-cell">{t("common.status")}</TableHead>
                <TableHead className="text-right">{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.paged.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={canSeeCostAndExport ? 9 : 8}
                    className="text-center py-10 text-muted-foreground"
                  >
                    {t("dashboard.noBrandProducts")}
                  </TableCell>
                </TableRow>
              )}
              {pg.paged.map((p) => (
                <TableRow
                  key={p.id}
                  className="hover:bg-muted/40"
                  data-state={sel.has(p.id) ? "selected" : undefined}
                >
                  <TableCell>
                    <SelectCell checked={sel.has(p.id)} onChange={() => sel.toggle(p.id)} />
                  </TableCell>
                  <TableCell className="font-medium">
                    {p.name}
                    <div className="md:hidden text-xs text-muted-foreground">{p.category}</div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm">{p.category}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.quantity}</TableCell>
                  {canSeeCostAndExport && (
                    <TableCell className="hidden sm:table-cell text-right tabular-nums text-sm">
                      {formatSom(p.buyPrice)}
                    </TableCell>
                  )}
                  <TableCell className="hidden sm:table-cell text-right tabular-nums text-sm">
                    {formatSom(p.sellPrice)}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-right tabular-nums text-sm font-semibold">
                    {formatSom((canSeeCostAndExport ? p.buyPrice : p.sellPrice) * p.quantity)}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <StatusBadge qty={p.quantity} min={p.minQty} />
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" disabled title={t("inventory.editHint")}>
                      <Edit className="h-4 w-4 opacity-30" />
                    </Button>
                    {canManageCatalog && (
                      <Button variant="ghost" size="icon" onClick={() => onRemoveOne(p.id, p.name)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <PaginationBar {...pg} />
      </Card>
    </div>
  );
}

export function BrandCardsGrid({
  brandStats,
  canSeeCostAndExport,
  onSelectBrand,
  t,
}: {
  brandStats: Array<{ brand: string; count: number; qty: number; value: number; low: number }>;
  canSeeCostAndExport: boolean;
  onSelectBrand: (brand: string) => void;
  t: ReturnType<typeof useT>;
}) {
  const { tr } = useLocale();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {brandStats.map((b) => (
        <button
          key={b.brand}
          onClick={() => onSelectBrand(b.brand)}
          className="text-left group rounded-2xl border bg-card p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-primary/40 transition-all animate-fade-in"
        >
          <div className="flex items-start justify-between">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary grid place-items-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Car className="h-6 w-6" />
            </div>
            {b.low > 0 && (
              <span className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive px-2 py-0.5 text-[11px] font-medium">
                {t("inventory.lowBadge", { n: b.low })}
              </span>
            )}
          </div>
          <div className="mt-4">
            <div className="text-lg font-bold tracking-tight">{b.brand}</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {t("inventory.summaryLine", { count: b.count, qty: formatNumber(b.qty) })}
            </div>
          </div>
          <div className="mt-3 pt-3 border-t text-sm">
            <span className="text-muted-foreground">
              {canSeeCostAndExport
                ? t("inventory.valueLabel")
                : tr("Sotuv qiymati:", "Стоимость продажи:")}{" "}
            </span>
            <span className="font-semibold">{formatSom(b.value)}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

export function ManageVehicleBrandsDialog({
  open,
  onOpenChange,
  vehicleBrands,
  products,
  onAddBrand,
  onUpdateBrand,
  onRemoveBrand,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleBrands: string[];
  products: Product[];
  onAddBrand: (name: string) => void;
  onUpdateBrand: (oldName: string, nextName: string) => void;
  onRemoveBrand: (name: string) => void;
}) {
  const { tr } = useLocale();
  const [newBrandName, setNewBrandName] = useState("");
  const [editingBrand, setEditingBrand] = useState<string | null>(null);
  const [editBrandValue, setEditBrandValue] = useState("");

  const handleAddBrand = () => {
    const name = newBrandName.trim();
    if (!name) {
      toast.error(tr("Avto model nomini kiriting!", "Введите название модели авто!"));
      return;
    }
    if (vehicleBrands.includes(name)) {
      toast.error(tr("Ushbu avto model allaqachon mavjud!", "Такая модель авто уже существует!"));
      return;
    }
    onAddBrand(name);
    setNewBrandName("");
    toast.success(
      tr(
        `"${name}" omborxona modellari ro'yxatiga qo'shildi!`,
        `«${name}» добавлена в список моделей склада!`,
      ),
    );
  };

  const handleSaveEditBrand = (oldName: string) => {
    const name = editBrandValue.trim();
    if (!name) return;
    if (name !== oldName && vehicleBrands.includes(name)) {
      toast.error(tr("Ushbu avto model allaqachon mavjud!", "Такая модель авто уже существует!"));
      return;
    }
    onUpdateBrand(oldName, name);
    setEditingBrand(null);
    toast.success(tr("Avto model nomi yangilandi", "Название модели авто обновлено"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-primary" />
            {tr("Avto modellarni boshqarish", "Управление моделями авто")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="flex gap-2">
            <Input
              placeholder={tr(
                "Yangi avto model kiritish (Masalan: Shineray T30)...",
                "Введите новую модель авто (например: Shineray T30)...",
              )}
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddBrand()}
            />
            <Button onClick={handleAddBrand} className="shrink-0">
              <Plus className="h-4 w-4 mr-1" />
              {tr("Qo'shish", "Добавить")}
            </Button>
          </div>

          <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1">
            {vehicleBrands.map((b) => {
              const count = products.filter((p) => matchesVehicleBrand(p, b)).length;
              const isEditing = editingBrand === b;
              return (
                <div
                  key={b}
                  className="flex items-center justify-between p-3 rounded-xl border bg-card hover:bg-muted/30 transition"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2 flex-1 mr-2">
                      <Input
                        autoFocus
                        value={editBrandValue}
                        onChange={(e) => setEditBrandValue(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSaveEditBrand(b)}
                        className="h-9"
                      />
                      <Button size="sm" onClick={() => handleSaveEditBrand(b)}>
                        {tr("Saqlash", "Сохранить")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingBrand(null)}>
                        {tr("Bekor qilish", "Отмена")}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary grid place-items-center font-bold">
                          <Car className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-sm">{b}</div>
                          <div className="text-xs text-muted-foreground">
                            {tr(`${count} ta tovar biriktirilgan`, `Привязано товаров: ${count}`)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingBrand(b);
                            setEditBrandValue(b);
                          }}
                        >
                          <Edit className="h-4 w-4 text-muted-foreground" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => onRemoveBrand(b)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
