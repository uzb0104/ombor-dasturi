import { useState, useMemo, useCallback, useRef } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale, useT } from "@/lib/i18n";

type ConfirmOpts = {
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
};

export function useConfirm() {
  const t = useT();
  const { tr } = useLocale();
  const [state, setState] = useState<(ConfirmOpts & { open: boolean }) | null>(null);
  const [reason, setReason] = useState("");
  const boolResolver = useRef<((v: boolean) => void) | null>(null);
  const reasonResolver = useRef<((v: string | null) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmOpts = {}) => {
    setReason("");
    setState({ ...opts, requireReason: false, open: true });
    return new Promise<boolean>((res) => {
      boolResolver.current = res;
      reasonResolver.current = null;
    });
  }, []);

  const confirmWithReason = useCallback((opts: ConfirmOpts = {}) => {
    setReason("");
    setState({ ...opts, destructive: opts.destructive ?? true, requireReason: true, open: true });
    return new Promise<string | null>((res) => {
      reasonResolver.current = res;
      boolResolver.current = null;
    });
  }, []);

  const trimmedReason = reason.trim();
  const reasonTooShort = Boolean(state?.requireReason && trimmedReason.length < 3);

  const close = (confirmed: boolean) => {
    if (confirmed && reasonTooShort) return;
    const finalReason = confirmed ? trimmedReason : null;
    boolResolver.current?.(confirmed);
    reasonResolver.current?.(finalReason);
    boolResolver.current = null;
    reasonResolver.current = null;
    setState((s) => (s ? { ...s, open: false } : s));
  };

  const node = (
    <AlertDialog
      open={!!state?.open}
      onOpenChange={(o) => {
        if (!o) close(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{state?.title || t("common.confirmTitle")}</AlertDialogTitle>
          {state?.description && (
            <AlertDialogDescription>{state.description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {state?.requireReason && (
          <div className="space-y-1.5 py-1">
            <Label htmlFor="confirm-delete-reason" className="text-xs font-medium">
              {state.reasonLabel ||
                tr(
                  "O'chirish sababi / izoh (majburiy)",
                  "Причина удаления / примечание (обязательно)",
                )}
            </Label>
            <Input
              id="confirm-delete-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !reasonTooShort) {
                  e.preventDefault();
                  close(true);
                }
              }}
              placeholder={
                state.reasonPlaceholder ||
                tr(
                  "Masalan: Xato kiritilgan / Mijoz bekor qildi...",
                  "Например: ошибочный ввод / отмена клиента...",
                )
              }
              autoFocus
            />
            {trimmedReason.length > 0 && trimmedReason.length < 3 && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                {tr("Kamida 3 ta belgi kiriting", "Введите минимум 3 символа")}
              </p>
            )}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => close(false)}>
            {state?.cancelText || t("common.cancel")}
          </AlertDialogCancel>
          <Button
            type="button"
            variant={state?.destructive ? "destructive" : "default"}
            disabled={reasonTooShort}
            onClick={() => close(true)}
          >
            {state?.confirmText || t("common.confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirm, confirmWithReason, confirmNode: node };
}

export function usePagination<T>(items: T[], pageSize = 50) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize],
  );
  // reset to 1 if filter changes shrink list
  if (page !== safePage) setTimeout(() => setPage(safePage), 0);
  return { paged, page: safePage, setPage, totalPages, totalItems: items.length, pageSize };
}

export function useSelection() {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  const toggleAll = (ids: string[], checked: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (checked) ids.forEach((i) => n.add(i));
      else ids.forEach((i) => n.delete(i));
      return n;
    });
  const clear = () => setSelected(new Set());
  const has = (id: string) => selected.has(id);
  return { selected, toggle, toggleAll, clear, has, count: selected.size };
}

export type SortConfig<T> = {
  key: keyof T | string;
  direction: "ascending" | "descending";
} | null;

export function useSortableData<T>(items: T[], config: SortConfig<T> = null) {
  const [sortConfig, setSortConfig] = useState<SortConfig<T>>(config);

  const sortedItems = useMemo(() => {
    const sortableItems = [...items];
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        let aVal: unknown = a[sortConfig.key as keyof T];
        let bVal: unknown = b[sortConfig.key as keyof T];

        if (typeof sortConfig.key === "string" && sortConfig.key.includes(".")) {
          const parts = sortConfig.key.split(".");
          aVal = parts.reduce(
            (acc, part) => (acc as Record<string, unknown>)?.[part],
            a as unknown,
          );
          bVal = parts.reduce(
            (acc, part) => (acc as Record<string, unknown>)?.[part],
            b as unknown,
          );
        }

        if (aVal === undefined || aVal === null) aVal = "";
        if (bVal === undefined || bVal === null) bVal = "";

        if (typeof aVal === "number" && typeof bVal === "number") {
          return sortConfig.direction === "ascending" ? aVal - bVal : bVal - aVal;
        }

        const aString = String(aVal).toLowerCase();
        const bString = String(bVal).toLowerCase();

        return sortConfig.direction === "ascending"
          ? aString.localeCompare(bString)
          : bString.localeCompare(aString);
      });
    }
    return sortableItems;
  }, [items, sortConfig]);

  const requestSort = (key: keyof T | string) => {
    let direction: "ascending" | "descending" = "ascending";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "ascending") {
      direction = "descending";
    } else if (sortConfig && sortConfig.key === key && sortConfig.direction === "descending") {
      setSortConfig(null);
      return;
    }
    setSortConfig({ key, direction });
  };

  return { items: sortedItems, sortConfig, requestSort };
}
