import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import type { SaasAnnouncement, StoreTenant } from "@/lib/types";
import type { AnnouncementFormState } from "./stores-constants";

interface SaasAnnouncementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAnn: SaasAnnouncement | null;
  stores: StoreTenant[];
  form: AnnouncementFormState;
  onChange: (form: AnnouncementFormState) => void;
  saving: boolean;
  onSubmit: () => void;
}

export function SaasAnnouncementDialog({
  open,
  onOpenChange,
  editingAnn,
  stores,
  form,
  onChange,
  saving,
  onSubmit,
}: SaasAnnouncementDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            {editingAnn ? "E'lonni tahrirlash" : "Do'konlarga e'lon yuborish"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3.5">
          <div>
            <Label className="text-xs">Sarlavha *</Label>
            <Input
              value={form.title}
              onChange={(e) => onChange({ ...form, title: e.target.value })}
              placeholder="Masalan: Tizim yangilanishi"
              className="mt-1 h-9"
            />
          </div>

          <div>
            <Label className="text-xs">Xabar matni *</Label>
            <textarea
              value={form.message}
              onChange={(e) => onChange({ ...form, message: e.target.value })}
              placeholder="Masalan: Ertaga soat 02:00 da profilaktika ishlari olib boriladi..."
              rows={3}
              className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Qabul qiluvchi</Label>
              <Select
                value={form.targetStoreId}
                onValueChange={(v) => onChange({ ...form, targetStoreId: v })}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha do&apos;konlar</SelectItem>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Muhimlik darajasi</Label>
              <Select
                value={form.severity}
                onValueChange={(v) =>
                  onChange({ ...form, severity: v as "info" | "warning" | "urgent" })
                }
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Oddiy ma&apos;lumot</SelectItem>
                  <SelectItem value="warning">Ogohlantirish</SelectItem>
                  <SelectItem value="urgent">Shoshilinch</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-xs">Amal qilish muddati (ixtiyoriy)</Label>
            <Input
              type="date"
              value={form.expiresAt}
              onChange={(e) => onChange({ ...form, expiresAt: e.target.value })}
              className="mt-1 h-9"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? "Saqlanmoqda..." : editingAnn ? "Saqlash" : "Yuborish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
