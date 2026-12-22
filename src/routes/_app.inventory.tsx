import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Car,
  Package,
  TableProperties,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { useConfirm, usePagination, useSelection } from "@/lib/ui-hooks";
import { useStore } from "@/lib/store";
import { canAccessCostAndExport, formatNumber, formatSom } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import {
  buildStockMovementEntries,
  matchesVehicleBrand,
  summarizeProductOstatka,
} from "@/lib/inventory-movements";
import {
  OstatkaTableTab,
  StockMovementsTab,
} from "@/components/inventory/InventoryMovementsAndOstatka";
import {
  BrandCardsGrid,
  InventoryBrandProductsView,
  ManageVehicleBrandsDialog,
} from "@/components/inventory/InventoryBrandsAndModal";
import { useT } from "@/lib/i18n";
import { toast } from "sonner";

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
  const [manageBrandsOpen, setManageBrandsOpen] = useState(false);
  const { confirmWithReason, confirmNode } = useConfirm();
  const sel = useSelection();

  const totalUnits = ostatkaRows.reduce((a, r) => a + r.qty, 0);
  const totalBuyVal = ostatkaRows.reduce((a, r) => a + r.buyValue, 0);
  const totalSellVal = ostatkaRows.reduce((a, r) => a + r.sellValue, 0);
  const low = products.filter((p) => p.quantity <= p.minQty).length;

  const brandStats = useMemo(
    () =>
      vehicleBrands.map((b: string) => {
        const items = products.filter((p) => matchesVehicleBrand(p, b));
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
      .filter((p) => matchesVehicleBrand(p, selected))
      .filter((p) => !search || p.name.toLowerCase().includes(s));
  }, [products, selected, search]);

  const pg = usePagination(brandProducts, 50);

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

  const handleRemoveBrand = async (brandName: string) => {
    const count = products.filter((p) => matchesVehicleBrand(p, brandName)).length;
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
      <>
        {confirmNode}
        <InventoryBrandProductsView
          brand={selected}
          brandProducts={brandProducts}
          pg={pg}
          sel={sel}
          search={search}
          setSearch={setSearch}
          onBack={() => {
            setSelected(null);
            setSearch("");
            sel.clear();
          }}
          onRemoveOne={removeOne}
          onRemoveBulk={removeBulk}
          canSeeCostAndExport={canSeeCostAndExport}
          canManageCatalog={canManageCatalog}
          t={t}
        />
      </>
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
          <BrandCardsGrid
            brandStats={brandStats}
            canSeeCostAndExport={canSeeCostAndExport}
            onSelectBrand={setSelected}
            t={t}
          />
        </TabsContent>
      </Tabs>

      <ManageVehicleBrandsDialog
        open={manageBrandsOpen}
        onOpenChange={setManageBrandsOpen}
        vehicleBrands={vehicleBrands}
        products={products}
        onAddBrand={addVehicleBrand}
        onUpdateBrand={updateVehicleBrand}
        onRemoveBrand={handleRemoveBrand}
      />
    </div>
  );
}
