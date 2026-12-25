import { Maximize2, Minimize2, PauseCircle, Receipt, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatSom } from "@/lib/constants";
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
              <strong className="text-foreground">Tez tugmalar:</strong>{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F2</kbd> Qidiruv
              {" · "}
              <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F4</kbd> Qarz
              {" · "}
              <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">F9</kbd> Sotish
            </span>
            <span className="sm:hidden font-medium text-foreground">Tezkor kassa</span>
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
                    #{idx + 1} ({hold.items.length} ta · {formatSom(holdTotal)})
                  </span>
                  <Badge variant="outline" className="text-[9px] px-1 py-0 border-primary/30">
                    {hold.createdAt}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveHeldCart(hold.id)}
                  className="ml-0.5 text-muted-foreground hover:text-destructive"
                  title="O'chirish"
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
          <span className="text-muted-foreground">Bugun:</span>
          <strong className="text-emerald-700 dark:text-emerald-300 tabular-nums">
            {todayStats.count} ta · {formatSom(todayStats.total)}
          </strong>
        </div>

        {latestReceiptTarget && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenLastReceipt(latestReceiptTarget)}
            className="h-8 px-2.5 text-xs gap-1.5"
            title="Oxirgi chekni ko'rish / chop etish"
          >
            <Receipt className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">Oxirgi chek</span>
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onToggleSound}
          className="h-8 px-2.5 text-xs gap-1.5"
          title="Shtrix-kod skaner ovozi"
        >
          {soundEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
          )}
          <span className="hidden sm:inline">{soundEnabled ? "Ovoz yoniq" : "Ovoz o'chiq"}</span>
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
                <span>Chiqish</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>To&apos;liq ekran</span>
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
