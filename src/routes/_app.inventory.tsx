import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PageHeader,
  StatCard,
  StatusBadge,
  PaginationBar,
  BulkBar,
  SelectCell,
} from "@/components/ui-kit";
import { useConfirm, usePagination, useSelection } from "@/lib/ui-hooks";
import { useStore } from "@/lib/store";
import { formatSom, formatNumber, canAccessCostAndExport } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { buildStockMovementEntries, summarizeProductOstatka } from "@/lib/inventory-movements";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  OstatkaTableTab,
  StockMovementsTab,
} from "@/components/inventory/InventoryMovementsAndOstatka";
import {
  Package,
  Warehouse,
  AlertTriangle,
  Car,
  ChevronLeft,
  Search,
  Edit,
  Trash2,
  Plus,
  ArrowLeftRight,
  TableProperties,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_app/inventory")({ component: InventoryPage });

function InventoryPage() {
  const t = useT();
  const {
    products: rawProducts,
    incoming,
    sales,
    returns,
    transfers,
    categories,
    branches,
    activeBranch,
    usdRate,
    user,
    vehicleBrands,
    deleteProduct,
    addVehicleBrand,
    updateVehicleBrand,
    deleteVehicleBrand,
  } = useStore();
  const canSeeCostAndExport = canAccessCostAndExport(user);
  const canManageCatalog = !user?.branch;

  const products = useMemo(
    () =>
      activeBranch === "all"
        ? rawProducts
        : rawProducts.map((p) => ({
            ...p,
            quantity: getProductBranchQty(p, activeBranch, branches),
          })),
    [rawProducts, activeBranch, branches],
  );

  const ostatkaRows = useMemo(
    () =>
      summarizeProductOstatka({
        products: rawProducts,
        incoming,
        sales,
        returns,
        transfers,
        activeBranch,
        branches,
        usdRate,
      }),
    [rawProducts, incoming, sales, returns, transfers, activeBranch, branches, usdRate],
  );

  const movementEntries = useMemo(
    () =>
      buildStockMovementEntries({
        products: rawProducts,
        incoming,
        sales,
        returns,
        transfers,
        activeBranch,
        branches,
        usdRate,
      }),
    [rawProducts, incoming, sales, returns, transfers, activeBranch, branches, usdRate],
  );

  const [activeTab, setActiveTab] = useState<"ostatka" | "movements" | "brands">("ostatka");
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const { confirmWithReason, confirmNode } = useConfirm();
  const sel = useSelection();

  // Avto brendlarni boshqarish modal holatlari
  const [manageBrandsOpen, setManageBrandsOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [editingBrand, setEditingBrand] = useState<string | null>(null);
  const [editBrandValue, setEditBrandValue] = useState("");

  const totalUnits = ostatkaRows.reduce((a, r) => a + r.qty, 0);
  const totalBuyVal = ostatkaRows.reduce((a, r) => a + r.buyValue, 0);
  const totalSellVal = ostatkaRows.reduce((a, r) => a + r.sellValue, 0);
  const low = products.filter((p) => p.quantity <= p.minQty).length;

  const brandStats = useMemo(
    () =>
      vehicleBrands.map((b: string) => {
        const items = products.filter(
          (p) =>
            p.vehicle === b ||
            (p.vehicles && p.vehicles.includes(b)) ||
            (p.vehicle && p.vehicle.includes(b)),
        );
        return {
          brand: b,
          count: items.length,
          qty: items.reduce((a, p) => a + p.quantity, 0),
          value: items.reduce(
            (a, p) => a + (canSeeCostAndExport ? p.buyPrice : p.sellPrice) * p.quantity,
            0,
          ),
          low: items.filter((p) => p.quantity <= p.minQty).length,
        };
      }),
    [products, vehicleBrands, canSeeCostAndExport],
  );

  const brandProducts = useMemo(() => {
    if (!selected) return [];
    const s = search.toLowerCase();
    return products
      .filter(
        (p) =>
          p.vehicle === selected ||
          (p.vehicles && p.vehicles.includes(selected)) ||
          (p.vehicle && p.vehicle.includes(selected)),
      )
      .filter((p) => !search || p.name.toLowerCase().includes(s));
  }, [products, selected, search]);

  const pg = usePagination(brandProducts, 50);
  const pageIds = pg.paged.map((p) => p.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => sel.has(id));

  const removeOne = async (id: string, name: string) => {
    const reason = await confirmWithReason({
      title: t("common.delete"),
      description: `"${name}"?`,
      confirmText: t("common.delete"),
    });
    if (reason) {
      deleteProduct(id, reason);
      toast.success(t("toast.deleted"));
    }
  };
  const removeBulk = async () => {
    const reason = await confirmWithReason({
      title: t("common.delete"),
      description: `${sel.count}`,
      confirmText: t("common.delete"),
    });
    if (!reason) return;
    const n = sel.count;
    sel.selected.forEach((id) => deleteProduct(id, reason));
    sel.clear();
    toast.success(t("toast.deletedMany", { n }));
  };

  const handleAddBrand = () => {
    const name = newBrandName.trim();
    if (!name) {
      toast.error("Avto model nomini kiriting!");
      return;
    }
    if (vehicleBrands.includes(name)) {
      toast.error("Ushbu avto model allaqachon mavjud!");
      return;
    }
    addVehicleBrand(name);
    setNewBrandName("");
    toast.success(`"${name}" omborxona modellari ro'yxatiga qo'shildi!`);
  };

  const handleSaveEditBrand = (oldName: string) => {
    const name = editBrandValue.trim();
    if (!name) return;
    if (name !== oldName && vehicleBrands.includes(name)) {
      toast.error("Ushbu avto model allaqachon mavjud!");
      return;
    }
    updateVehicleBrand(oldName, name);
    setEditingBrand(null);
    toast.success("Avto model nomi yangilandi");
  };

  const handleRemoveBrand = async (brandName: string) => {
    const count = products.filter(
      (p) =>
        p.vehicle === brandName ||
        (p.vehicles && p.vehicles.includes(brandName)) ||
        (p.vehicle && p.vehicle.includes(brandName)),
    ).length;
    const desc =
      count > 0
        ? `"${brandName}" avto modeliga ${count} ta tovar biriktirilgan. Rostdan ham o'chirilsinmi?`
        : `"${brandName}" rostdan ham o'chirilsinmi?`;
    const reason = await confirmWithReason({
      title: "Avto modelni o'chirish",
      description: desc,
      confirmText: t("common.delete"),
    });
    if (!reason) return;
    deleteVehicleBrand(brandName, reason);
    toast.success("Avto model o'chirildi");
  };

  if (selected) {
    return (
      <div className="space-y-5">
        {confirmNode}
        <PageHeader
          title={selected}
          subtitle={t("inventory.brandCount", { n: brandProducts.length })}
          actions={
            <Button
              variant="outline"
              onClick={() => {
                setSelected(null);
                setSearch("");
                sel.clear();
              }}
            >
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
            onDelete={removeBulk}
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
                        <Button variant="ghost" size="icon" onClick={() => removeOne(p.id, p.name)}>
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

  return (
    <div className="space-y-5">
      {confirmNode}
      <PageHeader
        title="Omborxona va Ostatka"
        subtitle={
          activeBranch === "all"
            ? "Barcha filiallar kesimida qoldiq, kirim va chiqim nazorati"
            : `Filial: ${activeBranch} · qoldiq va kirim-chiqim harakati`
        }
        actions={
          canManageCatalog ? (
            <Button variant="outline" onClick={() => setManageBrandsOpen(true)}>
              <Car className="h-4 w-4 mr-1.5 text-primary" />
              Avto modellarni boshqarish
            </Button>
          ) : undefined
        }
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label={canSeeCostAndExport ? "Ostatka qiymati (tan narxda)" : "Ostatka qiymati (sotuvda)"}
          value={formatSom(canSeeCostAndExport ? totalBuyVal : totalSellVal)}
          subValue={canSeeCostAndExport ? `Sotuvda: ${formatSom(totalSellVal)}` : undefined}
          icon={Warehouse}
          accent="primary"
        />
        <StatCard
          label="Tovarlar / Jami ostatka"
          value={`${formatNumber(products.length)} xil`}
          subValue={`${formatNumber(totalUnits)} dona qoldiq`}
          icon={Package}
          accent="info"
        />
        <StatCard
          label={t("dashboard.lowCount")}
          value={`${low} ta`}
          icon={AlertTriangle}
          accent="destructive"
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        className="space-y-4"
      >
        <TabsList className="grid w-full max-w-xl grid-cols-3 rounded-xl">
          <TabsTrigger value="ostatka" className="gap-1.5 text-xs sm:text-sm">
            <TableProperties className="h-4 w-4" />
            Ostatka jadvali
          </TabsTrigger>
          <TabsTrigger value="movements" className="gap-1.5 text-xs sm:text-sm">
            <ArrowLeftRight className="h-4 w-4" />
            Kirim-Chiqim
          </TabsTrigger>
          <TabsTrigger value="brands" className="gap-1.5 text-xs sm:text-sm">
            <Car className="h-4 w-4" />
            Avto modellar
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ostatka">
          <OstatkaTableTab
            rows={ostatkaRows}
            categories={categories}
            vehicleBrands={vehicleBrands}
            branches={branches}
            activeBranch={activeBranch}
            canSeeCostAndExport={canSeeCostAndExport}
          />
        </TabsContent>

        <TabsContent value="movements">
          <StockMovementsTab
            entries={movementEntries}
            totalOstatkaQty={totalUnits}
            canSeeCostAndExport={canSeeCostAndExport}
          />
        </TabsContent>

        <TabsContent value="brands">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {brandStats.map((b) => (
              <button
                key={b.brand}
                onClick={() => setSelected(b.brand)}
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
                    {canSeeCostAndExport ? t("inventory.valueLabel") : "Sotuv qiymati:"}{" "}
                  </span>
                  <span className="font-semibold">{formatSom(b.value)}</span>
                </div>
              </button>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Avto modellarni boshqarish modali */}
      <Dialog open={manageBrandsOpen} onOpenChange={setManageBrandsOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Car className="h-5 w-5 text-primary" />
              Avto modellarni boshqarish
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="flex gap-2">
              <Input
                placeholder="Yangi avto model kiritish (Masalan: Shineray T30)..."
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddBrand()}
              />
              <Button onClick={handleAddBrand} className="shrink-0">
                <Plus className="h-4 w-4 mr-1" />
                Qo'shish
              </Button>
            </div>

            <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1">
              {vehicleBrands.map((b) => {
                const count = products.filter(
                  (p) =>
                    p.vehicle === b ||
                    (p.vehicles && p.vehicles.includes(b)) ||
                    (p.vehicle && p.vehicle.includes(b)),
                ).length;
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
                          Saqlash
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingBrand(null)}>
                          Bekor qilish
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
                              {count} ta tovar biriktirilgan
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
                          <Button variant="ghost" size="icon" onClick={() => handleRemoveBrand(b)}>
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
    </div>
  );
}
