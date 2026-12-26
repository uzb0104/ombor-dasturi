import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

interface PosFilterGridOverlayProps {
  open: boolean;
  title: string;
  allLabel: string;
  searchPlaceholder: string;
  emptyLabel: string;
  options: string[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

/**
 * Easy-to-scan multi-column grid overlay for POS vehicle and category selection.
 */
export function PosFilterGridOverlay({
  open,
  title,
  allLabel,
  searchPlaceholder,
  emptyLabel,
  options,
  value,
  onSelect,
  onClose,
}: PosFilterGridOverlayProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  if (!open) return null;

  return (
    <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-border/80 bg-popover/98 backdrop-blur-xl shadow-2xl p-3.5 animate-in fade-in-0 zoom-in-95 duration-150">
      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-border/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-foreground truncate">{title}</span>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
            {options.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {options.length > 8 && (
            <div className="relative w-40 sm:w-52">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-7 pl-8 pr-6 text-xs rounded-lg bg-background/80"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-[52vh] overflow-y-auto scrollbar-thin pr-1">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              onSelect("all");
              onClose();
            }}
            className={`min-h-10 px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 text-left transition cursor-pointer ${
              value === "all"
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "bg-muted/35 hover:bg-muted/70 border-border/60 text-foreground"
            }`}
          >
            <span className="truncate">{allLabel}</span>
            {value === "all" && <Check className="h-3.5 w-3.5 shrink-0" />}
          </button>

          {filtered.map((item) => {
            const active = value === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  onSelect(item);
                  onClose();
                }}
                className={`min-h-10 px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background/80 hover:bg-primary/10 hover:border-primary/40 border-border/70 text-foreground"
                }`}
                title={item}
              >
                <span className="truncate">{item}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <p className="text-center text-xs text-muted-foreground py-6">{emptyLabel}</p>
        )}
      </div>
    </div>
  );
}
