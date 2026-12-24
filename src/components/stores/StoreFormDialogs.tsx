import { useState } from "react";
import { Eye, EyeOff, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { BUSINESS_TYPE_LABELS, type StoreBusinessType } from "@/lib/constants";
import type { SaasPlanConfig, StoreTenant } from "@/lib/types";
import {
  addMonthsIso,
  type StoreCreateFormState,
  type StoreEditFormState,
} from "./stores-constants";
import { StoreModulesSelector } from "./StoreModulesSelector";

interface CreateStoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: StoreCreateFormState;
  onChange: (form: StoreCreateFormState) => void;
  plansList: SaasPlanConfig[];
  plansMap: Record<string, SaasPlanConfig>;
  saving: boolean;
  onSubmit: () => void;
  t: (k: string) => string;
}

export function CreateStoreDialog({
  open,
  onOpenChange,
  form,
  onChange,
  plansList,
  plansMap,
  saving,
  onSubmit,
  t,
}: CreateStoreDialogProps) {
  const [showAdminPass, setShowAdminPass] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            Yangi do&apos;kon ochish
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>Do&apos;kon nomi *</Label>
              <Input
                value={form.name}
                onChange={(e) => onChange({ ...form, name: e.target.value })}
                placeholder={
                  form.businessType === "construction"
                    ? "Masalan: Chilonzor Qurilish Mollari"
                    : form.businessType === "general"
                      ? "Masalan: Baraka Savdo Markazi"
                      : "Masalan: Sergeli Avto Ehtiyot Qismlari"
                }
                className="mt-1"
              />
            </div>
            <div>
              <Label>Do&apos;kon egasi (F.I.SH)</Label>
              <Input
                value={form.ownerName}
                onChange={(e) => onChange({ ...form, ownerName: e.target.value })}
                placeholder="Masalan: Sardor Alimov"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Telefon raqam</Label>
              <Input
                value={form.phone}
                onChange={(e) => onChange({ ...form, phone: e.target.value })}
                placeholder="+998 90 123 45 67"
                className="mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Manzil</Label>
              <Input
                value={form.address}
                onChange={(e) => onChange({ ...form, address: e.target.value })}
                placeholder="Toshkent sh., Sergeli tumani"
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-muted/40 dark:bg-background/40 border border-border">
            <div>
              <Label className="text-xs">Tarif</Label>
              <Select
                value={form.plan}
                onValueChange={(v) => {
                  const preset = plansMap[v];
                  onChange({
                    ...form,
                    plan: v,
                    maxUsers: preset ? preset.maxUsers : form.maxUsers,
                    maxBranches: preset?.maxBranches ?? form.maxBranches,
                    allowedModules: preset ? [...preset.modules] : form.allowedModules,
                  });
                }}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {plansList.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label} ({p.maxUsers === 0 ? "Cheksiz" : `${p.maxUsers} ta xodim`} ·{" "}
                      {p.monthlyPrice === 0 ? "Bepul" : `${Math.round(p.monthlyPrice / 1000)}k`})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Obuna tugash sanasi</Label>
              <Input
                type="date"
                value={form.expiresAt}
                onChange={(e) => onChange({ ...form, expiresAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Max xodimlar (0 = ∞)</Label>
              <Input
                type="number"
                min={0}
                value={form.maxUsers}
                onChange={(e) => onChange({ ...form, maxUsers: Number(e.target.value) })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Max filiallar</Label>
              <Input
                type="number"
                min={1}
                value={form.maxBranches}
                onChange={(e) => onChange({ ...form, maxBranches: Number(e.target.value) || 1 })}
                className="mt-1 h-9"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">Do&apos;kon sohasi</Label>
              <Select
                value={form.businessType}
                onValueChange={(v) => onChange({ ...form, businessType: v as StoreBusinessType })}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(BUSINESS_TYPE_LABELS) as StoreBusinessType[]).map((k) => (
                    <option key={k} value={k} className="hidden" />
                  ))}
                  {(Object.keys(BUSINESS_TYPE_LABELS) as StoreBusinessType[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {BUSINESS_TYPE_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <StoreModulesSelector
            value={form.allowedModules}
            onChange={(mods) => onChange({ ...form, allowedModules: mods })}
            t={t}
          />

          <div className="space-y-3 pt-2 border-t">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Do&apos;kon Admini kirish ma&apos;lumotlari
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <Label>Admin ismi *</Label>
                <Input
                  value={form.adminName}
                  onChange={(e) => onChange({ ...form, adminName: e.target.value })}
                  placeholder="Masalan: Sardor"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Admin logini *</Label>
                <Input
                  value={form.adminEmail}
                  onChange={(e) => onChange({ ...form, adminEmail: e.target.value })}
                  placeholder="sergeli_admin"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Admin paroli *</Label>
                <div className="relative mt-1">
                  <Input
                    type={showAdminPass ? "text" : "password"}
                    value={form.adminPassword}
                    onChange={(e) => onChange({ ...form, adminPassword: e.target.value })}
                    placeholder="Kamida 4 belgi"
                    className="pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPass(!showAdminPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showAdminPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? "Yaratilmoqda..." : "Do'konni yaratish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EditStoreDialogProps {
  editingStore: StoreTenant | null;
  onClose: () => void;
  form: StoreEditFormState;
  onChange: (form: StoreEditFormState) => void;
  plansList: SaasPlanConfig[];
  plansMap: Record<string, SaasPlanConfig>;
  saving: boolean;
  onSubmit: () => void;
  t: (k: string) => string;
}

export function EditStoreDialog({
  editingStore,
  onClose,
  form,
  onChange,
  plansList,
  plansMap,
  saving,
  onSubmit,
  t,
}: EditStoreDialogProps) {
  return (
    <Dialog open={!!editingStore} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Do&apos;konni tahrirlash: {editingStore?.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>Do&apos;kon nomi *</Label>
              <Input
                value={form.name}
                onChange={(e) => onChange({ ...form, name: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Egasi</Label>
              <Input
                value={form.ownerName}
                onChange={(e) => onChange({ ...form, ownerName: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Telefon</Label>
              <Input
                value={form.phone}
                onChange={(e) => onChange({ ...form, phone: e.target.value })}
                className="mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Manzil</Label>
              <Input
                value={form.address}
                onChange={(e) => onChange({ ...form, address: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-muted/40 dark:bg-background/40 border border-border">
            <div>
              <Label className="text-xs">Tarif</Label>
              <Select
                value={form.plan}
                onValueChange={(v) => {
                  const preset = plansMap[v];
                  onChange({
                    ...form,
                    plan: v,
                    maxUsers: preset ? preset.maxUsers : form.maxUsers,
                    maxBranches: preset?.maxBranches ?? form.maxBranches,
                    allowedModules: preset ? [...preset.modules] : form.allowedModules,
                  });
                }}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {plansList.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label} ({p.maxUsers === 0 ? "Cheksiz" : `${p.maxUsers} ta xodim`} ·{" "}
                      {p.monthlyPrice === 0 ? "Bepul" : `${Math.round(p.monthlyPrice / 1000)}k`})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Tugash sanasi</Label>
              <Input
                type="date"
                value={form.expiresAt}
                onChange={(e) => onChange({ ...form, expiresAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Max xodimlar (0 = ∞)</Label>
              <Input
                type="number"
                min={0}
                value={form.maxUsers}
                onChange={(e) => onChange({ ...form, maxUsers: Number(e.target.value) })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">Max filiallar</Label>
              <Input
                type="number"
                min={1}
                value={form.maxBranches}
                onChange={(e) => onChange({ ...form, maxBranches: Number(e.target.value) || 1 })}
                className="mt-1 h-9"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">Do&apos;kon sohasi</Label>
              <Select
                value={form.businessType}
                onValueChange={(v) => onChange({ ...form, businessType: v as StoreBusinessType })}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(BUSINESS_TYPE_LABELS) as StoreBusinessType[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {BUSINESS_TYPE_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChange({ ...form, expiresAt: addMonthsIso(1) })}
            >
              +1 oy
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChange({ ...form, expiresAt: addMonthsIso(6) })}
            >
              +6 oy
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChange({ ...form, expiresAt: addMonthsIso(12) })}
            >
              +1 yil
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChange({ ...form, expiresAt: "" })}
            >
              Cheksiz muddat
            </Button>
          </div>

          <div className="flex items-center justify-between rounded-xl border p-3">
            <div>
              <div className="font-medium text-sm">Do&apos;kon faoliyati</div>
              <div className="text-xs text-muted-foreground">
                O&apos;chirilsa ushbu do&apos;kon xodimlari tizimga kira olmaydi
              </div>
            </div>
            <Switch
              checked={form.active}
              onCheckedChange={(v) => onChange({ ...form, active: v })}
            />
          </div>

          <div>
            <Label>Izoh</Label>
            <Input
              value={form.note}
              onChange={(e) => onChange({ ...form, note: e.target.value })}
              placeholder="To'lov yoki shartnoma haqida qayd..."
              className="mt-1"
            />
          </div>

          <StoreModulesSelector
            value={form.allowedModules}
            onChange={(mods) => onChange({ ...form, allowedModules: mods })}
            t={t}
          />
        </div>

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
