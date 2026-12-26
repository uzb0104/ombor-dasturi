import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatSom, formatUnit, getProductUnit } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { Plus } from "lucide-react";

interface ProductImagePreviewDialogProps {
  product: Product | null;
  onOpenChange: (open: boolean) => void;
  sellPrice?: number;
  onAddToCart?: (product: Product) => void;
}

/** Shared lightbox dialog to inspect a product photo at full scale without clipping. */
export function ProductImagePreviewDialog({
  product,
  onOpenChange,
  sellPrice,
  onAddToCart,
}: ProductImagePreviewDialogProps) {
  const { isRu, tr } = useLocale();
  if (!product) return null;

  const isOutOfStock = product.quantity <= 0;

  return (
    <Dialog open={Boolean(product)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-base font-bold truncate pr-6">{product.name}</DialogTitle>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {product.category && (
              <Badge variant="secondary" className="text-[11px]">
                {product.category}
              </Badge>
            )}
            {product.vehicle && (
              <Badge variant="outline" className="text-[11px]">
                {product.vehicle}
              </Badge>
            )}
            <Badge variant={isOutOfStock ? "destructive" : "outline"} className="text-[11px]">
              {tr("Qoldiq:", "Остаток:")} {product.quantity}{" "}
              {formatUnit(getProductUnit(product), isRu)}
            </Badge>
            {sellPrice != null && sellPrice > 0 && (
              <Badge className="text-[11px] bg-primary/15 text-primary border-0 hover:bg-primary/15">
                {formatSom(sellPrice)}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {product.image && (
          <div className="rounded-xl overflow-hidden border bg-muted/20 flex items-center justify-center max-h-[70dvh] p-2">
            <img
              src={product.image}
              alt={product.name}
              className="max-h-[66dvh] w-auto object-contain rounded-lg"
            />
          </div>
        )}

        {onAddToCart && (
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              {tr("Yopish", "Закрыть")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isOutOfStock}
              onClick={() => {
                onAddToCart(product);
                onOpenChange(false);
              }}
            >
              <Plus className="h-4 w-4 mr-1" />
              {tr("Savatga qo'shish", "В корзину")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
