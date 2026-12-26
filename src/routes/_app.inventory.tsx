import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeftRight, Package, TableProperties, Warehouse } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { useStore } from "@/lib/store";
import { canAccessCostAndExport, formatNumber, formatSom } from "@/lib/constants";
import { getProductBranchQty } from "@/lib/branch-stock";
import { buildStockMovementEntries, summarizeProductOstatka } from "@/lib/inventory-movements";
import {
  OstatkaTableTab,
  StockMovementsTab,
} from "@/components/inventory/InventoryMovementsAndOstatka";
import { useLocale, useT } from "@/lib/i18n";

export const Route = createFileRoute("/_app/inventory")({ component: InventoryPage });

function InventoryPage() {
  const t = useT();
  const { tr } = useLocale();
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
  } = useStore();
  const canSeeCostAndExport = canAccessCostAndExport(user);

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

  const [activeTab, setActiveTab] = useState<"ostatka" | "movements">("ostatka");

  const totalUnits = ostatkaRows.reduce((a, r) => a + r.qty, 0);
  const totalBuyVal = ostatkaRows.reduce((a, r) => a + r.buyValue, 0);
  const totalSellVal = ostatkaRows.reduce((a, r) => a + r.sellValue, 0);
  const low = products.filter((p) => p.quantity <= p.minQty).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={tr("Omborxona va Ostatka", "Склад и Остатки")}
        subtitle={
          activeBranch === "all"
            ? tr(
                "Barcha filiallar kesimida qoldiq, kirim va chiqim nazorati",
                "Контроль остатков, приходов и расходов по всем филиалам",
              )
            : `${tr("Filial:", "Филиал:")} ${activeBranch} · ${tr("qoldiq va kirim-chiqim harakati", "остатки и движение товаров")}`
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label={
            canSeeCostAndExport
              ? tr("Ostatka qiymati (tan narxda)", "Стоимость остатков (по закупу)")
              : tr("Ostatka qiymati (sotuvda)", "Стоимость остатков (по продаже)")
          }
          value={formatSom(canSeeCostAndExport ? totalBuyVal : totalSellVal)}
          subValue={
            canSeeCostAndExport
              ? `${tr("Sotuvda:", "По продаже:")} ${formatSom(totalSellVal)}`
              : undefined
          }
          icon={Warehouse}
          accent="primary"
        />
        <StatCard
          label={tr("Tovarlar / Jami ostatka", "Товары / Общий остаток")}
          value={`${formatNumber(products.length)} ${tr("xil", "поз.")}`}
          subValue={`${formatNumber(totalUnits)} ${tr("dona qoldiq", "шт. на складе")}`}
          icon={Package}
          accent="info"
        />
        <StatCard
          label={t("dashboard.lowCount")}
          value={`${low} ${tr("ta", "шт.")}`}
          icon={AlertTriangle}
          accent="destructive"
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        className="space-y-4"
      >
        <TabsList className="grid w-full max-w-md grid-cols-2 rounded-xl">
          <TabsTrigger value="ostatka" className="gap-1.5 text-xs sm:text-sm">
            <TableProperties className="h-4 w-4" />
            {tr("Ostatka jadvali", "Таблица остатков")}
          </TabsTrigger>
          <TabsTrigger value="movements" className="gap-1.5 text-xs sm:text-sm">
            <ArrowLeftRight className="h-4 w-4" />
            {tr("Kirim-Chiqim", "Приход-Расход")}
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
      </Tabs>
    </div>
  );
}
