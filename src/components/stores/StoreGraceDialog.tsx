import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { StoreTenant } from "@/lib/types";
import { formatDate } from "@/lib/constants";
import { getTashkentDateStr, isStoreGraceActive } from "./payment-schedule";

interface StoreGraceDialogProps {
  store: StoreTenant | null;
  onClose: () => void;
  saving: boolean;
  onSubmit: (
    storeId: string,
    payload: { graceUntil?: string | null; days?: number; graceNote?: string },
  ) => void;
}

export function StoreGraceDialog({ store, onClose, saving, onSubmit }: StoreGraceDialogProps) {
  const [graceUntil, setGraceUntil] = useState("");
  const [graceNote, setGraceNote] = useState("");

  useEffect(() => {
    if (!store) return;
    setGraceUntil(store.graceUntil ? String(store.graceUntil).slice(0, 10) : getTashkentDateStr(5));
    setGraceNote(store.graceNote || "");
  }, [store]);

  if (!store) return null;
  const activeGrace = isStoreGraceActive(store);

  return (
    <Dialog open={Boolean(store)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-500" />
            Kechikkan do&apos;konga vaqtinchalik ruxsat
          </DialogTitle>
          <DialogDescription>
            <strong>{store.name}</strong> obuna muddati (
            {store.expiresAt ? formatDate(store.expiresAt) : "—"}) o&apos;tgan bo&apos;lsa ham
            vaqtinchalik ishlashga ruxsat berish.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5">
          <div>
            <Label className="text-xs">Tezkor muddat tanlash</Label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[3, 5, 7, 10, 15].map((days) => {
                const target = getTashkentDateStr(days);
                const selected = graceUntil === target;
                return (
                  <Button
                    key={days}
                    type="button"
                    size="sm"
                    variant={selected ? "default" : "outline"}
                    className="h-8 text-xs"
                    onClick={() => setGraceUntil(target)}
                  >
                    +{days} kun
                  </Button>
                );
              })}
            </div>
          </div>

          <div>
            <Label className="text-xs">Ruxsat tugash sanasi *</Label>
            <Input
              type="date"
              value={graceUntil}
              onChange={(e) => setGraceUntil(e.target.value)}
              className="mt-1 h-9"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Asosiy obuna sanasi ({store.expiresAt ? formatDate(store.expiresAt) : "—"})
              o&apos;zgarmaydi — to&apos;lov qilinguncha qarz nazoratda qoladi.
            </p>
          </div>

          <div>
            <Label className="text-xs">Izoh / Va&apos;da qaydnomasi</Label>
            <Input
              value={graceNote}
              onChange={(e) => setGraceNote(e.target.value)}
              placeholder="Masalan: 25-sanagacha to'lashga va'da berdi"
              className="mt-1 h-9"
            />
          </div>
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          {activeGrace ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={saving}
              onClick={() => onSubmit(store.id, { graceUntil: null, graceNote: "" })}
            >
              Ruxsatni bekor qilish
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Yopish
            </Button>
            <Button
              type="button"
              disabled={saving || !graceUntil.trim()}
              onClick={() =>
                onSubmit(store.id, {
                  graceUntil: graceUntil.trim(),
                  graceNote: graceNote.trim(),
                })
              }
            >
              {saving ? "Saqlanmoqda..." : "Ruxsat berish"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
