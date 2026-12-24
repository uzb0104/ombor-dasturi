import { useEffect, useRef } from "react";
import type { Product } from "./types";

interface UseHardwareBarcodeScannerOptions {
  /** Whether the global hardware scanner listener is active. */
  enabled?: boolean;
  /** Callback invoked when a complete barcode/SKU scan ends with Enter. */
  onScan: (code: string) => void;
  /** Minimum character count to treat a rapid key burst as a barcode scan. */
  minLength?: number;
  /** Max allowed interval in ms between consecutive scanner keystrokes. */
  maxInterKeyMs?: number;
}

/** Finds a product matching an exact barcode first, then SKU (case-insensitive). */
export function findProductByScanCode<T extends Pick<Product, "barcode" | "sku">>(
  products: readonly T[],
  rawCode: string,
): T | null {
  const code = rawCode.trim().toLowerCase();
  if (!code) return null;

  const byBarcode = products.find((p) => p.barcode && p.barcode.trim().toLowerCase() === code);
  if (byBarcode) return byBarcode;

  return products.find((p) => p.sku && p.sku.trim().toLowerCase() === code) || null;
}

/**
 * Listens globally for USB/Bluetooth hardware barcode scanner bursts when focus
 * is not inside an editable input, textarea, or select element.
 */
export function useHardwareBarcodeScanner({
  enabled = true,
  onScan,
  minLength = 4,
  maxInterKeyMs = 80,
}: UseHardwareBarcodeScannerOptions) {
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) return;

    let buffer = "";
    let lastKeyTime = 0;

    const onScannerKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTime > maxInterKeyMs) buffer = "";
      lastKeyTime = now;

      if (e.key === "Enter") {
        const code = buffer.trim();
        buffer = "";
        if (code.length >= minLength) {
          e.preventDefault();
          onScanRef.current(code);
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onScannerKey);
    return () => window.removeEventListener("keydown", onScannerKey);
  }, [enabled, minLength, maxInterKeyMs]);
}
