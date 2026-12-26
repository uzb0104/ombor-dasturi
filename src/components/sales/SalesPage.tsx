import { useState } from "react";
import { ShoppingBag, History, BookmarkCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { CustomerOrder } from "@/lib/types";
import { SalesPosView } from "./SalesPosView";
import { SalesHistoryView } from "./SalesHistoryView";
import { SalesOrdersView } from "./SalesOrdersView";

export function SalesPage() {
  const { tr } = useLocale();
  const [activeTab, setActiveTab] = useState<"pos" | "orders" | "history">("pos");
  const [pendingOrder, setPendingOrder] = useState<CustomerOrder | null>(null);
  const { sales, customerOrders } = useStore();

  const todaySalesCount = sales.filter((s) => {
    const saleDate = new Date(s.date).toDateString();
    return saleDate === new Date().toDateString();
  }).length;
  const activeOrdersCount = customerOrders.filter((o) => o.status === "Band qilingan").length;

  return (
    <div className="space-y-5 pb-10">
      {/* Page Header with Tabs Switcher */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <span>{tr("Sotuvlar & Kassa (POS)", "Продажи и Касса (POS)")}</span>
            <Badge
              variant="outline"
              className="text-xs bg-primary/5 text-primary border-primary/20"
            >
              POS v3.0
            </Badge>
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {tr(
              "Tezkor kassa savdosi, buyurtmalar rezervi, chek chop etish va sotuvlar tahlili",
              "Быстрая кассовая продажа, бронь заказов, печать чеков и анализ продаж",
            )}
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-1 bg-muted/50 p-1 rounded-xl border border-border/80">
          <button
            type="button"
            onClick={() => setActiveTab("pos")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "pos"
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/50"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ShoppingBag className="h-4 w-4 text-primary" />
            <span>{tr("Kassa / POS", "Касса / POS")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "orders"
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/50"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookmarkCheck className="h-4 w-4 text-amber-500" />
            <span>{tr("Buyurtmalar (Zakaz)", "Заказы (Бронь)")}</span>
            {activeOrdersCount > 0 && (
              <Badge className="h-4 px-1 text-[9px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 border-0">
                {activeOrdersCount}
              </Badge>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "history"
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/50"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <History className="h-4 w-4 text-emerald-500" />
            <span>{tr("Sotuvlar tarixi", "История продаж")}</span>
            {todaySalesCount > 0 && (
              <Badge className="h-4 px-1 text-[9px] font-bold bg-primary/20 text-primary hover:bg-primary/20 border-0">
                +{todaySalesCount}
              </Badge>
            )}
          </button>
        </div>
      </div>

      {/* Main Content View */}
      {activeTab === "pos" && (
        <SalesPosView loadedOrder={pendingOrder} onClearLoadedOrder={() => setPendingOrder(null)} />
      )}
      {activeTab === "orders" && (
        <SalesOrdersView
          onLoadOrderToPos={(ord) => {
            setPendingOrder(ord);
            setActiveTab("pos");
          }}
        />
      )}
      {activeTab === "history" && <SalesHistoryView />}
    </div>
  );
}
