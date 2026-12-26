import { Card, CardContent } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import type { SortConfig } from "@/lib/ui-hooks";

export function StatCard({
  label,
  value,
  icon: Icon,
  accent = "primary",
  hint,
  subValue,
  onClick,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  accent?: "primary" | "success" | "warning" | "destructive" | "info";
  hint?: string;
  subValue?: string;
  onClick?: () => void;
}) {
  const t = useT();
  const accentBg = {
    primary: "bg-primary/15 text-primary",
    success: "bg-success/15 text-emerald-600 dark:text-emerald-400",
    warning: "bg-warning/20 text-amber-700 dark:text-amber-300",
    destructive: "bg-destructive/15 text-red-600 dark:text-red-400",
    info: "bg-info/15 text-sky-600 dark:text-sky-400",
  }[accent];
  const displayHint = subValue || hint;
  return (
    <Card
      className={`card-elevated rounded-2xl border-border/60 overflow-hidden ${onClick ? "cursor-pointer hover:border-primary/40 hover:shadow-md transition" : ""}`}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      <CardContent className="p-3 sm:p-3.5">
        {/* Yuqori qism: Nom va ixcham ikonka */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground uppercase tracking-wider truncate">
            {label}
          </div>
          <div
            className={`grid h-6 w-6 sm:h-7 sm:w-7 place-items-center rounded-md sm:rounded-lg shrink-0 ${accentBg}`}
          >
            <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </div>
        </div>

        {/* Qiymat: butun kartochka kengligida, to'g'ri va sig'adigan hajmda */}
        <div className="mt-1.5 space-y-0.5">
          <div
            className="text-sm sm:text-base font-bold tracking-tight tabular-nums text-foreground truncate"
            title={value}
          >
            {value}
          </div>
          {displayHint && (
            <div
              className="text-[10px] sm:text-[11px] text-muted-foreground truncate"
              title={displayHint}
            >
              {displayHint}
            </div>
          )}
          {onClick && (
            <div className="text-[10px] text-primary pt-0.5 font-medium flex items-center gap-0.5 hover:underline">
              {t("common.detailsArrow")}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  showBack = true,
  onBack,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
}) {
  const t = useT();
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (typeof window !== "undefined") {
      window.history.back();
    }
  };

  return (
    <div className="flex items-start sm:items-end justify-between flex-wrap gap-2.5 sm:gap-3 mb-4 sm:mb-5">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {showBack && (
          <Button
            variant="outline"
            size="icon"
            onClick={handleBack}
            className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl shrink-0 hover:bg-accent hover:text-primary transition shadow-sm"
            title={t("common.back")}
          >
            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
        )}
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight leading-tight break-words">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 break-words">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ qty, min }: { qty: number; min: number }) {
  const t = useT();
  let label = t("status.ok"),
    cls = "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
  if (qty === 0) {
    label = t("status.out");
    cls = "bg-muted text-muted-foreground border-border";
  } else if (qty <= min) {
    label = t("status.low");
    cls = "bg-destructive/15 text-red-600 dark:text-red-300 border-destructive/30";
  } else if (qty <= min * 2) {
    label = t("status.medium");
    cls = "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {label}
    </span>
  );
}

export function PaginationBar({
  page,
  setPage,
  totalPages,
  totalItems,
  pageSize,
}: {
  page: number;
  setPage: (n: number) => void;
  totalPages: number;
  totalItems: number;
  pageSize: number;
}) {
  if (totalItems === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2 border-t flex-wrap">
      <div className="text-xs text-muted-foreground">
        {start}–{end} / {totalItems}
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => setPage(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-xs font-medium px-2 tabular-nums">
          {page} / {totalPages}
        </div>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => setPage(page + 1)}
          disabled={page >= totalPages}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function BulkBar({
  count,
  onDelete,
  onClear,
  label,
}: {
  count: number;
  onDelete: () => void;
  onClear: () => void;
  label?: string;
}) {
  const t = useT();
  if (count === 0) return null;
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 mb-3">
      <div className="text-sm font-medium">
        {count} {t("common.itemsUnit")} {label ?? ""}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onClear}>
          {t("common.cancel")}
        </Button>
        <Button variant="destructive" size="sm" onClick={onDelete}>
          <Trash2 className="h-4 w-4 mr-1" />
          {t("common.bulkDelete")}
        </Button>
      </div>
    </div>
  );
}

export function SelectCell({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const t = useT();
  return (
    <Checkbox
      checked={checked}
      onCheckedChange={(v) => onChange(!!v)}
      aria-label={t("common.selectRow")}
    />
  );
}

export function SortButton({
  label,
  sortKey,
  sortConfig,
  onSort,
}: {
  label: string;
  sortKey: string;
  sortConfig: SortConfig<unknown>;
  onSort: (key: string) => void;
}) {
  const isSorted = sortConfig?.key === sortKey;
  const isAsc = sortConfig?.direction === "ascending";

  return (
    <button
      onClick={() => onSort(sortKey)}
      className="inline-flex items-center gap-1 hover:text-foreground transition-colors font-semibold group border-0 bg-transparent p-0 cursor-pointer"
    >
      <span>{label}</span>
      {isSorted ? (
        isAsc ? (
          <ArrowUp className="h-3 w-3 text-primary shrink-0" />
        ) : (
          <ArrowDown className="h-3 w-3 text-primary shrink-0" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-30 group-hover:opacity-100 transition-opacity shrink-0" />
      )}
    </button>
  );
}
