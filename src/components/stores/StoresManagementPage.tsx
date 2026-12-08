import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Store,
  Plus,
  Search,
  Users,
  CheckCircle2,
  Ban,
  Clock,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  LogIn,
  Calendar,
  Package,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader, StatCard, useConfirm } from "@/components/ui-kit";
import { formatSom, formatDate } from "@/lib/constants";
import { formatApiError } from "@/lib/api-sync";
import { useStore } from "@/lib/store";
import type { StoreTenant } from "@/lib/types";

function isExpiredDate(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return false;
  const d = new Date(expiresAt);
  if (Number.isNaN(d.getTime())) return false;
  d.setHours(23, 59, 59, 999);
  return d.getTime() < Date.now();
}

function addMonthsIso(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split("T")[0];
}

export function StoresManagementPage() {
  const navigate = useNavigate();
  const {
    stores,
    loadStores,
    createStore,
    updateStore,
    deleteStore,
    switchActiveStore,
    activeStoreId,
  } = useStore();
  const { confirm, confirmNode } = useConfirm();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "blocked" | "expired">("all");
  const [saving, setSaving] = useState(false);

  // Create store modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    ownerName: "",
    phone: "",
    address: "",
    plan: "Start",
    maxUsers: 10,
    expiresAt: addMonthsIso(1),
    adminName: "",
    adminEmail: "",
    adminPassword: "",
  });

  // Edit store modal state
  const [editingStore, setEditingStore] = useState<StoreTenant | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    ownerName: "",
    phone: "",
    address: "",
    plan: "Start",
    maxUsers: 10,
    expiresAt: "",
    active: true,
    note: "",
  });

  const stats = useMemo(() => {
    const total = stores.length;
    const blocked = stores.filter((s) => !s.active).length;
    const expired = stores.filter((s) => s.active && isExpiredDate(s.expiresAt)).length;
    const active = stores.filter((s) => s.active && !isExpiredDate(s.expiresAt)).length;
    const totalUsers = stores.reduce((acc, s) => acc + (s.usersCount || 0), 0);
    return { total, active, blocked, expired, totalUsers };
  }, [stores]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stores.filter((s) => {
      const expired = isExpiredDate(s.expiresAt);
      if (statusFilter === "active" && (!s.active || expired)) return false;
      if (statusFilter === "blocked" && s.active) return false;
      if (statusFilter === "expired" && (!s.active || !expired)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.ownerName || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q)
      );
    });
  }, [stores, search, statusFilter]);

  const handleCreate = async () => {
    if (!createForm.name.trim()) {
      toast.error("Do'kon nomini kiriting");
      return;
    }
    if (
      !createForm.adminName.trim() ||
      !createForm.adminEmail.trim() ||
      !createForm.adminPassword.trim()
    ) {
      toast.error("Do'kon admini ismi, logini va parolini kiriting");
      return;
    }
    if (createForm.adminPassword.trim().length < 4) {
      toast.error("Parol kamida 4 ta belgidan iborat bo'lishi kerak");
      return;
    }

    setSaving(true);
    try {
      await createStore({
        name: createForm.name.trim(),
        ownerName: createForm.ownerName.trim() || createForm.adminName.trim(),
        phone: createForm.phone.trim(),
        address: createForm.address.trim(),
        plan: createForm.plan,
        maxUsers: Math.max(0, Number(createForm.maxUsers) || 0),
        expiresAt: createForm.expiresAt.trim() ? createForm.expiresAt.trim() : null,
        active: true,
        adminName: createForm.adminName.trim(),
        adminEmail: createForm.adminEmail.trim().toLowerCase(),
        adminPassword: createForm.adminPassword,
      });
      toast.success(`"${createForm.name.trim()}" do'koni muvaffaqiyatli yaratildi`);
      setCreateOpen(false);
      setCreateForm({
        name: "",
        ownerName: "",
        phone: "",
        address: "",
        plan: "Start",
        maxUsers: 10,
        expiresAt: addMonthsIso(1),
        adminName: "",
        adminEmail: "",
        adminPassword: "",
      });
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (s: StoreTenant) => {
    setEditingStore(s);
    setEditForm({
      name: s.name,
      ownerName: s.ownerName || "",
      phone: s.phone || "",
      address: s.address || "",
      plan: s.plan || "Start",
      maxUsers: s.maxUsers ?? 10,
      expiresAt: s.expiresAt ? String(s.expiresAt).slice(0, 10) : "",
      active: s.active,
      note: s.note || "",
    });
  };

  const handleEditSave = async () => {
    if (!editingStore) return;
    if (!editForm.name.trim()) {
      toast.error("Do'kon nomini kiriting");
      return;
    }
    setSaving(true);
    try {
      await updateStore(editingStore.id, {
        name: editForm.name.trim(),
        ownerName: editForm.ownerName.trim(),
        phone: editForm.phone.trim(),
        address: editForm.address.trim(),
        plan: editForm.plan,
        maxUsers: Math.max(0, Number(editForm.maxUsers) || 0),
        expiresAt: editForm.expiresAt.trim() ? editForm.expiresAt.trim() : null,
        active: editForm.active,
        note: editForm.note.trim(),
      });
      toast.success("Do'kon ma'lumotlari yangilandi");
      setEditingStore(null);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: StoreTenant) => {
    try {
      await updateStore(s.id, { active: !s.active });
      toast.success(!s.active ? `"${s.name}" faollashtirildi` : `"${s.name}" vaqtincha bloklandi`);
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleDelete = async (s: StoreTenant) => {
    if (s.id === "store_default") {
      toast.error("Asosiy do'konni o'chirib bo'lmaydi");
      return;
    }
    const ok = await confirm({
      title: "Do'konni o'chirish",
      description: `"${s.name}" do'koni va unga tegishli barcha tovarlar, sotuvlar, mijozlar hamda xodimlar butunlay o'chiriladi. Davom etasizmi?`,
      destructive: true,
      confirmText: "O'chirish",
    });
    if (!ok) return;
    try {
      await deleteStore(s.id);
      toast.success("Do'kon o'chirildi");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleEnterStore = async (s: StoreTenant) => {
    await switchActiveStore(s.id);
    toast.success(`"${s.name}" do'koniga kirildi`);
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="space-y-5">
      {confirmNode}
      <PageHeader
        showBack={false}
        title="Do'konlar boshqaruvi (SaaS)"
        subtitle="Barcha ulangan do'konlar, obuna muddati, xodimlar limiti va kirish nazorati"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadStores()}>
              Yangilash
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Yangi do&apos;kon ochish
            </Button>
          </div>
        }
      />

      {/* SaaS KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Jami do'konlar"
          value={`${stats.total} ta`}
          hint="Tizimga ulangan bizneslar"
          icon={Store}
          accent="primary"
        />
        <StatCard
          label="Faol do'konlar"
          value={`${stats.active} ta`}
          hint="Ishlayotgan obunalar"
          icon={CheckCircle2}
          accent="success"
        />
        <StatCard
          label="Bloklangan / Muddati tugagan"
          value={`${stats.blocked + stats.expired} ta`}
          hint={`${stats.blocked} blok · ${stats.expired} muddati tugagan`}
          icon={Ban}
          accent={stats.blocked + stats.expired > 0 ? "destructive" : "info"}
        />
        <StatCard
          label="Jami xodimlar"
          value={`${stats.totalUsers} nafar`}
          hint="Barcha do'konlar bo'yicha"
          icon={Users}
          accent="info"
        />
      </div>

      {/* Filters + Table */}
      <Card className="rounded-2xl border-border/60">
        <div className="p-4 border-b flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Do'kon nomi, egasi yoki telefon..."
              className="pl-9 h-9"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as "all" | "active" | "blocked" | "expired")}
          >
            <SelectTrigger className="w-full sm:w-48 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Barchasi ({stores.length})</SelectItem>
              <SelectItem value="active">Faol ({stats.active})</SelectItem>
              <SelectItem value="blocked">Bloklangan ({stats.blocked})</SelectItem>
              <SelectItem value="expired">Muddati tugagan ({stats.expired})</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Do&apos;kon</TableHead>
                <TableHead>Tarif & Muddat</TableHead>
                <TableHead>Xodimlar</TableHead>
                <TableHead>Ko&apos;rsatkichlar</TableHead>
                <TableHead>Holat</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    Do&apos;konlar topilmadi
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((s) => {
                  const expired = isExpiredDate(s.expiresAt);
                  const isCurrentPreview = activeStoreId === s.id;
                  return (
                    <TableRow key={s.id} className="hover:bg-muted/30">
                      <TableCell>
                        <div className="font-semibold text-sm flex items-center gap-2">
                          <span>{s.name}</span>
                          {s.id === "store_default" && (
                            <Badge variant="outline" className="text-[10px]">
                              Asosiy
                            </Badge>
                          )}
                          {isCurrentPreview && (
                            <Badge className="text-[10px]">Faol ko&apos;rilmoqda</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {s.ownerName || "—"} {s.phone ? `· ${s.phone}` : ""}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs">
                        <Badge variant="secondary" className="mb-1">
                          {s.plan || "Start"}
                        </Badge>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {s.expiresAt ? (
                            <span className={expired ? "text-destructive font-medium" : ""}>
                              {formatDate(s.expiresAt)}
                            </span>
                          ) : (
                            <span>Cheksiz</span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs tabular-nums">
                        <div className="font-medium">
                          {s.usersCount ?? 0} / {s.maxUsers > 0 ? s.maxUsers : "∞"}
                        </div>
                        <div className="text-[11px] text-muted-foreground">xodim</div>
                      </TableCell>

                      <TableCell className="text-xs">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Package className="h-3.5 w-3.5" />
                            {s.productsCount ?? 0}
                          </span>
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <ShoppingCart className="h-3.5 w-3.5" />
                            {s.salesCount ?? 0}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                          {formatSom(s.totalSalesAmount ?? 0)}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={s.active}
                            onCheckedChange={() => void handleToggleActive(s)}
                            aria-label="Do'konni faollashtirish yoki bloklash"
                          />
                          {!s.active ? (
                            <Badge variant="destructive" className="text-[10px]">
                              Bloklangan
                            </Badge>
                          ) : expired ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] border-amber-500 text-amber-600"
                            >
                              <Clock className="h-3 w-3 mr-1" />
                              Muddati tugagan
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] border-emerald-500/40 bg-emerald-500/10 text-emerald-600"
                            >
                              Faol
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-right whitespace-nowrap space-x-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1"
                          onClick={() => void handleEnterStore(s)}
                          title="Do'kon ichiga kirish"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          Kirish
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => openEdit(s)}
                          title="Tahrirlash"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {s.id !== "store_default" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => void handleDelete(s)}
                            title="O'chirish"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Yangi do'kon ochish modali */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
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
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  placeholder="Masalan: Sergeli Avto Ehtiyot Qismlari"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Do&apos;kon egasi (F.I.SH)</Label>
                <Input
                  value={createForm.ownerName}
                  onChange={(e) => setCreateForm({ ...createForm, ownerName: e.target.value })}
                  placeholder="Masalan: Sardor Alimov"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Telefon raqam</Label>
                <Input
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  placeholder="+998 90 123 45 67"
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Manzil</Label>
                <Input
                  value={createForm.address}
                  onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  placeholder="Toshkent sh., Sergeli tumani"
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/40 border">
              <div>
                <Label className="text-xs">Tarif</Label>
                <Select
                  value={createForm.plan}
                  onValueChange={(v) => setCreateForm({ ...createForm, plan: v })}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Start">Start</SelectItem>
                    <SelectItem value="Pro">Pro</SelectItem>
                    <SelectItem value="Business">Business</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Max xodimlar (0 = ∞)</Label>
                <Input
                  type="number"
                  min={0}
                  value={createForm.maxUsers}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, maxUsers: Number(e.target.value) })
                  }
                  className="mt-1 h-9"
                />
              </div>
              <div>
                <Label className="text-xs">Obuna tugash sanasi</Label>
                <Input
                  type="date"
                  value={createForm.expiresAt}
                  onChange={(e) => setCreateForm({ ...createForm, expiresAt: e.target.value })}
                  className="mt-1 h-9"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Do&apos;kon Admini kirish ma&apos;lumotlari
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Label>Admin ismi *</Label>
                  <Input
                    value={createForm.adminName}
                    onChange={(e) => setCreateForm({ ...createForm, adminName: e.target.value })}
                    placeholder="Masalan: Sardor"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Admin logini *</Label>
                  <Input
                    value={createForm.adminEmail}
                    onChange={(e) => setCreateForm({ ...createForm, adminEmail: e.target.value })}
                    placeholder="sergeli_admin"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Admin paroli *</Label>
                  <div className="relative mt-1">
                    <Input
                      type={showAdminPass ? "text" : "password"}
                      value={createForm.adminPassword}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, adminPassword: e.target.value })
                      }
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
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Bekor qilish
            </Button>
            <Button onClick={() => void handleCreate()} disabled={saving}>
              {saving ? "Yaratilmoqda..." : "Do'konni yaratish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Do'konni tahrirlash modali */}
      <Dialog open={!!editingStore} onOpenChange={(v) => !v && setEditingStore(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Do&apos;konni tahrirlash: {editingStore?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <Label>Do&apos;kon nomi *</Label>
                <Input
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Egasi</Label>
                <Input
                  value={editForm.ownerName}
                  onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Telefon</Label>
                <Input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Manzil</Label>
                <Input
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/40 border">
              <div>
                <Label className="text-xs">Tarif</Label>
                <Select
                  value={editForm.plan}
                  onValueChange={(v) => setEditForm({ ...editForm, plan: v })}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Start">Start</SelectItem>
                    <SelectItem value="Pro">Pro</SelectItem>
                    <SelectItem value="Business">Business</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Max xodimlar (0 = ∞)</Label>
                <Input
                  type="number"
                  min={0}
                  value={editForm.maxUsers}
                  onChange={(e) => setEditForm({ ...editForm, maxUsers: Number(e.target.value) })}
                  className="mt-1 h-9"
                />
              </div>
              <div>
                <Label className="text-xs">Tugash sanasi</Label>
                <Input
                  type="date"
                  value={editForm.expiresAt}
                  onChange={(e) => setEditForm({ ...editForm, expiresAt: e.target.value })}
                  className="mt-1 h-9"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setEditForm({ ...editForm, expiresAt: addMonthsIso(1) })}
              >
                +1 oy
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setEditForm({ ...editForm, expiresAt: addMonthsIso(6) })}
              >
                +6 oy
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setEditForm({ ...editForm, expiresAt: addMonthsIso(12) })}
              >
                +1 yil
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setEditForm({ ...editForm, expiresAt: "" })}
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
                checked={editForm.active}
                onCheckedChange={(v) => setEditForm({ ...editForm, active: v })}
              />
            </div>

            <div>
              <Label>Izoh</Label>
              <Input
                value={editForm.note}
                onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                placeholder="To'lov yoki shartnoma haqida qayd..."
                className="mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingStore(null)}>
              Bekor qilish
            </Button>
            <Button onClick={() => void handleEditSave()} disabled={saving}>
              {saving ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
