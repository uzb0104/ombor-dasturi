import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { daysUntilExpiry, SAAS_PLANS } from "@/lib/constants";
import { storesApi, type CreateStorePayload } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { tr } from "@/lib/i18n";
import type { SaasPlanConfig, StoreDetails, StoreEmployeeSummary, StoreTenant } from "@/lib/types";
import { isStoreGraceActive } from "./payment-schedule";
import {
  addMonthsIso,
  isExpiredDate,
  type StoreCreateFormState,
  type StoreEditFormState,
} from "./stores-constants";
import type { StoreStatusFilter } from "./StoreListTab";

interface UseStoreCrudOptions {
  stores: StoreTenant[];
  loadStores: () => Promise<void>;
  createStore: (payload: CreateStorePayload) => Promise<StoreTenant>;
  updateStore: (id: string, updates: Partial<StoreTenant>) => Promise<StoreTenant>;
  deleteStore: (id: string) => Promise<void>;
  switchActiveStore: (storeId: string | null) => Promise<void>;
  plansMap: Record<string, SaasPlanConfig>;
  defaultPlansList: SaasPlanConfig[];
  loadAuditLogs: () => Promise<void>;
  confirm: (opts: {
    title: string;
    description: string;
    destructive?: boolean;
    confirmText?: string;
  }) => Promise<boolean>;
}

export function useStoreCrud({
  stores,
  loadStores,
  createStore,
  updateStore,
  deleteStore,
  switchActiveStore,
  plansMap,
  defaultPlansList,
  loadAuditLogs,
  confirm,
}: UseStoreCrudOptions) {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StoreStatusFilter>("all");
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<StoreCreateFormState>({
    name: "",
    ownerName: "",
    phone: "",
    address: "",
    plan: "Start",
    businessType: "auto",
    maxUsers: SAAS_PLANS.Start.maxUsers,
    maxBranches: 1,
    allowedModules: [...SAAS_PLANS.Start.modules],
    expiresAt: addMonthsIso(1),
    adminName: "",
    adminEmail: "",
    adminPassword: "",
  });

  const [editingStore, setEditingStore] = useState<StoreTenant | null>(null);
  const [editForm, setEditForm] = useState<StoreEditFormState>({
    name: "",
    ownerName: "",
    phone: "",
    address: "",
    plan: "Start",
    businessType: "auto",
    maxUsers: 10,
    maxBranches: 3,
    allowedModules: null,
    expiresAt: "",
    active: true,
    note: "",
  });

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [storeDetails, setStoreDetails] = useState<StoreDetails | null>(null);
  const [resetUser, setResetUser] = useState<StoreEmployeeSummary | null>(null);
  const [resetPass, setResetPass] = useState("");
  const [showResetPass, setShowResetPass] = useState(false);
  const [savingUserAction, setSavingUserAction] = useState(false);

  const [graceStore, setGraceStore] = useState<StoreTenant | null>(null);
  const [savingGrace, setSavingGrace] = useState(false);

  const stats = useMemo(() => {
    const total = stores.length;
    const blocked = stores.filter((s) => !s.active).length;
    const grace = stores.filter((s) => isStoreGraceActive(s)).length;
    const expired = stores.filter(
      (s) => s.active && isExpiredDate(s.expiresAt) && !isStoreGraceActive(s),
    ).length;
    const active = stores.filter(
      (s) => s.active && (!isExpiredDate(s.expiresAt) || isStoreGraceActive(s)),
    ).length;
    const expiringSoon = stores.filter((s) => {
      if (!s.active) return false;
      const days = daysUntilExpiry(s.expiresAt);
      return days !== null && days >= 0 && days <= 7;
    }).length;
    const unpaidThisMonth = stores.filter((s) => s.active && !s.paidThisMonth).length;
    const totalUsers = stores.reduce((acc, s) => acc + (s.usersCount || 0), 0);
    const totalTurnover = stores.reduce((acc, s) => acc + (s.totalSalesAmount || 0), 0);
    const totalSalesCount = stores.reduce((acc, s) => acc + (s.salesCount || 0), 0);
    const totalProductsCount = stores.reduce((acc, s) => acc + (s.productsCount || 0), 0);
    const planCounts = {
      Start: stores.filter((s) => (s.plan || "Start") === "Start").length,
      Pro: stores.filter((s) => s.plan === "Pro").length,
      Business: stores.filter((s) => s.plan === "Business").length,
    };
    const topStores = [...stores]
      .sort((a, b) => (b.totalSalesAmount || 0) - (a.totalSalesAmount || 0))
      .slice(0, 5);
    return {
      total,
      active,
      grace,
      expiringSoon,
      unpaidThisMonth,
      blocked,
      expired,
      totalUsers,
      totalTurnover,
      totalSalesCount,
      totalProductsCount,
      planCounts,
      topStores,
    };
  }, [stores]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stores.filter((s) => {
      const inGrace = isStoreGraceActive(s);
      const expired = isExpiredDate(s.expiresAt);
      const strictlyExpired = expired && !inGrace;
      const daysLeft = daysUntilExpiry(s.expiresAt);
      const isExpiringSoon = s.active && daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
      if (statusFilter === "active" && (!s.active || strictlyExpired)) return false;
      if (statusFilter === "grace" && !inGrace) return false;
      if (statusFilter === "expiring" && !isExpiringSoon) return false;
      if (statusFilter === "unpaid" && (!s.active || Boolean(s.paidThisMonth))) return false;
      if (statusFilter === "blocked" && s.active) return false;
      if (statusFilter === "expired" && (!s.active || !strictlyExpired)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.ownerName || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q)
      );
    });
  }, [stores, search, statusFilter]);

  const openCreateModal = () => {
    const startPlan = plansMap.Start ?? defaultPlansList[0];
    setCreateForm({
      name: "",
      ownerName: "",
      phone: "",
      address: "",
      plan: startPlan?.id || "Start",
      maxUsers: startPlan?.maxUsers ?? SAAS_PLANS.Start.maxUsers,
      maxBranches: startPlan?.maxBranches ?? 1,
      allowedModules: startPlan ? [...startPlan.modules] : [...SAAS_PLANS.Start.modules],
      expiresAt: addMonthsIso(1),
      businessType: "auto",
      adminName: "",
      adminEmail: "",
      adminPassword: "",
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    if (!createForm.name.trim()) {
      toast.error(tr("Do'kon nomini kiriting", "Введите название магазина"));
      return;
    }
    if (
      !createForm.adminName.trim() ||
      !createForm.adminEmail.trim() ||
      !createForm.adminPassword.trim()
    ) {
      toast.error(
        tr(
          "Do'kon admini ismi, logini va parolini kiriting",
          "Введите имя, логин и пароль администратора магазина",
        ),
      );
      return;
    }
    if (createForm.adminPassword.trim().length < 4) {
      toast.error(
        tr(
          "Parol kamida 4 ta belgidan iborat bo'lishi kerak",
          "Пароль должен содержать минимум 4 символа",
        ),
      );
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
        maxBranches: Math.max(1, Number(createForm.maxBranches) || 3),
        allowedModules: createForm.allowedModules,
        expiresAt: createForm.expiresAt.trim() ? createForm.expiresAt.trim() : null,
        active: true,
        businessType: createForm.businessType,
        adminName: createForm.adminName.trim(),
        adminEmail: createForm.adminEmail.trim().toLowerCase(),
        adminPassword: createForm.adminPassword,
      });
      toast.success(
        tr(
          `"${createForm.name.trim()}" do'koni muvaffaqiyatli yaratildi`,
          `Магазин «${createForm.name.trim()}» успешно создан`,
        ),
      );
      setCreateOpen(false);
      void loadAuditLogs();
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
      maxBranches: s.maxBranches ?? 3,
      allowedModules: Array.isArray(s.allowedModules) ? [...s.allowedModules] : null,
      expiresAt: s.expiresAt ? String(s.expiresAt).slice(0, 10) : "",
      active: s.active,
      note: s.note || "",
      businessType: s.businessType || "auto",
    });
  };

  const handleEditSave = async () => {
    if (!editingStore) return;
    if (!editForm.name.trim()) {
      toast.error(tr("Do'kon nomini kiriting", "Введите название магазина"));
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
        maxBranches: Math.max(1, Number(editForm.maxBranches) || 3),
        allowedModules: editForm.allowedModules,
        expiresAt: editForm.expiresAt.trim() ? editForm.expiresAt.trim() : null,
        active: editForm.active,
        note: editForm.note.trim(),
        businessType: editForm.businessType,
      });
      toast.success(tr("Do'kon ma'lumotlari yangilandi", "Данные магазина обновлены"));
      setEditingStore(null);
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: StoreTenant) => {
    try {
      await updateStore(s.id, { active: !s.active });
      toast.success(
        !s.active
          ? tr(`"${s.name}" faollashtirildi`, `«${s.name}» активирован`)
          : tr(`"${s.name}" vaqtincha bloklandi`, `«${s.name}» временно заблокирован`),
      );
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleDelete = async (s: StoreTenant) => {
    if (s.id === "store_default") {
      toast.error(tr("Asosiy do'konni o'chirib bo'lmaydi", "Нельзя удалить основной магазин"));
      return;
    }
    const ok = await confirm({
      title: tr("Do'konni o'chirish", "Удалить магазин"),
      description: tr(
        `"${s.name}" do'koni va unga tegishli barcha tovarlar, sotuvlar, mijozlar hamda xodimlar butunlay o'chiriladi. Davom etasizmi?`,
        `Магазин «${s.name}» и все его товары, продажи, клиенты и сотрудники будут полностью удалены. Продолжить?`,
      ),
      destructive: true,
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!ok) return;
    try {
      await deleteStore(s.id);
      toast.success(tr("Do'kon o'chirildi", "Магазин удалён"));
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleEnterStore = async (s: StoreTenant) => {
    await switchActiveStore(s.id);
    toast.success(
      tr(`"${s.name}" tekshirish rejimiga kirildi`, `Выполнен вход в режим проверки «${s.name}»`),
    );
    navigate({ to: "/dashboard" });
  };

  const openDetails = async (s: StoreTenant) => {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setResetUser(null);
    setResetPass("");
    setShowResetPass(false);
    setStoreDetails({ ...s, users: [] });
    try {
      const details = await storesApi.getDetails(s.id);
      setStoreDetails(details);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleToggleEmployeeActive = async (emp: StoreEmployeeSummary) => {
    if (!storeDetails) return;
    setSavingUserAction(true);
    try {
      const updated = await storesApi.updateUser(storeDetails.id, emp.id, { active: !emp.active });
      setStoreDetails((prev) =>
        prev ? { ...prev, users: prev.users.map((u) => (u.id === emp.id ? updated : u)) } : prev,
      );
      toast.success(
        updated.active
          ? tr(`${emp.name} faollashtirildi`, `${emp.name} активирован`)
          : tr(`${emp.name} vaqtincha bloklandi`, `${emp.name} временно заблокирован`),
      );
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingUserAction(false);
    }
  };

  const handleResetEmployeePassword = async () => {
    if (!storeDetails || !resetUser) return;
    if (resetPass.trim().length < 4) {
      toast.error(
        tr(
          "Yangi parol kamida 4 ta belgidan iborat bo'lishi kerak",
          "Новый пароль должен содержать минимум 4 символа",
        ),
      );
      return;
    }
    setSavingUserAction(true);
    try {
      await storesApi.updateUser(storeDetails.id, resetUser.id, { password: resetPass.trim() });
      toast.success(
        tr(
          `"${resetUser.name}" paroli muvaffaqiyatli yangilandi`,
          `Пароль сотрудника «${resetUser.name}» успешно обновлён`,
        ),
      );
      setResetUser(null);
      setResetPass("");
      setShowResetPass(false);
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingUserAction(false);
    }
  };

  const handleGrantGrace = async (
    storeId: string,
    payload: { graceUntil?: string | null; days?: number; graceNote?: string },
  ) => {
    setSavingGrace(true);
    try {
      const updated = await storesApi.grantGrace(storeId, payload);
      await loadStores();
      void loadAuditLogs();
      setGraceStore(null);
      toast.success(
        updated.graceUntil
          ? tr(
              `"${updated.name}" uchun ${updated.graceUntil} gacha vaqtinchalik ruxsat berildi`,
              `Для «${updated.name}» выдан временный доступ до ${updated.graceUntil}`,
            )
          : tr(
              `"${updated.name}" uchun imtiyozli ruxsat bekor qilindi`,
              `Льготный доступ для «${updated.name}» отменён`,
            ),
      );
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingGrace(false);
    }
  };

  return {
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    saving,
    stats,
    filtered,
    graceStore,
    setGraceStore,
    savingGrace,
    handleGrantGrace,
    createOpen,
    setCreateOpen,
    createForm,
    setCreateForm,
    openCreateModal,
    handleCreate,
    editingStore,
    setEditingStore,
    editForm,
    setEditForm,
    openEdit,
    handleEditSave,
    handleToggleActive,
    handleDelete,
    handleEnterStore,
    detailsOpen,
    setDetailsOpen,
    detailsLoading,
    storeDetails,
    setStoreDetails,
    resetUser,
    setResetUser,
    resetPass,
    setResetPass,
    showResetPass,
    setShowResetPass,
    savingUserAction,
    openDetails,
    handleToggleEmployeeActive,
    handleResetEmployeePassword,
  };
}
