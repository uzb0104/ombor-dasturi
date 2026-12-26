import { AlertTriangle, LifeBuoy, Send, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { DemoRequest, DemoRequestStatus, SaasTicket, SaasTicketStatus } from "@/lib/types";
import { SaasDemoRequestsCard } from "./SaasDemoRequestsCard";

interface SaasTicketsTabProps {
  totalCount: number;
  openTicketsCount: number;
  filteredTickets: SaasTicket[];
  ticketsTableMissing: boolean;
  ticketStatusFilter: "all" | SaasTicketStatus;
  onTicketStatusFilterChange: (value: "all" | SaasTicketStatus) => void;
  onOpenReply: (tk: SaasTicket) => void;
  onDeleteTicket: (tk: SaasTicket) => void;
  demoRequests: DemoRequest[];
  demoTableMissing: boolean;
  onUpdateDemoStatus: (req: DemoRequest, status: DemoRequestStatus) => void;
  onDeleteDemoRequest: (req: DemoRequest) => void;
  canResetDemo?: boolean;
  resettingDemo?: boolean;
  onResetDemo?: () => void;
}

export function SaasTicketsTab({
  totalCount,
  openTicketsCount,
  filteredTickets,
  ticketsTableMissing,
  ticketStatusFilter,
  onTicketStatusFilterChange,
  onOpenReply,
  onDeleteTicket,
  demoRequests,
  demoTableMissing,
  onUpdateDemoStatus,
  onDeleteDemoRequest,
  canResetDemo,
  resettingDemo,
  onResetDemo,
}: SaasTicketsTabProps) {
  const { isRu, tr } = useLocale();
  const statusLabel = (s: SaasTicketStatus) => {
    if (!isRu) return s;
    if (s === "Kutilmoqda") return "Ожидается";
    if (s === "Jarayonda") return "В работе";
    if (s === "Hal qilindi") return "Решено";
    return s;
  };
  return (
    <div className="space-y-4">
      <SaasDemoRequestsCard
        requests={demoRequests}
        tableMissing={demoTableMissing}
        onUpdateStatus={onUpdateDemoStatus}
        onDelete={onDeleteDemoRequest}
        canResetDemo={canResetDemo}
        resettingDemo={resettingDemo}
        onResetDemo={onResetDemo}
      />
      {ticketsTableMissing && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              {tr("Supabase bazasida", "В базе Supabase таблица")}{" "}
              <code className="font-mono">saas_tickets</code>{" "}
              {tr("jadvali topilmadi.", "не найдена.")}{" "}
              <code className="font-mono">backend/migrations/08_saas_support_and_plans.sql</code>{" "}
              {tr(
                "skriptini Supabase SQL Editor'da ishga tushiring.",
                "выполните в Supabase SQL Editor.",
              )}
            </div>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <LifeBuoy className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              {tr("Do'konlardan kelgan murojaatlar", "Обращения от магазинов")}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {tr(
                `Savollar, xatolik xabarlari va tarifni oshirish so'rovlari (faol: ${openTicketsCount} ta)`,
                `Вопросы, сообщения об ошибках и запросы по тарифам (активных: ${openTicketsCount})`,
              )}
            </p>
          </div>
          <Select
            value={ticketStatusFilter}
            onValueChange={(v) => onTicketStatusFilterChange(v as "all" | SaasTicketStatus)}
          >
            <SelectTrigger className="w-full sm:w-48 h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {tr("Barchasi", "Все")} ({totalCount})
              </SelectItem>
              <SelectItem value="Kutilmoqda">{tr("Kutilmoqda", "Ожидается")}</SelectItem>
              <SelectItem value="Jarayonda">{tr("Jarayonda", "В работе")}</SelectItem>
              <SelectItem value="Hal qilindi">{tr("Hal qilindi", "Решено")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Sana", "Дата")}</TableHead>
                <TableHead>{tr("Do'kon / Admin", "Магазин / Админ")}</TableHead>
                <TableHead>{tr("Turi", "Тип")}</TableHead>
                <TableHead>{tr("Murojaat va javob", "Обращение и ответ")}</TableHead>
                <TableHead>{tr("Holat", "Статус")}</TableHead>
                <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTickets.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    {tr("Murojaatlar topilmadi", "Обращения не найдены")}
                  </TableCell>
                </TableRow>
              ) : (
                filteredTickets.map((tk) => {
                  const statusCls =
                    tk.status === "Hal qilindi"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : tk.status === "Jarayonda"
                        ? "bg-primary/15 text-primary"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300";
                  return (
                    <TableRow key={tk.id} className="hover:bg-muted/30 align-top">
                      <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatDateTime(tk.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-semibold text-foreground">{tk.storeName}</p>
                        <p className="text-[11px] text-muted-foreground">{tk.userName}</p>
                      </TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-[10px]">
                          {tk.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs max-w-md space-y-1.5">
                        <p className="font-medium text-foreground">{tk.subject}</p>
                        <p className="text-muted-foreground whitespace-pre-wrap break-words">
                          {tk.message}
                        </p>
                        {tk.adminReply && (
                          <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 text-[11px]">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                              {tr("Javobingiz:", "Ваш ответ:")}{" "}
                            </span>
                            <span className="text-foreground whitespace-pre-wrap">
                              {tk.adminReply}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        <Badge className={`text-[10px] border-none ${statusCls}`}>
                          {statusLabel(tk.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => onOpenReply(tk)}
                          >
                            <Send className="h-3 w-3" />
                            {tr("Javob / Holat", "Ответ / Статус")}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() => onDeleteTicket(tk)}
                            title={tr("O'chirish", "Удалить")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
