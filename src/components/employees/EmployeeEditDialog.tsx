import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLES } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";

export interface EmployeeEditFormData {
  name: string;
  phone: string;
  role: string;
  salary: number;
  commissionPct: number;
  hireDate: string;
  status: "Faol" | "Nofaol";
}

interface EmployeeEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: EmployeeEditFormData;
  setForm: React.Dispatch<React.SetStateAction<EmployeeEditFormData>>;
  onSubmit: () => void;
}

export function EmployeeEditDialog({
  open,
  onOpenChange,
  form,
  setForm,
  onSubmit,
}: EmployeeEditDialogProps) {
  const { tr } = useLocale();
  const roleLabel = (r: string) =>
    r === "Admin"
      ? tr("Admin", "Админ")
      : r === "Sotuvchi"
        ? tr("Sotuvchi", "Продавец")
        : r === "Omborchi"
          ? tr("Omborchi", "Кладовщик")
          : r;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {tr("Xodim ma'lumotlarini tahrirlash", "Редактирование сотрудника")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div>
            <Label>{tr("F.I.SH", "Ф.И.О.")}</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>{tr("Telefon", "Телефон")}</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <Label>{tr("Lavozim", "Должность")}</Label>
            <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {roleLabel(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{tr("Oylik (so'm)", "Зарплата (сум)")}</Label>
              <Input
                type="number"
                value={form.salary}
                onChange={(e) => setForm({ ...form, salary: +e.target.value })}
              />
            </div>
            <div>
              <Label>{tr("Savdodan bonus (% KPI)", "Бонус от продаж (% KPI)")}</Label>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={form.commissionPct || ""}
                placeholder="0"
                onChange={(e) =>
                  setForm({
                    ...form,
                    commissionPct: Math.max(0, Math.min(100, +e.target.value || 0)),
                  })
                }
              />
            </div>
          </div>
          <div>
            <Label>{tr("Ishga olingan sana", "Дата приёма на работу")}</Label>
            <Input
              type="date"
              value={form.hireDate}
              onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
            />
          </div>
          <div>
            <Label>{tr("Holati", "Статус")}</Label>
            <Select
              value={form.status}
              onValueChange={(v) => setForm({ ...form, status: v as "Faol" | "Nofaol" })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Faol">{tr("Faol", "Активный")}</SelectItem>
                <SelectItem value="Nofaol">{tr("Nofaol", "Неактивный")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button onClick={onSubmit}>{tr("Saqlash", "Сохранить")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
