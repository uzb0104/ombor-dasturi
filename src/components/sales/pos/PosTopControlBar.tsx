import { Maximize2, Minimize2, PauseCircle, Receipt, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatSom } from "@/lib/constants";
import { tr } from "@/lib/i18n";
import { isMobileApp } from "@/lib/app-mode";
import type { Sale } from "@/lib/types";
import type { CartItem } from "../SalesPosView";

export interface HeldCart {
  id: string;
  createdAt: string;
  items: CartItem[];
  customerId: string;
  discountMode: "som" | "pct";
  discountInput: number;
  paymentType: "Naqd" | "Karta" | "O'tkazma" | "Aralash";
  cashPaid?: number;
  priceTier?: "retail" | "wholesale";
}

interface PosTopControlBarProps {
  heldCarts: HeldCart[];
  onRestoreHeldCart: (hold: HeldCart) => void;
  onRemoveHeldCart: (id: string) => void;
  todayStats: { count: number; total: number; latest: Sale | null };
  lastSale: Sale | null;
  onOpenLastReceipt: (sale: Sale) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function PosTopControlBar({
  heldCarts,
  onRestoreHeldCart,
  onRemoveHeldCart,
  todayStats,
  lastSale,
  onOpenLastReceipt,
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
}: PosTopControlBarProps) {
  const latestReceiptTarget = lastSale || todayStats.latest;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-card/70 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {heldCarts.length === 0 ? (
          <span className="text-xs text-muted-foreground">
            <span className="hidden sm:inline">
              <strong className="text-foreground">{tr("Tez tugmalar:", "Горячие клавиши:")}</strong>{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F2</kbd>{" "}
              {tr("Qidiruv", "Поиск")}
              {" · "}
              <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F4</kbd>{" "}
              {tr("Qarz", "Долг")}
              {" · "}
              <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F9</kbd>{" "}
              {tr("Sotish", "Продать")}
            </span>
            <span className="sm:hidden font-medium text-foreground">
              {tr("Tezkor kassa", "Быстрая касса")}
            </span>
          </span>
        ) : (
          heldCarts.map((hold, idx) => {
            const holdTotal = hold.items.reduce((s, it) => s + it.qty * it.price, 0);
            return (
              <div
                key={hold.id}
                className="inline-flex items-center gap-1 rounded-xl border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onRestoreHeldCart(hold)}
                  className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline cursor-pointer"
                >
                  <PauseCircle className="h-3.5 w-3.5" />
                  <span>
                    #{idx + 1} ({hold.items.length} {tr("ta", "поз.")} · {formatSom(holdTotal)})
                  </span>
                  <Badge variant="outline" className="text-[9px] px-1 py-0 border-primary/30">
                    {hold.createdAt}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveHeldCart(hold.id)}
                  className="ml-0.5 text-muted-foreground hover:text-destructive"
                  title={tr("O'chirish", "Удалить")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
        <div className="hidden md:flex items-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-xs">
          <span className="text-muted-foreground">{tr("Bugun:", "Сегодня:")}</span>
          <strong className="text-emerald-700 dark:text-emerald-300 tabular-nums">
            {todayStats.count} {tr("ta", "чек.")} · {formatSom(todayStats.total)}
          </strong>
        </div>

        {latestReceiptTarget && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenLastReceipt(latestReceiptTarget)}
            className="h-8 px-2.5 text-xs gap-1.5"
            title={tr("Oxirgi chekni ko'rish / chop etish", "Просмотр / печать последнего чека")}
          >
            <Receipt className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">{tr("Oxirgi chek", "Последний чек")}</span>
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onToggleSound}
          className="h-8 px-2.5 text-xs gap-1.5"
          title={tr("Shtrix-kod skaner ovozi", "Звук сканера штрих-кода")}
        >
          {soundEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
          )}
          <span className="hidden sm:inline">
            {soundEnabled ? tr("Ovoz yoniq", "Звук вкл.") : tr("Ovoz o'chiq", "Звук выкл.")}
          </span>
        </Button>

        {!isMobileApp() && (
          <Button
            type="button"
            variant={isFullscreen ? "default" : "outline"}
            size="sm"
            onClick={onToggleFullscreen}
            className="h-8 px-2.5 text-xs gap-1.5"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{tr("Chiqish", "Выход")}</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>{tr("To'liq ekran", "Полный экран")}</span>
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
