import { LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocale } from "@/lib/i18n";
import type { SaasTicket, SaasTicketStatus } from "@/lib/types";

interface SaasTicketReplyDialogProps {
  ticket: SaasTicket | null;
  onClose: () => void;
  statusInput: SaasTicketStatus;
  onStatusChange: (status: SaasTicketStatus) => void;
  replyInput: string;
  onReplyChange: (reply: string) => void;
  saving: boolean;
  onSubmit: () => void;
}

export function SaasTicketReplyDialog({
  ticket,
  onClose,
  statusInput,
  onStatusChange,
  replyInput,
  onReplyChange,
  saving,
  onSubmit,
}: SaasTicketReplyDialogProps) {
  const { tr } = useLocale();
  return (
    <Dialog
      open={Boolean(ticket)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoy className="h-5 w-5 text-sky-500" />
            {tr("Murojaatga javob berish", "Ответить на обращение")}
          </DialogTitle>
        </DialogHeader>

        {ticket && (
          <div className="space-y-3.5">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {ticket.storeName} · {ticket.userName}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {ticket.category}
                </Badge>
              </div>
              <p className="font-medium text-foreground pt-1">{ticket.subject}</p>
              <p className="text-muted-foreground whitespace-pre-wrap">{ticket.message}</p>
            </div>

            <div>
              <Label className="text-xs">{tr("Holat", "Статус")}</Label>
              <Select
                value={statusInput}
                onValueChange={(v) => onStatusChange(v as SaasTicketStatus)}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Kutilmoqda">{tr("Kutilmoqda", "Ожидается")}</SelectItem>
                  <SelectItem value="Jarayonda">{tr("Jarayonda", "В работе")}</SelectItem>
                  <SelectItem value="Hal qilindi">{tr("Hal qilindi", "Решено")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">{tr("Super Admin javobi", "Ответ Супер-админа")}</Label>
              <textarea
                rows={4}
                value={replyInput}
                onChange={(e) => onReplyChange(e.target.value)}
                placeholder={tr(
                  "Do'kon admini ko'radigan javob matnini yozing...",
                  "Напишите ответ, который увидит администратор магазина...",
                )}
                className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? tr("Saqlanmoqda...", "Сохранение...") : tr("Saqlash", "Сохранить")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
