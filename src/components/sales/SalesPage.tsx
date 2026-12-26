import { useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { hasSalesTabPermission } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { CustomerOrder } from "@/lib/types";
import type { SalesTab } from "@/routes/_app.sales";
import { SalesPosView } from "./SalesPosView";
import { SalesHistoryView } from "./SalesHistoryView";
import { SalesOrdersView } from "./SalesOrdersView";

function resolveSalesTab(
  searchTab: unknown,
  searchStr: string | undefined,
  propTab: SalesTab,
): SalesTab {
  const fromStr = searchStr ? new URLSearchParams(searchStr).get("tab") : null;
  const candidate = typeof searchTab === "string" ? searchTab : fromStr;
  if (candidate === "orders" || candidate === "history" || candidate === "pos") {
    return candidate;
  }
  return propTab;
}

export function SalesPage({ tab: propTab = "pos" }: { tab?: SalesTab }) {
  const { tr } = useLocale();
  const navigate = useNavigate();
  const searchTab = useRouterState({
    select: (s) => (s.location.search as { tab?: string } | undefined)?.tab,
  });
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const tab = resolveSalesTab(searchTab, searchStr, propTab);

  const [pendingOrder, setPendingOrder] = useState<CustomerOrder | null>(null);
  const { sales, customerOrders, user, activeStoreId } = useStore();

  const allowedTabs = (["pos", "orders", "history"] as const).filter((t) =>
    hasSalesTabPermission(user, t, activeStoreId),
  );
  if (allowedTabs.length === 0) {
    return (
      <Card className="p-8 text-center rounded-2xl max-w-md mx-auto my-8 space-y-2">
        <ShieldAlert className="h-8 w-8 text-amber-500 mx-auto" />
        <h2 className="font-bold text-base">{tr("Ruxsat berilmagan", "Доступ ограничен")}</h2>
        <p className="text-xs text-muted-foreground">
          {tr(
            "Sizda Kassa yoki Sotuvlar bo'limiga kirish ruxsati yo'q.",
            "У вас нет доступа к кассе или продажам.",
          )}
        </p>
      </Card>
    );
  }
  const effectiveTab: SalesTab = allowedTabs.includes(tab) ? tab : allowedTabs[0];

  if (effectiveTab === "pos") {
    return (
      <SalesPosView loadedOrder={pendingOrder} onClearLoadedOrder={() => setPendingOrder(null)} />
    );
  }

  const todaySalesCount = sales.filter((s) => {
    const saleDate = new Date(s.date).toDateString();
    return saleDate === new Date().toDateString();
  }).length;
  const activeOrdersCount = customerOrders.filter((o) => o.status === "Band qilingan").length;

  const isOrders = effectiveTab === "orders";
  const badgeText = isOrders
    ? activeOrdersCount > 0
      ? `${activeOrdersCount}`
      : undefined
    : todaySalesCount > 0
      ? `+${todaySalesCount}`
      : undefined;

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <span>
              {isOrders
                ? tr("Buyurtmalar (Zakaz)", "Заказы (Бронь)")
                : tr("Sotuvlar tarixi", "История продаж")}
            </span>
            {badgeText && (
              <Badge
                variant="outline"
                className="text-xs bg-primary/5 text-primary border-primary/20"
              >
                {badgeText}
              </Badge>
            )}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isOrders
              ? tr(
                  "Mijoz buyurtmalari va band qilingan tovarlarni kassaga yuklash",
                  "Бронь товаров и быстрая загрузка заказов в кассу",
                )
              : tr(
                  "Amalga oshirilgan sotuvlar, cheklar va batafsil tarix",
                  "Совершённые продажи, чеки и подробная история",
                )}
          </p>
        </div>
      </div>

      {isOrders ? (
        <SalesOrdersView
          canLoadToPos={allowedTabs.includes("pos")}
          onLoadOrderToPos={(ord) => {
            setPendingOrder(ord);
            void navigate({ to: "/sales", search: {} });
          }}
        />
      ) : (
        <SalesHistoryView />
      )}
    </div>
  );
}
