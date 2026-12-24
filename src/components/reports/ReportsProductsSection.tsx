import { AlertTriangle, Package, Search, ShoppingCart, TrendingUp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/ui-kit";
import { formatDate, formatSom, formatUsd } from "@/lib/constants";
import { useStore } from "@/lib/store";
import type {
  buildProductBreakdown,
  buildStaleProductsReport,
  computeFinancialSummary,
} from "@/lib/report-analytics";

interface ReportsProductsSectionProps {
  productBreakdown: ReturnType<typeof buildProductBreakdown>;
  filteredProducts: ReturnType<typeof buildProductBreakdown>;
  staleProducts: ReturnType<typeof buildStaleProductsReport>;
  staleDays: number;
  setStaleDays: (d: number) => void;
  summary: ReturnType<typeof computeFinancialSummary>;
  productSearch: string;
  setProductSearch: (v: string) => void;
  canShowProfit: boolean;
  activeRate: number;
}

export function ReportsProductsSection({
  productBreakdown,
  filteredProducts,
  staleProducts,
  staleDays,
  setStaleDays,
  summary,
  productSearch,
  setProductSearch,
  canShowProfit,
  activeRate,
}: ReportsProductsSectionProps) {
  const isAutoStore = useStore((s) => s.businessType) === "auto";
  const totalFrozenCapital = staleProducts.reduce((sum, item) => sum + item.frozenCapital, 0);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          label="Sotilgan xil"
          value={`${productBreakdown.length} xil`}
          icon={Package}
          accent="primary"
        />
        <StatCard
          label="Jami sotilgan miqdor"
          value={`${summary.itemsSold}`}
          icon={ShoppingCart}
          accent="info"
        />
        <StatCard
          label="Tovarlar savdosi"
          value={formatSom(summary.totalSales)}
          subValue={formatUsd(summary.totalSales / activeRate)}
          icon={Wallet}
          accent="primary"
        />
        {canShowProfit && (
          <StatCard
            label="Yalpi foyda"
            value={formatSom(summary.totalProfit)}
            subValue={`Marja: ${summary.marginPct.toFixed(1)}%`}
            icon={TrendingUp}
            accent="success"
          />
        )}
      </div>

      <Card className="rounded-2xl card-elevated border-border/60 overflow-hidden">
        <CardHeader className="pb-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            Sotilgan tovarlar tahlili ({filteredProducts.length} xil)
          </CardTitle>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Tovar nomi bo'yicha qidirish..."
              className="pl-8 h-8 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/70 backdrop-blur sticky top-0 z-10 text-xs text-muted-foreground uppercase border-b border-border/60">
                <tr>
                  <th className="p-3 w-12 text-center">№</th>
                  <th className="p-3">Tovar</th>
                  <th className="p-3 text-center">Soni</th>
                  <th className="p-3 text-right">Sotuv summasi</th>
                  {canShowProfit && <th className="p-3 text-right">Sof foyda / Marja</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canShowProfit ? 5 : 4}
                      className="p-6 text-center text-muted-foreground"
                    >
                      Ma&apos;lumotlar yo&apos;q
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product, idx) => (
                    <tr key={product.productId} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3 text-center text-xs text-muted-foreground font-mono">
                        {idx + 1}
                      </td>
                      <td className="p-3 font-medium text-xs">
                        <div>{product.name}</div>
                        {isAutoStore && product.vehicle && (
                          <div className="text-[10px] text-muted-foreground">{product.vehicle}</div>
                        )}
                      </td>
                      <td className="p-3 text-center tabular-nums font-semibold text-xs">
                        {product.totalQty} {product.unit}
                      </td>
                      <td className="p-3 text-right tabular-nums text-xs font-medium">
                        <div>{formatSom(product.totalRevenue)}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {formatUsd(product.totalRevenue / activeRate)}
                        </div>
                      </td>
                      {canShowProfit && (
                        <td className="p-3 text-right text-xs tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          <div>+{formatSom(product.totalProfit)}</div>
                          <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-normal">
                            Marja: {product.marginPct.toFixed(1)}%
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl card-elevated border-border/60 overflow-hidden">
        <CardHeader className="pb-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="space-y-0.5">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Yotib qolgan (Nelikvid) tovarlar ({staleProducts.length} xil)
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              So&apos;nggi {staleDays} kunda sotilmagan ombor qoldig&apos;i
              {canShowProfit && totalFrozenCapital > 0
                ? ` · Muzlagan mablag': ${formatSom(totalFrozenCapital)}`
                : ""}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/50 border border-border/60 shrink-0">
            {[14, 30, 60, 90].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setStaleDays(days)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  staleDays === days
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {days} kun
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/70 backdrop-blur sticky top-0 z-10 text-xs text-muted-foreground uppercase border-b border-border/60">
                <tr>
                  <th className="p-3 w-12 text-center">№</th>
                  <th className="p-3">Tovar</th>
                  <th className="p-3 text-right">Qoldiq</th>
                  <th className="p-3 text-center">Oxirgi sotuv</th>
                  {canShowProfit && <th className="p-3 text-right">Muzlagan qiymat</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {staleProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canShowProfit ? 5 : 4}
                      className="p-6 text-center text-muted-foreground text-xs"
                    >
                      Ajoyib! So&apos;nggi {staleDays} kunda harakatsiz qolib ketgan tovar
                      yo&apos;q.
                    </td>
                  </tr>
                ) : (
                  staleProducts.map((item, idx) => (
                    <tr key={item.productId} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3 text-center text-xs text-muted-foreground font-mono">
                        {idx + 1}
                      </td>
                      <td className="p-3 text-xs">
                        <div className="font-medium">{item.name}</div>
                        {item.category && (
                          <div className="text-[10px] text-muted-foreground">{item.category}</div>
                        )}
                      </td>
                      <td className="p-3 text-right tabular-nums text-xs font-semibold">
                        {item.stockQty} {item.unit}
                      </td>
                      <td className="p-3 text-center text-xs">
                        {item.daysSinceLastSale === null ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400"
                          >
                            Hech sotilmagan
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">
                            {item.daysSinceLastSale} kun oldin ({formatDate(item.lastSaleDate!)})
                          </span>
                        )}
                      </td>
                      {canShowProfit && (
                        <td className="p-3 text-right tabular-nums text-xs font-bold text-amber-600 dark:text-amber-400">
                          {formatSom(item.frozenCapital)}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
