import { useEffect, type RefObject } from "react";
import type { Product } from "@/lib/types";

interface UsePosScannerAndShortcutsProps {
  products: Product[];
  addToCart: (product: Product) => void;
  disabled: boolean;
  cartCount: number;
  isFullscreen: boolean;
  setIsFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onOpenDebtDialog: () => void;
  onCheckout: () => void;
}

/** Handles global hardware barcode scanning and POS keyboard shortcuts (F2, F4, F9, Esc). */
export function usePosScannerAndShortcuts({
  products,
  addToCart,
  disabled,
  cartCount,
  isFullscreen,
  setIsFullscreen,
  searchInputRef,
  onOpenDebtDialog,
  onCheckout,
}: UsePosScannerAndShortcutsProps) {
  // Global hardware barcode scanner listener (works even when search input isn't focused)
  useEffect(() => {
    let buffer = "";
    let lastKeyTime = 0;

    const onScannerKey = (e: KeyboardEvent) => {
      if (disabled) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      const now = Date.now();
      if (now - lastKeyTime > 80) buffer = "";
      lastKeyTime = now;

      if (e.key === "Enter") {
        const code = buffer.trim().toLowerCase();
        buffer = "";
        if (code.length >= 4) {
          const match = products.find(
            (p) =>
              (p.barcode && p.barcode.toLowerCase() === code) ||
              (p.sku && p.sku.toLowerCase() === code),
          );
          if (match) {
            e.preventDefault();
            addToCart(match);
          }
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onScannerKey);
    return () => window.removeEventListener("keydown", onScannerKey);
  }, [products, addToCart, disabled]);

  // Global keyboard shortcuts for POS speed
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (disabled) return;
      if (e.key === "F4" && cartCount > 0) {
        e.preventDefault();
        onOpenDebtDialog();
      } else if (e.key === "F9" && cartCount > 0) {
        e.preventDefault();
        onCheckout();
      } else if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cartCount,
    disabled,
    isFullscreen,
    setIsFullscreen,
    searchInputRef,
    onCheckout,
    onOpenDebtDialog,
  ]);
}
