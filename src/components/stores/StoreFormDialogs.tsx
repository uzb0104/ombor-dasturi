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
import {
  BUSINESS_TYPE_LABELS,
  getBusinessTypeLabel,
  getSaasPlanLabel,
  type StoreBusinessType,
} from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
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
  const { isRu, tr } = useLocale();
  const [showAdminPass, setShowAdminPass] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            {tr("Yangi do'kon ochish", "Открыть новый магазин")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>{tr("Do'kon nomi *", "Название магазина *")}</Label>
              <Input
                value={form.name}
                onChange={(e) => onChange({ ...form, name: e.target.value })}
                placeholder={
                  form.businessType === "construction"
                    ? tr("Masalan: Chilonzor Qurilish Mollari", "Например: Чиланзар Стройматериалы")
                    : form.businessType === "general"
                      ? tr("Masalan: Baraka Savdo Markazi", "Например: Торговый центр Барака")
                      : tr(
                          "Masalan: Sergeli Avto Ehtiyot Qismlari",
                          "Например: Сергели Автозапчасти",
                        )
                }
                className="mt-1"
              />
            </div>
            <div>
              <Label>{tr("Do'kon egasi (F.I.SH)", "Владелец (Ф.И.О.)")}</Label>
              <Input
                value={form.ownerName}
                onChange={(e) => onChange({ ...form, ownerName: e.target.value })}
                placeholder={tr("Masalan: Sardor Alimov", "Например: Сардор Алимов")}
                className="mt-1"
              />
            </div>
            <div>
              <Label>{tr("Telefon raqam", "Номер телефона")}</Label>
              <Input
                value={form.phone}
                onChange={(e) => onChange({ ...form, phone: e.target.value })}
                placeholder="+998 90 123 45 67"
                className="mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>{tr("Manzil", "Адрес")}</Label>
              <Input
                value={form.address}
                onChange={(e) => onChange({ ...form, address: e.target.value })}
                placeholder={tr("Toshkent sh., Sergeli tumani", "г. Ташкент, Сергелийский район")}
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-muted/40 dark:bg-background/40 border border-border">
            <div>
              <Label className="text-xs">{tr("Tarif", "Тариф")}</Label>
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
                      {getSaasPlanLabel(p.id, p.label, isRu)} (
                      {p.maxUsers === 0
                        ? tr("Cheksiz", "Безлимит")
                        : tr(`${p.maxUsers} ta xodim`, `${p.maxUsers} сотр.`)}{" "}
                      ·{" "}
                      {p.monthlyPrice === 0
                        ? tr("Bepul", "Бесплатно")
                        : `${Math.round(p.monthlyPrice / 1000)}${tr("k", " тыс.")}`}
                      )
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">
                {tr("Obuna tugash sanasi", "Дата окончания подписки")}
              </Label>
              <Input
                type="date"
                value={form.expiresAt}
                onChange={(e) => onChange({ ...form, expiresAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">
                {tr("Max xodimlar (0 = ∞)", "Макс. сотрудников (0 = ∞)")}
              </Label>
              <Input
                type="number"
                min={0}
                value={form.maxUsers}
                onChange={(e) => onChange({ ...form, maxUsers: Number(e.target.value) })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">{tr("Max filiallar", "Макс. филиалов")}</Label>
              <Input
                type="number"
                min={1}
                value={form.maxBranches}
                onChange={(e) => onChange({ ...form, maxBranches: Number(e.target.value) || 1 })}
                className="mt-1 h-9"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">{tr("Do'kon sohasi", "Сфера магазина")}</Label>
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
                      {getBusinessTypeLabel(k, isRu)}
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
              {tr("Do'kon Admini kirish ma'lumotlari", "Данные входа админа магазина")}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <Label>{tr("Admin ismi *", "Имя админа *")}</Label>
                <Input
                  value={form.adminName}
                  onChange={(e) => onChange({ ...form, adminName: e.target.value })}
                  placeholder={tr("Masalan: Sardor", "Например: Сардор")}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>{tr("Admin logini *", "Логин админа *")}</Label>
                <Input
                  value={form.adminEmail}
                  onChange={(e) => onChange({ ...form, adminEmail: e.target.value })}
                  placeholder="sergeli_admin"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>{tr("Admin paroli *", "Пароль админа *")}</Label>
                <div className="relative mt-1">
                  <Input
                    type={showAdminPass ? "text" : "password"}
                    value={form.adminPassword}
                    onChange={(e) => onChange({ ...form, adminPassword: e.target.value })}
                    placeholder={tr("Kamida 4 belgi", "Минимум 4 символа")}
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
            {tr("Bekor qilish", "Отмена")}
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving
              ? tr("Yaratilmoqda...", "Создание...")
              : tr("Do'konni yaratish", "Создать магазин")}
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
  const { isRu, tr } = useLocale();
  return (
    <Dialog open={!!editingStore} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {tr("Do'konni tahrirlash:", "Редактировать магазин:")} {editingStore?.name}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>{tr("Do'kon nomi *", "Название магазина *")}</Label>
              <Input
                value={form.name}
                onChange={(e) => onChange({ ...form, name: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label>{tr("Egasi", "Владелец")}</Label>
              <Input
                value={form.ownerName}
                onChange={(e) => onChange({ ...form, ownerName: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label>{tr("Telefon", "Телефон")}</Label>
              <Input
                value={form.phone}
                onChange={(e) => onChange({ ...form, phone: e.target.value })}
                className="mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>{tr("Manzil", "Адрес")}</Label>
              <Input
                value={form.address}
                onChange={(e) => onChange({ ...form, address: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-muted/40 dark:bg-background/40 border border-border">
            <div>
              <Label className="text-xs">{tr("Tarif", "Тариф")}</Label>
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
                      {getSaasPlanLabel(p.id, p.label, isRu)} (
                      {p.maxUsers === 0
                        ? tr("Cheksiz", "Безлимит")
                        : tr(`${p.maxUsers} ta xodim`, `${p.maxUsers} сотр.`)}{" "}
                      ·{" "}
                      {p.monthlyPrice === 0
                        ? tr("Bepul", "Бесплатно")
                        : `${Math.round(p.monthlyPrice / 1000)}${tr("k", " тыс.")}`}
                      )
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">{tr("Tugash sanasi", "Дата окончания")}</Label>
              <Input
                type="date"
                value={form.expiresAt}
                onChange={(e) => onChange({ ...form, expiresAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">
                {tr("Max xodimlar (0 = ∞)", "Макс. сотрудников (0 = ∞)")}
              </Label>
              <Input
                type="number"
                min={0}
                value={form.maxUsers}
                onChange={(e) => onChange({ ...form, maxUsers: Number(e.target.value) })}
                className="mt-1 h-9"
              />
            </div>
            <div>
              <Label className="text-xs">{tr("Max filiallar", "Макс. филиалов")}</Label>
              <Input
                type="number"
                min={1}
                value={form.maxBranches}
                onChange={(e) => onChange({ ...form, maxBranches: Number(e.target.value) || 1 })}
                className="mt-1 h-9"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">{tr("Do'kon sohasi", "Сфера магазина")}</Label>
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
                      {getBusinessTypeLabel(k, isRu)}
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
              {tr("+1 oy", "+1 мес.")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChange({ ...form, expiresAt: addMonthsIso(6) })}
            >
              {tr("+6 oy", "+6 мес.")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChange({ ...form, expiresAt: addMonthsIso(12) })}
            >
              {tr("+1 yil", "+1 год")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChange({ ...form, expiresAt: "" })}
            >
              {tr("Cheksiz muddat", "Бессрочно")}
            </Button>
          </div>

          <div className="flex items-center justify-between rounded-xl border p-3">
            <div>
              <div className="font-medium text-sm">
                {tr("Do'kon faoliyati", "Активность магазина")}
              </div>
              <div className="text-xs text-muted-foreground">
                {tr(
                  "O'chirilsa ushbu do'kon xodimlari tizimga kira olmaydi",
                  "При отключении сотрудники этого магазина не смогут войти в систему",
                )}
              </div>
            </div>
            <Switch
              checked={form.active}
              onCheckedChange={(v) => onChange({ ...form, active: v })}
            />
          </div>

          <div>
            <Label>{tr("Izoh", "Примечание")}</Label>
            <Input
              value={form.note}
              onChange={(e) => onChange({ ...form, note: e.target.value })}
              placeholder={tr(
                "To'lov yoki shartnoma haqida qayd...",
                "Заметка об оплате или договоре...",
              )}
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
