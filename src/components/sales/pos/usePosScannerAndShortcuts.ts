import { useEffect, type RefObject } from "react";
import type { Product } from "@/lib/types";
import { findProductByScanCode, useHardwareBarcodeScanner } from "@/lib/use-hardware-scanner";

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
  useHardwareBarcodeScanner({
    enabled: !disabled,
    onScan: (code) => {
      const match = findProductByScanCode(products, code);
      if (match) addToCart(match);
    },
  });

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
