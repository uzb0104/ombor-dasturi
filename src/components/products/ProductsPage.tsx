import React, { useEffect, useState, useMemo, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui-kit";
import { useConfirm, useSelection, useSortableData } from "@/lib/ui-hooks";
import { exportToCSV, exportToExcel } from "@/lib/export";
import { useStore } from "@/lib/store";
import { getProductBranchQty, normalizeBranchStock } from "@/lib/branch-stock";
import { productsApi } from "@/lib/api";
import { findProductByScanCode, useHardwareBarcodeScanner } from "@/lib/use-hardware-scanner";
import { formatSom, formatUnit, canAccessCostAndExport, getProductUnit } from "@/lib/constants";
import { Plus, Download, ShoppingCart } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n";
import { ProductImportDialog } from "@/components/ProductImportDialog";
import type { Product } from "@/lib/types";
import { toast } from "sonner";
import { ProductFormDialog } from "./ProductFormDialog";
import { ProductsTable } from "./ProductsTable";
import { ScannedProductDialog } from "./ScannedProductDialog";

function matchProductSearch(p: Product, query: string, includeBuyPrice = true): boolean {
  if (!query || !query.trim()) return true;
  const q = query.toLowerCase().trim();
  const searchables: (string | number | undefined | null)[] = [
    p.name,
    p.barcode,
    p.sku,
    p.category,
    p.vehicle,
    ...(p.vehicles || []),
    p.description,
    p.attributes?.unitBrand,
    p.attributes?.amperage,
    p.attributes?.voltage,
    p.attributes?.tireSize,
    p.attributes?.tireSeason,
    includeBuyPrice && p.buyPrice != null ? String(p.buyPrice) : undefined,
    p.sellPrice != null ? String(p.sellPrice) : undefined,
  ];
  return searchables.some((val) => val != null && String(val).toLowerCase().includes(q));
}

export function ProductsPage() {
  const t = useT();
  const { isRu, tr } = useLocale();
  const {
    products: rawProducts,
    branches,
    activeBranch,
    user,
    categories,
    vehicleBrands,
    businessType,
    addProduct,
    deleteProduct,
    usdRate,
  } = useStore();
  const isAutoStore = businessType === "auto";
  const canManageCatalog = !user?.branch;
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
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [veh, setVeh] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);

  const handleBarcodeScan = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      let matched = findProductByScanCode(products, code);
      if (!matched) {
        try {
          const res = await productsApi.getPage({ page: 1, limit: 15, search: code });
          const fromServer = findProductByScanCode(res.items, code);
          if (fromServer) {
            matched =
              activeBranch === "all"
                ? fromServer
                : {
                    ...fromServer,
                    quantity: getProductBranchQty(fromServer, activeBranch, branches),
                  };
          }
        } catch {
          // Ignore server fallback errors when offline
        }
      }

      if (matched) {
        setSearch(code);
        setScannedProduct(matched);
      } else {
        setSearch(code);
        toast.error(
          tr(
            `Shtrix-kod bo'yicha tovar topilmadi: ${code}`,
            `Товар по штрих-коду не найден: ${code}`,
          ),
        );
      }
    },
    [products, activeBranch, branches, tr],
  );

  useHardwareBarcodeScanner({
    enabled: !dialogOpen,
    onScan: (code) => {
      void handleBarcodeScan(code);
    },
  });

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
    [categories],
  );

  const { confirmWithReason, confirmNode } = useConfirm();
  const sel = useSelection();

  const totalBuyCost = useMemo(
    () => products.reduce((acc, p) => acc + (p.buyPrice || 0) * (p.quantity || 0), 0),
    [products],
  );

  const [serverPage, setServerPage] = useState(1);
  const [serverPages, setServerPages] = useState(1);
  const [serverTotal, setServerTotal] = useState(0);
  const [pageItems, setPageItems] = useState<Product[]>([]);
  const pageSize = 50;
  const serverVehicle = veh === "all" ? "" : veh;

  useEffect(() => {
    let active = true;
    productsApi
      .getPage({
        page: serverPage,
        limit: pageSize,
        search,
        category: cat === "all" ? "" : cat,
        vehicle: serverVehicle,
      })
      .then((result) => {
        if (!active) return;
        const items =
          activeBranch === "all"
            ? result.items
            : result.items.map((p) => ({
                ...p,
                quantity: getProductBranchQty(p, activeBranch, branches),
              }));
        setServerPages(result.pages);
        setServerTotal(result.total);
        setPageItems(items);
      })
      .catch(() => {
        if (!active) return;
        const filtered = products.filter((p) => {
          const matchCat = cat === "all" || p.category === cat;
          const matchVeh =
            serverVehicle === "" ||
            p.vehicle === serverVehicle ||
            (p.vehicles && p.vehicles.includes(serverVehicle)) ||
            (p.vehicle && p.vehicle.includes(serverVehicle));
          const matchSearch = matchProductSearch(p, search, canSeeCostAndExport);
          return matchCat && matchVeh && matchSearch;
        });
        const total = filtered.length;
        const pages = Math.ceil(total / pageSize) || 1;
        const start = (serverPage - 1) * pageSize;
        setServerPages(pages);
        setServerTotal(total);
        setPageItems(filtered.slice(start, start + pageSize));
      });
    return () => {
      active = false;
    };
  }, [
    products,
    activeBranch,
    branches,
    serverPage,
    search,
    cat,
    serverVehicle,
    canSeeCostAndExport,
  ]);

  useEffect(() => {
    setServerPage(1);
  }, [search, cat, serverVehicle]);

  const allFilteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = cat === "all" || p.category === cat;
      const matchVeh =
        serverVehicle === "" ||
        p.vehicle === serverVehicle ||
        (p.vehicles && p.vehicles.includes(serverVehicle)) ||
        (p.vehicle && p.vehicle.includes(serverVehicle));
      const matchSearch = matchProductSearch(p, search, canSeeCostAndExport);
      return matchCat && matchVeh && matchSearch;
    });
  }, [products, cat, serverVehicle, search, canSeeCostAndExport]);

  const { items: sortedProducts, sortConfig, requestSort } = useSortableData(pageItems);

  const pg = {
    paged: sortedProducts,
    page: serverPage,
    setPage: setServerPage,
    totalPages: serverPages,
    totalItems: serverTotal,
    pageSize,
  };

  const allFilteredIds = useMemo(() => allFilteredProducts.map((p) => p.id), [allFilteredProducts]);
  const allChecked = allFilteredIds.length > 0 && allFilteredIds.every((id) => sel.has(id));

  const startEdit = (id: string) => {
    setEditingId(id);
    setDialogOpen(true);
  };

  const openNew = () => {
    setEditingId(null);
    setDialogOpen(true);
  };

  const removeOne = async (id: string, name: string) => {
    const reason = await confirmWithReason({
      title: t("products.deleteTitle"),
      description: t("products.deleteDesc", { name }),
      confirmText: t("common.delete"),
    });
    if (!reason) return;
    const snap = products.find((p) => p.id === id);
    deleteProduct(id, reason);
    toast.success(`${t("toast.deleted")}: ${name}`, {
      action: snap ? { label: t("common.undo"), onClick: () => addProduct(snap) } : undefined,
    });
  };

  const removeBulk = async () => {
    const reason = await confirmWithReason({
      title: t("common.bulkDelete"),
      description: t("products.bulkDeleteDesc", { n: sel.count }),
      confirmText: t("common.delete"),
    });
    if (!reason) return;
    const snaps = products.filter((p) => sel.has(p.id));
    const names = snaps.map((p) => p.name);
    snaps.forEach((p) => deleteProduct(p.id, reason));
    sel.clear();
    toast.success(t("toast.deletedMany", { n: snaps.length }), {
      description: names.slice(0, 3).join(", ") + (names.length > 3 ? "..." : ""),
      action: {
        label: t("common.undo"),
        onClick: () => snaps.forEach((p) => addProduct(p)),
      },
    });
  };

  const productExportHeaders = isAutoStore
    ? [
        { label: "ID", key: "id" },
        { label: tr("Nomi", "Название"), key: "name" },
        { label: tr("Kategoriya", "Категория"), key: "category" },
        { label: tr("Mashina rusumi", "Марка авто"), key: "vehicle" },
        { label: tr("Sotib olish narxi", "Закупочная цена"), key: "buyPrice" },
        { label: tr("Soni", "Количество"), key: "quantity" },
        { label: tr("Min qoldiq", "Мин. остаток"), key: "minQty" },
      ]
    : [
        { label: "ID", key: "id" },
        { label: tr("Nomi", "Название"), key: "name" },
        { label: tr("Kategoriya", "Категория"), key: "category" },
        { label: tr("Birlik", "Единица"), key: "unit" },
        { label: tr("Sotib olish narxi", "Закупочная цена"), key: "buyPrice" },
        { label: tr("Soni", "Количество"), key: "quantity" },
        { label: tr("Min qoldiq", "Мин. остаток"), key: "minQty" },
      ];

  const productExportRows = useMemo(
    () =>
      allFilteredProducts.map((p) => ({
        ...p,
        unit: formatUnit(getProductUnit(p), isRu),
      })),
    [allFilteredProducts, isRu],
  );

  const handleExportCSV = () => {
    exportToCSV(
      productExportRows as unknown as Record<string, unknown>[],
      productExportHeaders,
      `${tr("mahsulotlar", "tovary")}_${new Date().toISOString().slice(0, 10)}.csv`,
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      productExportRows as unknown as Record<string, unknown>[],
      productExportHeaders,
      tr("Mahsulotlar Ro'yxati", "Список товаров"),
      `${tr("mahsulotlar", "tovary")}_${new Date().toISOString().slice(0, 10)}.xls`,
    );
  };

  const baseSubtitle =
    businessType === "construction"
      ? tr(
          "Qurilish mollari katalogi, o'lchov birliklari va narxlari",
          "Каталог стройматериалов, единицы измерения и цены",
        )
      : businessType === "general"
        ? tr("Do'kon mahsulotlari katalogi va narxlari", "Каталог товаров магазина и цены")
        : t("products.subtitle");

  return (
    <div className="space-y-5 animate-fade-in">
      {confirmNode}

      <PageHeader
        showBack={false}
        title={t("products.title")}
        subtitle={
          activeBranch === "all"
            ? baseSubtitle
            : `${baseSubtitle} · ${tr("Filial:", "Филиал:")} ${activeBranch} (${tr("narxlar Bosh do'kondan", "цены из головного магазина")})`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageCatalog && <ProductImportDialog />}
            {canSeeCostAndExport && (
              <>
                <Button variant="outline" size="sm" onClick={handleExportCSV}>
                  <Download className="h-4 w-4 mr-1" />
                  CSV
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportExcel}>
                  <Download className="h-4 w-4 mr-1" />
                  Excel
                </Button>
              </>
            )}
            {canManageCatalog && (
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4 mr-1" />
                {t("products.new")}
              </Button>
            )}
          </div>
        }
      />

      {/* Warehouse Total Buy Cost Card (Head Admin only) */}
      {canSeeCostAndExport && (
        <Card className="p-5 rounded-2xl border bg-gradient-to-br from-amber-500/5 to-orange-500/5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <ShoppingCart className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">
                  {tr(
                    "Omborning umumiy qiymati (sotib olish narxi)",
                    "Общая стоимость склада (по закупочной цене)",
                  )}
                </div>
                <div className="text-2xl font-bold tracking-tight text-foreground">
                  {formatSom(totalBuyCost)}
                </div>
                {usdRate > 0 && (
                  <div className="text-sm text-amber-600 dark:text-amber-400 font-mono font-semibold mt-0.5">
                    ≈ $
                    {(totalBuyCost / usdRate).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    USD
                  </div>
                )}
              </div>
            </div>
            <div className="text-right hidden sm:block">
              <div className="text-xs text-muted-foreground">
                {tr("Jami tovarlar", "Всего товаров")}
              </div>
              <div className="text-2xl font-bold text-foreground">
                {serverTotal || products.length}
              </div>
              <div className="text-xs text-muted-foreground">{tr("ta mahsulot", "позиций")}</div>
            </div>
          </div>
        </Card>
      )}

      {/* Table */}
      <ProductsTable
        search={search}
        setSearch={setSearch}
        veh={veh}
        setVeh={setVeh}
        cat={cat}
        setCat={setCat}
        vehicleBrands={vehicleBrands}
        sortedCategories={sortedCategories}
        sel={sel}
        allChecked={allChecked}
        allFilteredIds={allFilteredIds}
        sortConfig={sortConfig}
        requestSort={requestSort}
        pg={pg}
        usdRate={usdRate}
        canManage={canManageCatalog}
        canSeeCost={canSeeCostAndExport}
        t={t}
        onEdit={startEdit}
        onDelete={removeOne}
        onBulkDelete={removeBulk}
        onBarcodeEnter={(code) => {
          void handleBarcodeScan(code);
        }}
      />

      <ScannedProductDialog
        product={scannedProduct}
        onOpenChange={(open) => {
          if (!open) setScannedProduct(null);
        }}
        usdRate={usdRate}
        isAutoStore={isAutoStore}
        canSeeCost={canSeeCostAndExport}
        canEdit={canManageCatalog}
        onEdit={startEdit}
        branches={branches}
        activeBranch={activeBranch}
        branchMap={
          scannedProduct
            ? normalizeBranchStock(
                rawProducts.find((r) => r.id === scannedProduct.id) || scannedProduct,
                branches,
              )
            : undefined
        }
      />

      {/* Form Dialog */}
      <ProductFormDialog
        open={dialogOpen}
        onOpenChange={(v) => {
          setDialogOpen(v);
          if (!v) setEditingId(null);
        }}
        editingId={editingId}
        editingProduct={rawProducts.find((p) => p.id === editingId) || null}
        categories={categories}
        vehicleBrands={vehicleBrands}
        products={rawProducts}
        usdRate={usdRate}
        onSaved={() => {
          setDialogOpen(false);
          setEditingId(null);
        }}
      />
    </div>
  );
}
