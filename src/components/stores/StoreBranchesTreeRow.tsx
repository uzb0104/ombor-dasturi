import { GitBranch, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { StoreBranchSummary, StoreTenant } from "@/lib/types";

interface StoreBranchesTreeRowProps {
  store: StoreTenant;
}

export function StoreBranchesTreeRow({ store }: StoreBranchesTreeRowProps) {
  const { tr } = useLocale();
  const branchItems: StoreBranchSummary[] =
    store.branchDetails && store.branchDetails.length > 0
      ? store.branchDetails
      : (store.branches || []).map((name) => ({
          name,
          usersCount: 0,
          salesCount: 0,
          totalSalesAmount: 0,
        }));

  return (
    <TableRow className="bg-muted/20 hover:bg-muted/20">
      <TableCell colSpan={6} className="py-3 px-4">
        <div className="ml-4 pl-4 border-l-2 border-primary/35 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground flex items-center gap-1.5">
              <GitBranch className="h-3.5 w-3.5 text-primary" />
              {store.name} — {tr("filiallar tuzilmasi", "структура филиалов")} ({branchItems.length}{" "}
              / {store.maxBranches ?? 3})
            </span>
            <span className="text-[11px]">
              {tr(
                "Har bir filial bo'yicha xodim va savdo ko'rsatkichi",
                "Сотрудники и показатели продаж по каждому филиалу",
              )}
            </span>
          </div>
          {branchItems.length === 0 ? (
            <div className="text-xs text-muted-foreground py-1">
              {tr("Hozircha filiallar mavjud emas", "Пока нет филиалов")}
            </div>
          ) : (
            <div className="space-y-1.5">
              {branchItems.map((br) => (
                <div
                  key={br.name}
                  className="relative flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/80 px-3 py-2 text-xs"
                >
                  <span
                    className="absolute -left-4 top-1/2 w-4 border-t-2 border-primary/35"
                    aria-hidden="true"
                  />
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-primary/70 shrink-0" />
                    <span className="font-medium truncate">{br.name}</span>
                    {br.name === "Asosiy ombor" && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        {tr("Bosh", "Главный")}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {br.usersCount} {tr("xodim", "сотр.")}
                    </span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {formatSom(br.totalSalesAmount)}
                    </span>
                    <span>
                      ({br.salesCount} {tr("chek", "чеков")})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
