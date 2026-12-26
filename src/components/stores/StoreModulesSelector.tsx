import { Checkbox } from "@/components/ui/checkbox";
import { ALL_PERMISSIONS, PERMISSION_MODULES } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";

export function StoreModulesSelector({
  value,
  onChange,
  t,
}: {
  value: string[] | null;
  onChange: (next: string[] | null) => void;
  t: (k: string) => string;
}) {
  const { tr } = useLocale();
  const isUnrestricted = value === null;
  const activeSet = new Set(value || ALL_PERMISSIONS);

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold">
            {tr("Ruxsat etilgan bo'limlar", "Разрешённые разделы")}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {isUnrestricted
              ? tr(
                  "Cheklovsiz: do'kon barcha bo'limlardan foydalanadi",
                  "Без ограничений: магазин пользуется всеми разделами",
                )
              : tr(`${activeSet.size} ta bo'lim ochiq`, `Открыто разделов: ${activeSet.size}`)}
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
          <Checkbox
            checked={isUnrestricted}
            onCheckedChange={(checked) => {
              onChange(checked ? null : [...ALL_PERMISSIONS]);
            }}
          />
          <span>{tr("Barchasini ochish", "Открыть все")}</span>
        </label>
      </div>

      <div
        className={`grid grid-cols-2 sm:grid-cols-3 gap-1.5 ${
          isUnrestricted ? "opacity-55 pointer-events-none" : ""
        }`}
      >
        {PERMISSION_MODULES.map((m) => {
          const checked = isUnrestricted || activeSet.has(m.path);
          return (
            <label
              key={m.path}
              className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/60 px-2 py-1.5 text-[11px] cursor-pointer hover:bg-accent/50"
            >
              <Checkbox
                checked={checked}
                onCheckedChange={(c) => {
                  const next = new Set(value || ALL_PERMISSIONS);
                  if (c) next.add(m.path);
                  else next.delete(m.path);
                  onChange(Array.from(next));
                }}
              />
              <span className="truncate">{t(m.labelKey)}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
