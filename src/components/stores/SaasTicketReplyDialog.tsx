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
            Murojaatga javob berish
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
              <Label className="text-xs">Holat</Label>
              <Select
                value={statusInput}
                onValueChange={(v) => onStatusChange(v as SaasTicketStatus)}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Kutilmoqda">Kutilmoqda</SelectItem>
                  <SelectItem value="Jarayonda">Jarayonda</SelectItem>
                  <SelectItem value="Hal qilindi">Hal qilindi</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Super Admin javobi</Label>
              <textarea
                rows={4}
                value={replyInput}
                onChange={(e) => onReplyChange(e.target.value)}
                placeholder="Do'kon admini ko'radigan javob matnini yozing..."
                className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
