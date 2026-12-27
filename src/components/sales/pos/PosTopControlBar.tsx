import { PauseCircle, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatSom } from "@/lib/constants";
import { tr } from "@/lib/i18n";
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
  activeOrderId?: string | null;
}

interface PosTopControlBarProps {
  heldCarts: HeldCart[];
  onRestoreHeldCart: (hold: HeldCart) => void;
  onRemoveHeldCart: (id: string) => void;
}

export function PosTopControlBar({
  heldCarts,
  onRestoreHeldCart,
  onRemoveHeldCart,
}: PosTopControlBarProps) {
  if (heldCarts.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {heldCarts.map((hold, idx) => {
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
              className="ml-0.5 text-muted-foreground hover:text-destructive cursor-pointer"
              title={tr("O'chirish", "Удалить")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
