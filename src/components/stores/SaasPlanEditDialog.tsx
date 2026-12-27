import { SlidersHorizontal } from "lucide-react";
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
import { ALL_PLAN_MODULES } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { SaasPlanConfig } from "@/lib/types";
import type { PlanFormState } from "./stores-constants";
import { StoreModulesSelector } from "./StoreModulesSelector";

interface SaasPlanEditDialogProps {
  plan: SaasPlanConfig | null;
  onClose: () => void;
  form: PlanFormState;
  onChange: (form: PlanFormState) => void;
  saving: boolean;
  onSubmit: () => void;
  t: (k: string) => string;
}

export function SaasPlanEditDialog({
  plan,
  onClose,
  form,
  onChange,
  saving,
  onSubmit,
  t,
}: SaasPlanEditDialogProps) {
  const { tr } = useLocale();
  return (
    <Dialog
      open={Boolean(plan)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-violet-500" />
            {tr("Tarifni tahrirlash:", "Редактировать тариф:")} {plan?.id}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{tr("Nomi *", "Название *")}</Label>
              <Input
                value={form.label}
                onChange={(e) => onChange({ ...form, label: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">{tr("Oylik narx (so'm)", "Цена в месяц (сум)")}</Label>
              <Input
                type="number"
                min={0}
                value={form.monthlyPrice}
                onChange={(e) => onChange({ ...form, monthlyPrice: Number(e.target.value) || 0 })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">
                {tr("Xodim limiti (0 = cheksiz)", "Лимит сотрудников (0 = безлимит)")}
              </Label>
              <Input
                type="number"
                min={0}
                value={form.maxUsers}
                onChange={(e) => onChange({ ...form, maxUsers: Number(e.target.value) || 0 })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">{tr("Filial limiti", "Лимит филиалов")}</Label>
              <Input
                type="number"
                min={1}
                value={form.maxBranches}
                onChange={(e) => onChange({ ...form, maxBranches: Number(e.target.value) || 1 })}
                className="mt-1 h-9"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">{tr("Tarif tavsifi", "Описание тарифа")}</Label>
            <Input
              value={form.description}
              onChange={(e) => onChange({ ...form, description: e.target.value })}
              placeholder={tr("Qisqacha tarif haqida...", "Кратко о тарифе...")}
              className="mt-1 h-9"
            />
          </div>

          <StoreModulesSelector
            value={form.modules}
            onChange={(next) =>
              onChange({
                ...form,
                modules: next ?? [...ALL_PLAN_MODULES],
              })
            }
            t={t}
          />
        </div>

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
