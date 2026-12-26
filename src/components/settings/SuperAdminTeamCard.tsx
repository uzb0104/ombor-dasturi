import { useEffect, useState } from "react";
import { Edit, Eye, EyeOff, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { usersApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { ALL_SAAS_PERMISSIONS, getSaasPermLabel, SAAS_PERMISSION_MODULES } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useConfirm } from "@/lib/ui-hooks";
import type { AppUser } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type TeamForm = {
  name: string;
  email: string;
  password: string;
  active: boolean;
  fullAccess: boolean;
  permissions: string[];
};

const EMPTY_FORM: TeamForm = {
  name: "",
  email: "",
  password: "",
  active: true,
  fullAccess: false,
  permissions: ["saas:dashboard", "saas:stores", "saas:payments"],
};

export function SuperAdminTeamCard() {
  const { isRu, tr } = useLocale();
  const currentUser = useStore((s) => s.user);
  const { confirmWithReason, confirmNode } = useConfirm();
  const [members, setMembers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [form, setForm] = useState<TeamForm>(EMPTY_FORM);
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await usersApi.getSuperAdmins();
      setMembers(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowPass(false);
    setOpen(true);
  };

  const openEdit = (u: AppUser) => {
    const perms = Array.isArray(u.permissions)
      ? u.permissions.filter((p) => p.startsWith("saas:"))
      : [];
    const isFull = perms.length === 0 || perms.length === ALL_SAAS_PERMISSIONS.length;
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: "",
      active: u.active !== false,
      fullAccess: isFull,
      permissions: isFull ? [...ALL_SAAS_PERMISSIONS] : perms,
    });
    setShowPass(false);
    setOpen(true);
  };

  const togglePerm = (key: string) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(key)
        ? f.permissions.filter((p) => p !== key)
        : [...f.permissions, key],
    }));
  };

  const handleSave = async () => {
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    if (!name || email.length < 3) {
      toast.error(
        tr(
          "Ism va kamida 3 belgili login kiritilishi shart",
          "Укажите имя и логин минимум из 3 символов",
        ),
      );
      return;
    }
    if (!editing && form.password.length < 4) {
      toast.error(
        tr(
          "Yangi foydalanuvchi uchun kamida 4 belgili parol kiriting",
          "Для нового пользователя введите пароль минимум из 4 символов",
        ),
      );
      return;
    }
    if (editing && form.password && form.password.length < 4) {
      toast.error(
        tr(
          "Parol kamida 4 ta belgidan iborat bo'lishi kerak",
          "Пароль должен содержать минимум 4 символа",
        ),
      );
      return;
    }
    if (!form.fullAccess && form.permissions.length === 0) {
      toast.error(
        tr(
          "Kamida bitta SaaS bo'limi ruxsatini tanlang yoki To'liq ruxsatni yoqing",
          "Выберите хотя бы один раздел SaaS или включите полный доступ",
        ),
      );
      return;
    }

    const finalPerms = form.fullAccess ? [] : form.permissions;
    setSaving(true);
    try {
      if (editing) {
        const payload: Partial<AppUser> = {
          name,
          email,
          role: "SuperAdmin",
          active: form.active,
          permissions: finalPerms,
          ...(form.password ? { password: form.password } : {}),
        };
        await usersApi.update(editing.id, payload);
        toast.success(tr("SuperAdmin ma'lumotlari yangilandi", "Данные SuperAdmin обновлены"));
      } else {
        await usersApi.create({
          name,
          email,
          password: form.password,
          role: "SuperAdmin",
          active: form.active,
          permissions: finalPerms,
        });
        toast.success(
          tr("Yangi SuperAdmin jamoaga qo'shildi", "Новый SuperAdmin добавлен в команду"),
        );
      }
      setOpen(false);
      await load();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (u: AppUser) => {
    const reason = await confirmWithReason({
      title: tr("SuperAdmin foydalanuvchisini o'chirish", "Удаление пользователя SuperAdmin"),
      description: tr(
        `"${u.name}" (${u.email}) SuperAdmin paneliga kirish huquqidan mahrum qilinadi.`,
        `«${u.name}» (${u.email}) потеряет доступ к панели SuperAdmin.`,
      ),
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!reason) return;
    try {
      await usersApi.delete(u.id, reason);
      toast.success(tr("Foydalanuvchi o'chirildi", "Пользователь удалён"));
      await load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <Card className="rounded-2xl">
      {confirmNode}
      <div className="p-4 border-b flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            {tr("SuperAdmin jamoasi va ruxsatlar", "Команда SuperAdmin и права доступа")} (
            {members.length})
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {tr(
              "Hamkorlaringiz yoki menejerlarga SuperAdmin panelining faqat kerakli bo'limlariga kirish ruxsatini bering",
              "Выдайте партнёрам или менеджерам доступ только к нужным разделам панели SuperAdmin",
            )}
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" /> {tr("Yangi SuperAdmin", "Новый SuperAdmin")}
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? tr("SuperAdmin ruxsatlarini tahrirlash", "Редактировать права SuperAdmin")
                : tr("Yangi SuperAdmin qo'shish", "Добавить SuperAdmin")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>{tr("Ism", "Имя")}</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={tr("Masalan: Sardor", "Например: Сардор")}
                />
              </div>
              <div>
                <Label>{tr("Login / Email", "Логин / Email")}</Label>
                <Input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="sardor_admin"
                />
              </div>
              <div className="md:col-span-2">
                <Label>
                  {editing
                    ? tr("Yangi parol (ixtiyoriy)", "Новый пароль (необяз.)")
                    : tr("Parol", "Пароль")}
                </Label>
                <div className="relative">
                  <Input
                    type={showPass ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={
                      editing
                        ? tr(
                            "O'zgartirmasangiz bo'sh qoldiring",
                            "Оставьте пустым, если не меняете",
                          )
                        : "••••"
                    }
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <div className="font-medium text-sm">{tr("Hisob faol", "Аккаунт активен")}</div>
                <div className="text-xs text-muted-foreground">
                  {tr("O'chirilsa tizimga kira olmaydi", "При отключении вход будет заблокирован")}
                </div>
              </div>
              <Switch
                checked={form.active}
                disabled={editing?.id === "u_superadmin"}
                onCheckedChange={(v) => setForm({ ...form, active: v })}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <div className="font-medium text-sm">
                  {tr("To'liq ruxsat (Bosh SuperAdmin)", "Полный доступ (Главный SuperAdmin)")}
                </div>
                <div className="text-xs text-muted-foreground">
                  {tr(
                    "Barcha SaaS bo'limlari, sozlamalar va do'konlarga to'liq kirish",
                    "Полный доступ ко всем разделам SaaS, настройкам и магазинам",
                  )}
                </div>
              </div>
              <Switch
                checked={form.fullAccess}
                disabled={editing?.id === "u_superadmin"}
                onCheckedChange={(v) => setForm({ ...form, fullAccess: v })}
              />
            </div>

            {!form.fullAccess && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>{tr("Ruxsat berilgan SaaS bo'limlari", "Разрешённые разделы SaaS")}</Label>
                  <button
                    type="button"
                    className="text-xs text-primary hover:underline"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        permissions:
                          f.permissions.length === ALL_SAAS_PERMISSIONS.length
                            ? []
                            : [...ALL_SAAS_PERMISSIONS],
                      }))
                    }
                  >
                    {form.permissions.length === ALL_SAAS_PERMISSIONS.length
                      ? tr("Barchasini tozalash", "Снять всё")
                      : tr("Hammasini tanlash", "Выбрать все")}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SAAS_PERMISSION_MODULES.map((m) => (
                    <label
                      key={m.key}
                      className="flex items-center gap-2 rounded-lg border p-2.5 text-xs cursor-pointer hover:bg-muted/40"
                    >
                      <Checkbox
                        checked={form.permissions.includes(m.key)}
                        onCheckedChange={() => togglePerm(m.key)}
                      />
                      <span>{getSaasPermLabel(m.key, isRu)}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? tr("Saqlanmoqda...", "Сохранение...") : tr("Saqlash", "Сохранить")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Foydalanuvchi", "Пользователь")}</TableHead>
              <TableHead>{tr("Login", "Логин")}</TableHead>
              <TableHead>{tr("Ruxsat doirasi", "Область доступа")}</TableHead>
              <TableHead>{tr("Holat", "Статус")}</TableHead>
              <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                  {tr("Yuklanmoqda...", "Загрузка...")}
                </TableCell>
              </TableRow>
            ) : members.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                  {tr(
                    "Hozircha SuperAdmin foydalanuvchilari yo'q",
                    "Пока нет пользователей SuperAdmin",
                  )}
                </TableCell>
              </TableRow>
            ) : (
              members.map((u) => {
                const scoped = (u.permissions || []).filter((p) => p.startsWith("saas:"));
                const isFull = scoped.length === 0 || scoped.length === ALL_SAAS_PERMISSIONS.length;
                const isProtected = u.id === "u_superadmin" || u.id === currentUser?.id;
                return (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium text-sm">
                      {u.name}
                      {u.id === currentUser?.id && (
                        <Badge variant="outline" className="ml-2 text-[10px]">
                          {tr("Siz", "Вы")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono">{u.email}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {isFull ? (
                        <Badge variant="default" className="text-[11px]">
                          {tr("To'liq ruxsat", "Полный доступ")}
                        </Badge>
                      ) : (
                        <span>
                          {scoped.length} / {ALL_SAAS_PERMISSIONS.length} {tr("bo'lim", "разделов")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={u.active !== false ? "secondary" : "outline"}
                        className={u.active !== false ? "text-success" : "text-muted-foreground"}
                      >
                        {u.active !== false ? tr("Faol", "Активен") : tr("Nofaol", "Отключён")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(u)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isProtected}
                        onClick={() => void handleRemove(u)}
                        title={
                          u.id === "u_superadmin"
                            ? tr(
                                "Asosiy SuperAdmin o'chirilmaydi",
                                "Главный SuperAdmin не удаляется",
                              )
                            : tr("O'chirish", "Удалить")
                        }
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
