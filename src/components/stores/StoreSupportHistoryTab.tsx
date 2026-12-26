import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { SaasTicket } from "@/lib/types";

interface StoreSupportHistoryTabProps {
  loading: boolean;
  tickets: SaasTicket[];
}

export function StoreSupportHistoryTab({ loading, tickets }: StoreSupportHistoryTabProps) {
  const { isRu, tr } = useLocale();
  const statusLabel = (s: SaasTicket["status"]) => {
    if (!isRu) return s;
    if (s === "Kutilmoqda") return "Ожидается";
    if (s === "Jarayonda") return "В работе";
    if (s === "Hal qilindi") return "Решено";
    return s;
  };
  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-xs text-muted-foreground gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        {tr("Yuklanmoqda...", "Загрузка...")}
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div className="text-center py-8 text-xs text-muted-foreground border border-border rounded-xl">
        {tr("Hozircha yuborilgan murojaatlar yo'q", "Отправленных обращений пока нет")}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
      {tickets.map((tk) => (
        <div
          key={tk.id}
          className="rounded-xl border border-border bg-muted/20 dark:bg-background/40 p-3 space-y-2 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary" className="text-[10px]">
                {tk.category}
              </Badge>
              <span className="font-semibold text-foreground">{tk.subject}</span>
            </div>
            <Badge
              variant="outline"
              className={`text-[10px] ${
                tk.status === "Hal qilindi"
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : tk.status === "Jarayonda"
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
              }`}
            >
              {tk.status === "Hal qilindi" ? (
                <CheckCircle2 className="h-3 w-3 mr-1" />
              ) : (
                <Clock className="h-3 w-3 mr-1" />
              )}
              {statusLabel(tk.status)}
            </Badge>
          </div>
          <p className="text-muted-foreground whitespace-pre-wrap">{tk.message}</p>
          <div className="text-[10px] text-muted-foreground">
            {tr("Yuborildi:", "Отправлено:")} {formatDateTime(tk.createdAt)} · {tk.userName}
          </div>
          {tk.adminReply && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {tr("Super Admin javobi", "Ответ Супер-админа")} ({tk.repliedBy || "SuperAdmin"}):
              </div>
              <div className="text-xs text-foreground whitespace-pre-wrap">{tk.adminReply}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
