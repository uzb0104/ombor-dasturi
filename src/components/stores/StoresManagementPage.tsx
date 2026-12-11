import { useEffect, useMemo, useState } from "react";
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
  Info,
  Loader2,
  Phone,
  MapPin,
  UserCheck,
  KeyRound,
  AlertTriangle,
  Banknote,
  CreditCard,
  Megaphone,
  FileClock,
  FileSpreadsheet,
  Trophy,
  BarChart3,
  Layers,
  LifeBuoy,
  SlidersHorizontal,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { PageHeader, StatCard } from "@/components/ui-kit";
import { useConfirm } from "@/lib/ui-hooks";
import {
  formatSom,
  formatDate,
  formatDateTime,
  daysUntilExpiry,
  SAAS_PLANS,
  PERMISSION_MODULES,
  ALL_PERMISSIONS,
} from "@/lib/constants";
import { useT } from "@/lib/i18n";
import { exportToExcel } from "@/lib/export";
import { storesApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { useStore } from "@/lib/store";
import type {
  StoreTenant,
  StoreDetails,
  StoreEmployeeSummary,
  SaasPayment,
  SaasAnnouncement,
  SaasAuditLog,
  SaasPlanConfig,
  SaasTicket,
  SaasTicketStatus,
} from "@/lib/types";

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

const SAAS_AUDIT_LABELS: Record<string, { label: string; cls: string }> = {
  login: { label: "Kirish", cls: "bg-muted text-foreground" },
  create_store: {
    label: "Do'kon yaratildi",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  update_store: { label: "Do'kon tahrirlandi", cls: "bg-primary/15 text-primary" },
  activate_store: {
    label: "Faollashtirildi",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  block_store: {
    label: "Bloklandi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  delete_store: {
    label: "Do'kon o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  reset_user_password: {
    label: "Parol tiklandi",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  toggle_store_user: { label: "Xodim holati", cls: "bg-primary/15 text-primary" },
  create_payment: {
    label: "To'lov qabul",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  delete_payment: {
    label: "To'lov o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  create_announcement: { label: "Yangi e'lon", cls: "bg-primary/15 text-primary" },
  update_announcement: { label: "E'lon tahrirlandi", cls: "bg-primary/15 text-primary" },
  delete_announcement: {
    label: "E'lon o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
  update_plan: { label: "Tarif yangilandi", cls: "bg-primary/15 text-primary" },
  update_ticket: {
    label: "Murojaat javobi",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  delete_ticket: {
    label: "Murojaat o'chirildi",
    cls: "bg-destructive/15 text-red-600 dark:text-red-300",
  },
};

function StoreModulesSelector({
  value,
  onChange,
  t,
}: {
  value: string[] | null;
  onChange: (next: string[] | null) => void;
  t: (k: string) => string;
}) {
  const isUnrestricted = value === null;
  const activeSet = new Set(value || ALL_PERMISSIONS);

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold">Ruxsat etilgan bo&apos;limlar</div>
          <div className="text-[11px] text-muted-foreground">
            {isUnrestricted
              ? "Cheklovsiz: do'kon barcha bo'limlardan foydalanadi"
              : `${activeSet.size} ta bo'lim ochiq`}
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
          <Checkbox
            checked={isUnrestricted}
            onCheckedChange={(checked) => {
              onChange(checked ? null : [...ALL_PERMISSIONS]);
            }}
          />
          <span>Barchasini ochish</span>
        </label>
      </div>

      <div
        className={`grid grid-cols-2 sm:grid-cols-3 gap-1.5 ${
          isUnrestricted ? "opacity-55 pointer-events-none" : ""
        }`}
      >
        {PERMISSION_MODULES.map((m) => {
          const checked = isUnrestricted || activeSet.has(m.path);
          return (
            <label
              key={m.path}
              className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/60 px-2 py-1.5 text-[11px] cursor-pointer hover:bg-accent/50"
            >
              <Checkbox
                checked={checked}
                onCheckedChange={(c) => {
                  const next = new Set(value || ALL_PERMISSIONS);
                  if (c) next.add(m.path);
                  else next.delete(m.path);
                  onChange(Array.from(next));
                }}
              />
              <span className="truncate">{t(m.labelKey)}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function StoresManagementPage() {
  const t = useT();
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
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "expiring" | "unpaid" | "blocked" | "expired"
  >("all");
  const [saving, setSaving] = useState(false);

  // Create store modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [createForm, setCreateForm] = useState<{
    name: string;
    ownerName: string;
    phone: string;
    address: string;
    plan: string;
    maxUsers: number;
    allowedModules: string[] | null;
    expiresAt: string;
    adminName: string;
    adminEmail: string;
    adminPassword: string;
  }>({
    name: "",
    ownerName: "",
    phone: "",
    address: "",
    plan: "Start",
    maxUsers: SAAS_PLANS.Start.maxUsers,
    allowedModules: [...SAAS_PLANS.Start.modules],
    expiresAt: addMonthsIso(1),
    adminName: "",
    adminEmail: "",
    adminPassword: "",
  });

  // SaaS payments state
  const [payments, setPayments] = useState<SaasPayment[]>([]);
  const [paymentsSummary, setPaymentsSummary] = useState({
    totalAmount: 0,
    thisMonthAmount: 0,
    count: 0,
  });
  const [paymentsTableMissing, setPaymentsTableMissing] = useState(false);
  const [paymentStoreFilter, setPaymentStoreFilter] = useState<string>("all");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentForm, setPaymentForm] = useState<{
    storeId: string;
    plan: string;
    months: number;
    amount: number;
    paymentMethod: "Naqd" | "Karta" | "O'tkazma";
    paidAt: string;
    extendSubscription: boolean;
    note: string;
  }>({
    storeId: "",
    plan: "Start",
    months: 1,
    amount: SAAS_PLANS.Start.monthlyPrice,
    paymentMethod: "Naqd",
    paidAt: new Date().toISOString().split("T")[0],
    extendSubscription: true,
    note: "",
  });

  const loadPayments = async () => {
    try {
      const res = await storesApi.getPayments();
      setPayments(res.payments || []);
      setPaymentsSummary(res.summary || { totalAmount: 0, thisMonthAmount: 0, count: 0 });
      setPaymentsTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  // SaaS Broadcast announcements state
  const [announcements, setAnnouncements] = useState<SaasAnnouncement[]>([]);
  const [announcementsTableMissing, setAnnouncementsTableMissing] = useState(false);
  const [annOpen, setAnnOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<SaasAnnouncement | null>(null);
  const [savingAnn, setSavingAnn] = useState(false);
  const [annForm, setAnnForm] = useState<{
    title: string;
    message: string;
    severity: "info" | "warning" | "urgent";
    targetStoreId: string;
    expiresAt: string;
  }>({
    title: "",
    message: "",
    severity: "info",
    targetStoreId: "all",
    expiresAt: "",
  });

  const loadAnnouncements = async () => {
    try {
      const res = await storesApi.getAnnouncements();
      setAnnouncements(res.announcements || []);
      setAnnouncementsTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  // SaaS Super Admin isolated audit log state
  const [auditLogs, setAuditLogs] = useState<SaasAuditLog[]>([]);
  const [auditTableMissing, setAuditTableMissing] = useState(false);
  const [auditSearch, setAuditSearch] = useState("");
  const [auditActionFilter, setAuditActionFilter] = useState("all");

  const loadAuditLogs = async () => {
    try {
      const res = await storesApi.getAuditLogs();
      setAuditLogs(res.logs || []);
      setAuditTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  // Dynamic SaaS Plans state
  const defaultPlansList = useMemo<SaasPlanConfig[]>(
    () =>
      Object.entries(SAAS_PLANS).map(([id, p]) => ({
        id,
        label: p.label,
        monthlyPrice: p.monthlyPrice,
        maxUsers: p.maxUsers,
        description: p.description,
        modules: [...p.modules],
      })),
    [],
  );
  const [plans, setPlans] = useState<SaasPlanConfig[]>(defaultPlansList);
  const [plansTableMissing, setPlansTableMissing] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SaasPlanConfig | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState<{
    label: string;
    monthlyPrice: number;
    maxUsers: number;
    description: string;
    modules: string[];
  }>({
    label: "",
    monthlyPrice: 200000,
    maxUsers: 5,
    description: "",
    modules: [],
  });

  const plansMap = useMemo<Record<string, SaasPlanConfig>>(() => {
    const map: Record<string, SaasPlanConfig> = {};
    for (const p of plans.length ? plans : defaultPlansList) {
      map[p.id] = p;
    }
    return map;
  }, [plans, defaultPlansList]);

  const loadPlans = async () => {
    try {
      const res = await storesApi.getPlans();
      if (Array.isArray(res.plans) && res.plans.length > 0) {
        setPlans(res.plans);
      }
      setPlansTableMissing(Boolean(res.tableMissing));
    } catch {
      // fallback to defaultPlansList
    }
  };

  // Support Tickets state
  const [tickets, setTickets] = useState<SaasTicket[]>([]);
  const [ticketsTableMissing, setTicketsTableMissing] = useState(false);
  const [ticketStatusFilter, setTicketStatusFilter] = useState<"all" | SaasTicketStatus>("all");
  const [editingTicket, setEditingTicket] = useState<SaasTicket | null>(null);
  const [ticketStatusInput, setTicketStatusInput] = useState<SaasTicketStatus>("Jarayonda");
  const [ticketReplyInput, setTicketReplyInput] = useState("");
  const [savingTicket, setSavingTicket] = useState(false);

  const loadTickets = async () => {
    try {
      const res = await storesApi.getTickets();
      setTickets(res.tickets || []);
      setTicketsTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  const openTicketsCount = useMemo(
    () => tickets.filter((tk) => tk.status !== "Hal qilindi").length,
    [tickets],
  );

  const filteredTickets = useMemo(() => {
    if (ticketStatusFilter === "all") return tickets;
    return tickets.filter((tk) => tk.status === ticketStatusFilter);
  }, [tickets, ticketStatusFilter]);

  useEffect(() => {
    void loadPayments();
    void loadAnnouncements();
    void loadAuditLogs();
    void loadPlans();
    void loadTickets();
  }, []);

  const openCreateModal = () => {
    const startPlan = plansMap.Start ?? defaultPlansList[0];
    setCreateForm({
      name: "",
      ownerName: "",
      phone: "",
      address: "",
      plan: startPlan?.id || "Start",
      maxUsers: startPlan?.maxUsers ?? SAAS_PLANS.Start.maxUsers,
      allowedModules: startPlan ? [...startPlan.modules] : [...SAAS_PLANS.Start.modules],
      expiresAt: addMonthsIso(1),
      adminName: "",
      adminEmail: "",
      adminPassword: "",
    });
    setCreateOpen(true);
  };

  const openEditPlan = (p: SaasPlanConfig) => {
    setEditingPlan(p);
    setPlanForm({
      label: p.label,
      monthlyPrice: p.monthlyPrice,
      maxUsers: p.maxUsers,
      description: p.description || "",
      modules: [...p.modules],
    });
  };

  const handleSavePlan = async () => {
    if (!editingPlan) return;
    if (!planForm.label.trim()) {
      toast.error("Tarif nomini kiriting");
      return;
    }
    setSavingPlan(true);
    try {
      await storesApi.updatePlan(editingPlan.id, {
        label: planForm.label.trim(),
        monthlyPrice: Math.max(0, Number(planForm.monthlyPrice) || 0),
        maxUsers: Math.max(0, Number(planForm.maxUsers) || 0),
        description: planForm.description.trim(),
        modules: planForm.modules,
      });
      toast.success(`"${planForm.label.trim()}" tarifi yangilandi`);
      setEditingPlan(null);
      await loadPlans();
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingPlan(false);
    }
  };

  const openTicketReply = (tk: SaasTicket) => {
    setEditingTicket(tk);
    setTicketStatusInput(tk.status === "Kutilmoqda" ? "Jarayonda" : tk.status);
    setTicketReplyInput(tk.adminReply || "");
  };

  const handleSaveTicket = async () => {
    if (!editingTicket) return;
    setSavingTicket(true);
    try {
      await storesApi.updateTicket(editingTicket.id, {
        status: ticketStatusInput,
        adminReply: ticketReplyInput.trim(),
      });
      toast.success("Murojaat yangilandi");
      setEditingTicket(null);
      await loadTickets();
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingTicket(false);
    }
  };

  const handleDeleteTicket = async (tk: SaasTicket) => {
    const ok = await confirm({
      title: "Murojaatni o'chirish",
      description: `"${tk.subject}" murojaatini o'chirasizmi?`,
      destructive: true,
      confirmText: "O'chirish",
    });
    if (!ok) return;
    try {
      await storesApi.deleteTicket(tk.id);
      toast.success("Murojaat o'chirildi");
      await loadTickets();
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  // Edit store modal state
  const [editingStore, setEditingStore] = useState<StoreTenant | null>(null);

  // Details modal state ("Batafsil")
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [storeDetails, setStoreDetails] = useState<StoreDetails | null>(null);
  const [resetUser, setResetUser] = useState<StoreEmployeeSummary | null>(null);
  const [resetPass, setResetPass] = useState("");
  const [showResetPass, setShowResetPass] = useState(false);
  const [savingUserAction, setSavingUserAction] = useState(false);
  const [editForm, setEditForm] = useState<{
    name: string;
    ownerName: string;
    phone: string;
    address: string;
    plan: string;
    maxUsers: number;
    allowedModules: string[] | null;
    expiresAt: string;
    active: boolean;
    note: string;
  }>({
    name: "",
    ownerName: "",
    phone: "",
    address: "",
    plan: "Start",
    maxUsers: 10,
    allowedModules: null,
    expiresAt: "",
    active: true,
    note: "",
  });

  const stats = useMemo(() => {
    const total = stores.length;
    const blocked = stores.filter((s) => !s.active).length;
    const expired = stores.filter((s) => s.active && isExpiredDate(s.expiresAt)).length;
    const active = stores.filter((s) => s.active && !isExpiredDate(s.expiresAt)).length;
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
      const expired = isExpiredDate(s.expiresAt);
      const daysLeft = daysUntilExpiry(s.expiresAt);
      const isExpiringSoon = s.active && daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
      if (statusFilter === "active" && (!s.active || expired)) return false;
      if (statusFilter === "expiring" && !isExpiringSoon) return false;
      if (statusFilter === "unpaid" && (!s.active || Boolean(s.paidThisMonth))) return false;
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
        allowedModules: createForm.allowedModules,
        expiresAt: createForm.expiresAt.trim() ? createForm.expiresAt.trim() : null,
        active: true,
        adminName: createForm.adminName.trim(),
        adminEmail: createForm.adminEmail.trim().toLowerCase(),
        adminPassword: createForm.adminPassword,
      });
      toast.success(`"${createForm.name.trim()}" do'koni muvaffaqiyatli yaratildi`);
      setCreateOpen(false);
      const startPlan = plansMap.Start ?? defaultPlansList[0];
      setCreateForm({
        name: "",
        ownerName: "",
        phone: "",
        address: "",
        plan: "Start",
        maxUsers: startPlan?.maxUsers ?? SAAS_PLANS.Start.maxUsers,
        allowedModules: startPlan ? [...startPlan.modules] : [...SAAS_PLANS.Start.modules],
        expiresAt: addMonthsIso(1),
        adminName: "",
        adminEmail: "",
        adminPassword: "",
      });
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
      allowedModules: Array.isArray(s.allowedModules) ? [...s.allowedModules] : null,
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
        allowedModules: editForm.allowedModules,
        expiresAt: editForm.expiresAt.trim() ? editForm.expiresAt.trim() : null,
        active: editForm.active,
        note: editForm.note.trim(),
      });
      toast.success("Do'kon ma'lumotlari yangilandi");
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
      toast.success(!s.active ? `"${s.name}" faollashtirildi` : `"${s.name}" vaqtincha bloklandi`);
      void loadAuditLogs();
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
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleEnterStore = async (s: StoreTenant) => {
    await switchActiveStore(s.id);
    toast.success(`"${s.name}" tekshirish rejimiga kirildi`);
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
      const updated = await storesApi.updateUser(storeDetails.id, emp.id, {
        active: !emp.active,
      });
      setStoreDetails((prev) =>
        prev ? { ...prev, users: prev.users.map((u) => (u.id === emp.id ? updated : u)) } : prev,
      );
      toast.success(
        updated.active ? `${emp.name} faollashtirildi` : `${emp.name} vaqtincha bloklandi`,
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
      toast.error("Yangi parol kamida 4 ta belgidan iborat bo'lishi kerak");
      return;
    }
    setSavingUserAction(true);
    try {
      await storesApi.updateUser(storeDetails.id, resetUser.id, {
        password: resetPass.trim(),
      });
      toast.success(`"${resetUser.name}" paroli muvaffaqiyatli yangilandi`);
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

  const openPaymentModal = (store?: StoreTenant) => {
    const targetStore = store || stores[0];
    const planKey = targetStore?.plan && plansMap[targetStore.plan] ? targetStore.plan : "Start";
    setPaymentForm({
      storeId: targetStore?.id || "",
      plan: planKey,
      months: 1,
      amount: plansMap[planKey]?.monthlyPrice ?? SAAS_PLANS.Start.monthlyPrice,
      paymentMethod: "Naqd",
      paidAt: new Date().toISOString().split("T")[0],
      extendSubscription: true,
      note: "",
    });
    setPaymentOpen(true);
  };

  const handleSavePayment = async () => {
    if (!paymentForm.storeId) {
      toast.error("Do'konni tanlang");
      return;
    }
    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) {
      toast.error("To'lov summasi 0 dan katta bo'lishi kerak");
      return;
    }
    setSavingPayment(true);
    try {
      await storesApi.createPayment(paymentForm.storeId, {
        amount: Number(paymentForm.amount),
        months: Number(paymentForm.months),
        plan: paymentForm.plan,
        paymentMethod: paymentForm.paymentMethod,
        paidAt: paymentForm.paidAt,
        extendSubscription: paymentForm.extendSubscription,
        note: paymentForm.note.trim(),
      });
      toast.success("Obuna to'lovi saqlandi");
      setPaymentOpen(false);
      await Promise.all([loadStores(), loadPayments(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async (p: SaasPayment) => {
    const ok = await confirm({
      title: "To'lov yozuvini o'chirish",
      description: `${p.storeName} — ${formatSom(p.amount)} (${formatDate(p.paidAt)}) to'lovini o'chirmoqchimisiz?`,
      destructive: true,
      confirmText: "O'chirish",
    });
    if (!ok) return;
    try {
      await storesApi.deletePayment(p.id);
      toast.success("To'lov yozuvi o'chirildi");
      await Promise.all([loadStores(), loadPayments(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const filteredPayments = useMemo(() => {
    if (paymentStoreFilter === "all") return payments;
    return payments.filter((p) => p.storeId === paymentStoreFilter);
  }, [payments, paymentStoreFilter]);

  const paymentsChartData = useMemo(() => {
    const now = new Date();
    const monthsList: { ym: string; label: string; summa: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("uz-UZ", { month: "short", year: "2-digit" });
      const summa = payments
        .filter((p) => String(p.paidAt || "").slice(0, 7) === ym)
        .reduce((acc, p) => acc + Number(p.amount || 0), 0);
      monthsList.push({ ym, label, summa });
    }
    return monthsList;
  }, [payments]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (auditActionFilter !== "all" && l.action !== auditActionFilter) return false;
      if (!q) return true;
      return (
        l.summary.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        (l.targetStoreName || "").toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, auditActionFilter]);

  const handleExportPaymentsExcel = () => {
    if (filteredPayments.length === 0) {
      toast.error("Eksport qilish uchun to'lovlar mavjud emas");
      return;
    }
    const rows = filteredPayments.map((p) => ({
      paidAt: formatDate(p.paidAt),
      storeName: p.storeName || "—",
      plan: p.plan,
      months: p.months > 0 ? `+${p.months} oy` : "Bir martalik",
      paymentMethod: p.paymentMethod,
      amount: p.amount,
      note: p.note || "—",
    }));
    exportToExcel(
      rows,
      [
        { label: "Sana", key: "paidAt" },
        { label: "Do'kon", key: "storeName" },
        { label: "Tarif", key: "plan" },
        { label: "Muddat", key: "months" },
        { label: "To'lov usuli", key: "paymentMethod" },
        { label: "Summa (so'm)", key: "amount" },
        { label: "Izoh", key: "note" },
      ],
      "SaaS Obuna To'lovlari Tarixi",
      `saas-tolovlar-${new Date().toISOString().split("T")[0]}.xls`,
    );
    toast.success("Excel fayl yuklandi");
  };

  const handleClearAuditLogs = async () => {
    const ok = await confirm({
      title: "SaaS Audit jurnalini tozalash",
      description:
        "Faqat Super Admin harakatlari tarixi tozalanadi (do'konlarning audit jurnallariga ta'sir qilmaydi). Davom etasizmi?",
      destructive: true,
      confirmText: "Tozalash",
    });
    if (!ok) return;
    try {
      await storesApi.clearAuditLogs();
      setAuditLogs([]);
      toast.success("SaaS audit jurnali tozalandi");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const openCreateAnnouncement = () => {
    setEditingAnn(null);
    setAnnForm({ title: "", message: "", severity: "info", targetStoreId: "all", expiresAt: "" });
    setAnnOpen(true);
  };

  const openEditAnnouncement = (a: SaasAnnouncement) => {
    setEditingAnn(a);
    setAnnForm({
      title: a.title,
      message: a.message,
      severity: a.severity || "info",
      targetStoreId: a.targetStoreId || "all",
      expiresAt: a.expiresAt ? String(a.expiresAt).slice(0, 10) : "",
    });
    setAnnOpen(true);
  };

  const handleSaveAnnouncement = async () => {
    if (!annForm.title.trim() || !annForm.message.trim()) {
      toast.error("E'lon sarlavhasi va matnini kiriting");
      return;
    }
    setSavingAnn(true);
    const payload = {
      title: annForm.title.trim(),
      message: annForm.message.trim(),
      severity: annForm.severity,
      targetStoreId: annForm.targetStoreId === "all" ? null : annForm.targetStoreId,
      expiresAt: annForm.expiresAt.trim() ? annForm.expiresAt.trim() : null,
    };
    try {
      if (editingAnn) {
        await storesApi.updateAnnouncement(editingAnn.id, payload);
        toast.success("E'lon muvaffaqiyatli yangilandi");
      } else {
        await storesApi.createAnnouncement({ ...payload, active: true });
        toast.success("E'lon muvaffaqiyatli yuborildi");
      }
      setAnnOpen(false);
      setEditingAnn(null);
      setAnnForm({ title: "", message: "", severity: "info", targetStoreId: "all", expiresAt: "" });
      await Promise.all([loadAnnouncements(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingAnn(false);
    }
  };

  const handleToggleAnnouncement = async (a: SaasAnnouncement) => {
    try {
      const updated = await storesApi.updateAnnouncement(a.id, { active: !a.active });
      setAnnouncements((prev) => prev.map((x) => (x.id === a.id ? updated : x)));
      toast.success(updated.active ? "E'lon faollashtirildi" : "E'lon to'xtatildi");
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleDeleteAnnouncement = async (a: SaasAnnouncement) => {
    const ok = await confirm({
      title: "E'lonni o'chirish",
      description: `"${a.title}" e'lonini o'chirmoqchimisiz?`,
      destructive: true,
      confirmText: "O'chirish",
    });
    if (!ok) return;
    try {
      await storesApi.deleteAnnouncement(a.id);
      toast.success("E'lon o'chirildi");
      await Promise.all([loadAnnouncements(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      {confirmNode}
      <PageHeader
        showBack={false}
        title="Do'konlar boshqaruvi (SaaS)"
        subtitle="Barcha ulangan do'konlar, obuna muddati, to'lovlar va xodimlar nazorati"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void loadStores();
                void loadPayments();
                void loadAnnouncements();
                void loadAuditLogs();
                void loadPlans();
                void loadTickets();
              }}
            >
              Yangilash
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openCreateAnnouncement()}
              className="gap-1.5"
            >
              <Megaphone className="h-4 w-4 text-primary" />
              E&apos;lon yuborish
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openPaymentModal()}
              className="gap-1.5"
              disabled={stores.length === 0}
            >
              <Banknote className="h-4 w-4 text-emerald-500" />
              To&apos;lov qabul qilish
            </Button>
            <Button size="sm" onClick={openCreateModal} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Yangi do&apos;kon ochish
            </Button>
          </div>
        }
      />

      {/* SaaS KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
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
          label="Blok / Muddati tugagan"
          value={`${stats.blocked + stats.expired} ta`}
          hint={`${stats.blocked} blok · ${stats.expired} tugagan`}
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
        <StatCard
          label="Shu oylik tushum"
          value={formatSom(paymentsSummary.thisMonthAmount)}
          hint={`Jami: ${formatSom(paymentsSummary.totalAmount)}`}
          icon={Banknote}
          accent="success"
        />
      </div>

      <Tabs defaultValue="stores" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="stores" className="gap-1.5">
            <Store className="h-4 w-4" />
            Do&apos;konlar ({stores.length})
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-1.5">
            <CreditCard className="h-4 w-4 text-emerald-500" />
            Obuna to&apos;lovlari ({payments.length})
          </TabsTrigger>
          <TabsTrigger value="announcements" className="gap-1.5">
            <Megaphone className="h-4 w-4 text-primary" />
            E&apos;lonlar ({announcements.length})
          </TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5">
            <FileClock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            SaaS Audit ({auditLogs.length})
          </TabsTrigger>
          <TabsTrigger value="tickets" className="gap-1.5">
            <LifeBuoy className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            Murojaatlar ({tickets.length})
            {openTicketsCount > 0 && (
              <span className="ml-0.5 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                {openTicketsCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="plans" className="gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            Tariflar
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stores">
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
                onValueChange={(v) =>
                  setStatusFilter(
                    v as "all" | "active" | "expiring" | "unpaid" | "blocked" | "expired",
                  )
                }
              >
                <SelectTrigger className="w-full sm:w-64 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barchasi ({stores.length})</SelectItem>
                  <SelectItem value="active">Faol ({stats.active})</SelectItem>
                  <SelectItem value="expiring">Tez orada tugaydi ({stats.expiringSoon})</SelectItem>
                  <SelectItem value="unpaid">
                    Bu oy to&apos;lov qilmaganlar ({stats.unpaidThisMonth})
                  </SelectItem>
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
                      const daysLeft = daysUntilExpiry(s.expiresAt);
                      const expiringSoon =
                        s.active && !expired && daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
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
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <Badge variant="secondary">{s.plan || "Start"}</Badge>
                              {s.paidThisMonth ? (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                >
                                  Shu oy to&apos;langan
                                </Badge>
                              ) : (
                                s.active && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                  >
                                    To&apos;lov kutilmoqda
                                  </Badge>
                                )
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {s.expiresAt ? (
                                  <span className={expired ? "text-destructive font-medium" : ""}>
                                    {formatDate(s.expiresAt)}
                                  </span>
                                ) : (
                                  <span>Cheksiz</span>
                                )}
                              </span>
                              {expiringSoon && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                >
                                  <AlertTriangle className="h-2.5 w-2.5 mr-1 text-amber-600 dark:text-amber-400" />
                                  {daysLeft === 0 ? "Bugun tugaydi" : `${daysLeft} kun qoldi`}
                                </Badge>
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
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              Oxirgi sotuv: {s.lastSaleDate ? formatDate(s.lastSaleDate) : "Yo'q"}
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
                                  className="text-[10px] border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                >
                                  <Clock className="h-3 w-3 mr-1" />
                                  Muddati tugagan
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                >
                                  Faol
                                </Badge>
                              )}
                            </div>
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap space-x-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-xs gap-1"
                              onClick={() => openPaymentModal(s)}
                              title="Obuna to'lovini qabul qilish va muddatni uzaytirish"
                            >
                              <Banknote className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              To&apos;lov
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-xs gap-1"
                              onClick={() => void openDetails(s)}
                              title="Do'kon statistikasi va xodimlarini ko'rish"
                            >
                              <Info className="h-3.5 w-3.5" />
                              Batafsil
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs gap-1"
                              onClick={() => void handleEnterStore(s)}
                              title="Tekshirish rejimi: do'kon menyularini vaqtincha ochish"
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
                                <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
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

          {/* Top do'konlar & Umumiy tizim analitikasi */}
          {stores.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
              <Card className="p-4 sm:p-5 rounded-2xl border-border/60 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-500" />
                    Top do&apos;konlar (Savdo hajmi bo&apos;yicha)
                  </h3>
                  <span className="text-[11px] text-muted-foreground">Top 5</span>
                </div>
                <div className="space-y-3">
                  {stats.topStores.map((st, idx) => {
                    const maxAmount = Math.max(1, stats.topStores[0]?.totalSalesAmount || 1);
                    const pct = Math.min(
                      100,
                      Math.round(((st.totalSalesAmount || 0) / maxAmount) * 100),
                    );
                    return (
                      <div key={st.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-bold shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-medium truncate">{st.name}</span>
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              {st.plan || "Start"}
                            </Badge>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatSom(st.totalSalesAmount || 0)}
                            </span>
                            <span className="text-[10px] text-muted-foreground ml-1.5">
                              ({st.salesCount || 0} chek)
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card className="p-4 sm:p-5 rounded-2xl border-border/60 space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  Umumiy tizim ko&apos;rsatkichlari
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
                    <div className="text-[11px] text-muted-foreground">
                      Jami do&apos;kon savdosi
                    </div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {formatSom(stats.totalTurnover)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
                    <div className="text-[11px] text-muted-foreground">Jami cheklar / Tovarlar</div>
                    <div className="text-sm font-bold tabular-nums mt-0.5">
                      {stats.totalSalesCount} chek · {stats.totalProductsCount} xil
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5" />
                      Tariflar bo&apos;yicha taqsimot
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Bu oy to&apos;lamagan: {stats.unpaidThisMonth} ta
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline" className="text-xs">
                      Start: {stats.planCounts.Start} ta
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      Pro: {stats.planCounts.Pro} ta
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      Business: {stats.planCounts.Business} ta
                    </Badge>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          <Card className="p-4 sm:p-5 rounded-2xl border-border/60">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  So&apos;nggi 6 oylik SaaS tushumi
                </h3>
                <p className="text-xs text-muted-foreground">
                  Do&apos;konlardan obuna uchun qabul qilingan oylik to&apos;lovlar dinamikasi
                </p>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-muted-foreground">Jami tushum</div>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatSom(paymentsSummary.totalAmount)}
                </div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={paymentsChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} />
                <YAxis
                  stroke="var(--muted-foreground)"
                  fontSize={11}
                  tickFormatter={(value) =>
                    value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : `${Math.round(value / 1e3)}k`
                  }
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--foreground)",
                  }}
                  formatter={(value: number) => [formatSom(value), "Tushum"]}
                />
                <Bar dataKey="summa" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card className="rounded-2xl border-border/60">
            {paymentsTableMissing && (
              <div className="m-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                <span>
                  Supabase bazasida <code>saas_payments</code> jadvali topilmadi.{" "}
                  <code>backend/migrations/05_saas_billing.sql</code> faylini Supabase SQL Editor da
                  ishga tushiring.
                </span>
              </div>
            )}

            <div className="p-4 border-b flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className="text-muted-foreground">Shu oylik tushum: </span>
                  <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                    {formatSom(paymentsSummary.thisMonthAmount)}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Jami tushum: </span>
                  <strong className="text-sm">{formatSom(paymentsSummary.totalAmount)}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select value={paymentStoreFilter} onValueChange={setPaymentStoreFilter}>
                  <SelectTrigger className="w-full sm:w-52 h-9 text-xs">
                    <SelectValue placeholder="Do'kon bo'yicha" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha do&apos;konlar</SelectItem>
                    {stores.map((st) => (
                      <SelectItem key={st.id} value={st.id}>
                        {st.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportPaymentsExcel}
                  disabled={filteredPayments.length === 0}
                  className="gap-1.5 shrink-0"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Excel
                </Button>
                <Button
                  size="sm"
                  onClick={() => openPaymentModal()}
                  disabled={stores.length === 0}
                  className="gap-1.5 shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  To&apos;lov qo&apos;shish
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sana</TableHead>
                    <TableHead>Do&apos;kon</TableHead>
                    <TableHead>Tarif & Muddat</TableHead>
                    <TableHead>To&apos;lov usuli</TableHead>
                    <TableHead>Summa</TableHead>
                    <TableHead>Izoh</TableHead>
                    <TableHead className="text-right">Amallar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayments.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="text-center py-10 text-muted-foreground text-sm"
                      >
                        Hozircha obuna to&apos;lovlari qayd etilmagan
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredPayments.map((p) => (
                      <TableRow key={p.id} className="hover:bg-muted/30">
                        <TableCell className="text-xs whitespace-nowrap">
                          {formatDate(p.paidAt)}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{p.storeName || "—"}</TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="secondary" className="mr-1.5">
                            {p.plan}
                          </Badge>
                          <span className="text-muted-foreground">
                            {p.months > 0 ? `+${p.months} oy` : "Bir martalik"}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="outline" className="text-[10px]">
                            {p.paymentMethod}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatSom(p.amount)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {p.note || "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => void handleDeletePayment(p)}
                            title="To'lovni o'chirish"
                          >
                            <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="announcements">
          <Card className="rounded-2xl border-border/60">
            {announcementsTableMissing && (
              <div className="m-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                <span>
                  Supabase bazasida <code>saas_announcements</code> jadvali topilmadi.{" "}
                  <code>backend/migrations/06_saas_announcements.sql</code> faylini Supabase SQL
                  Editor da ishga tushiring.
                </span>
              </div>
            )}

            <div className="p-4 border-b flex items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground">
                Barcha do&apos;konlarga yoki tanlangan do&apos;konga tizim ichida bildirishnoma
                chiqarish
              </div>
              <Button
                size="sm"
                onClick={() => openCreateAnnouncement()}
                className="gap-1.5 shrink-0"
              >
                <Plus className="h-4 w-4" />
                Yangi e&apos;lon yuborish
              </Button>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sarlavha & Xabar</TableHead>
                    <TableHead>Manzil</TableHead>
                    <TableHead>Muhimlik</TableHead>
                    <TableHead>Muddat</TableHead>
                    <TableHead>Holat</TableHead>
                    <TableHead className="text-right">Amallar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {announcements.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="text-center py-10 text-muted-foreground text-sm"
                      >
                        Hozircha e&apos;lonlar yuborilmagan
                      </TableCell>
                    </TableRow>
                  ) : (
                    announcements.map((a) => (
                      <TableRow key={a.id} className="hover:bg-muted/30">
                        <TableCell className="max-w-xs">
                          <div className="font-semibold text-xs">{a.title}</div>
                          <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                            {a.message}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="outline" className="text-[10px]">
                            {a.targetStoreName || "Barcha do'konlar"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge
                            variant={a.severity === "urgent" ? "destructive" : "secondary"}
                            className={`text-[10px] ${
                              a.severity === "warning"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                : ""
                            }`}
                          >
                            {a.severity === "urgent"
                              ? "Shoshilinch"
                              : a.severity === "warning"
                                ? "Ogohlantirish"
                                : "Oddiy"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {a.expiresAt ? formatDate(a.expiresAt) : "Cheksiz"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={a.active}
                              onCheckedChange={() => void handleToggleAnnouncement(a)}
                              aria-label="E'lonni yoqish yoki o'chirish"
                            />
                            <span className="text-xs text-muted-foreground">
                              {a.active ? "Faol" : "O'chirilgan"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap space-x-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => openEditAnnouncement(a)}
                            title="E'lonni tahrirlash"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => void handleDeleteAnnouncement(a)}
                            title="E'lonni o'chirish"
                          >
                            <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card className="rounded-2xl border-border/60">
            {auditTableMissing && (
              <div className="m-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Supabase bazasida <code>saas_audit_logs</code> jadvali topilmadi.{" "}
                  <code>backend/migrations/07_saas_enhancements.sql</code> faylini Supabase SQL
                  Editor da ishga tushiring.
                </span>
              </div>
            )}

            <div className="p-4 border-b space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-muted-foreground">
                  Faqat Super Admin harakatlari tarixi (har bir do&apos;konning ichki audit
                  jurnalidan mutlaqo alohida saqlanadi).
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleClearAuditLogs()}
                  disabled={auditLogs.length === 0}
                  className="gap-1.5 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                  Tozalash
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Harakat, do'kon yoki admin ismi..."
                    className="pl-9 h-9"
                  />
                </div>
                <Select value={auditActionFilter} onValueChange={setAuditActionFilter}>
                  <SelectTrigger className="w-full sm:w-52 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha amallar ({auditLogs.length})</SelectItem>
                    {Object.entries(SAAS_AUDIT_LABELS).map(([k, meta]) => (
                      <SelectItem key={k} value={k}>
                        {meta.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vaqt</TableHead>
                    <TableHead>Super Admin</TableHead>
                    <TableHead>Amal</TableHead>
                    <TableHead>Do&apos;kon</TableHead>
                    <TableHead>Tafsilot</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAuditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center py-10 text-muted-foreground text-sm"
                      >
                        SaaS audit yozuvlari topilmadi
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAuditLogs.map((l) => {
                      const meta = SAAS_AUDIT_LABELS[l.action] || {
                        label: l.action,
                        cls: "bg-muted text-foreground",
                      };
                      return (
                        <TableRow key={l.id} className="hover:bg-muted/30">
                          <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatDateTime(l.ts)}
                          </TableCell>
                          <TableCell className="text-xs font-medium">{l.actorName}</TableCell>
                          <TableCell className="text-xs">
                            <Badge className={`text-[10px] border-none ${meta.cls}`}>
                              {meta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {l.targetStoreName || "—"}
                          </TableCell>
                          <TableCell className="text-xs">{l.summary}</TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 5: Murojaatlar (Support Tickets) */}
        <TabsContent value="tickets" className="space-y-4">
          {ticketsTableMissing && (
            <Card className="p-4 border-amber-500/40 bg-amber-500/5">
              <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  Supabase bazasida <code className="font-mono">saas_tickets</code> jadvali
                  topilmadi.{" "}
                  <code className="font-mono">
                    backend/migrations/08_saas_support_and_plans.sql
                  </code>{" "}
                  skriptini Supabase SQL Editor&apos;da ishga tushiring.
                </div>
              </div>
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <LifeBuoy className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  Do&apos;konlardan kelgan murojaatlar
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Savollar, xatolik xabarlari va tarifni oshirish so&apos;rovlari (faol:{" "}
                  {openTicketsCount} ta)
                </p>
              </div>
              <Select
                value={ticketStatusFilter}
                onValueChange={(v) => setTicketStatusFilter(v as "all" | SaasTicketStatus)}
              >
                <SelectTrigger className="w-full sm:w-48 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barchasi ({tickets.length})</SelectItem>
                  <SelectItem value="Kutilmoqda">Kutilmoqda</SelectItem>
                  <SelectItem value="Jarayonda">Jarayonda</SelectItem>
                  <SelectItem value="Hal qilindi">Hal qilindi</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sana</TableHead>
                    <TableHead>Do&apos;kon / Admin</TableHead>
                    <TableHead>Turi</TableHead>
                    <TableHead>Murojaat va javob</TableHead>
                    <TableHead>Holat</TableHead>
                    <TableHead className="text-right">Amallar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTickets.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="text-center py-10 text-muted-foreground text-sm"
                      >
                        Murojaatlar topilmadi
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTickets.map((tk) => {
                      const statusCls =
                        tk.status === "Hal qilindi"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : tk.status === "Jarayonda"
                            ? "bg-primary/15 text-primary"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-300";
                      return (
                        <TableRow key={tk.id} className="hover:bg-muted/30 align-top">
                          <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatDateTime(tk.createdAt)}
                          </TableCell>
                          <TableCell className="text-xs">
                            <p className="font-semibold text-foreground">{tk.storeName}</p>
                            <p className="text-[11px] text-muted-foreground">{tk.userName}</p>
                          </TableCell>
                          <TableCell className="text-xs">
                            <Badge variant="outline" className="text-[10px]">
                              {tk.category}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs max-w-md space-y-1.5">
                            <p className="font-medium text-foreground">{tk.subject}</p>
                            <p className="text-muted-foreground whitespace-pre-wrap break-words">
                              {tk.message}
                            </p>
                            {tk.adminReply && (
                              <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 text-[11px]">
                                <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                  Javobingiz:{" "}
                                </span>
                                <span className="text-foreground whitespace-pre-wrap">
                                  {tk.adminReply}
                                </span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            <Badge className={`text-[10px] border-none ${statusCls}`}>
                              {tk.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs gap-1"
                                onClick={() => openTicketReply(tk)}
                              >
                                <Send className="h-3 w-3" />
                                Javob / Holat
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive"
                                onClick={() => void handleDeleteTicket(tk)}
                                title="O'chirish"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 6: Tariflar va limitlar */}
        <TabsContent value="plans" className="space-y-4">
          {plansTableMissing && (
            <Card className="p-4 border-amber-500/40 bg-amber-500/5">
              <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  Supabase bazasida <code className="font-mono">saas_plans</code> jadvali topilmadi.{" "}
                  Hozir standart qiymatlar ko&apos;rsatilmoqda — paneldan saqlash uchun{" "}
                  <code className="font-mono">
                    backend/migrations/08_saas_support_and_plans.sql
                  </code>{" "}
                  skriptini Supabase SQL Editor&apos;da ishga tushiring.
                </div>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(plans.length ? plans : defaultPlansList).map((p) => {
              const storeCount = stores.filter((s) => (s.plan || "Start") === p.id).length;
              return (
                <Card key={p.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-foreground">{p.label}</h3>
                        <p className="text-xs text-muted-foreground">{storeCount} ta do&apos;kon</p>
                      </div>
                      <Badge className="bg-primary/15 text-primary border-none text-xs px-2.5 py-0.5">
                        {p.maxUsers === 0 ? "Cheksiz xodim" : `${p.maxUsers} xodim`}
                      </Badge>
                    </div>

                    <p className="text-2xl font-extrabold text-foreground tabular-nums">
                      {formatSom(p.monthlyPrice)}
                      <span className="text-xs font-normal text-muted-foreground"> / oy</span>
                    </p>

                    {p.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {p.description}
                      </p>
                    )}

                    <div className="pt-2 border-t border-border/70">
                      <p className="text-[11px] font-medium text-muted-foreground mb-2">
                        Standart modullar ({p.modules.length} ta bo&apos;lim):
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {PERMISSION_MODULES.filter((m) => p.modules.includes(m.path)).map((m) => (
                          <Badge
                            key={m.path}
                            variant="secondary"
                            className="text-[10px] font-normal"
                          >
                            {t(m.labelKey)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5"
                    onClick={() => openEditPlan(p)}
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Tarifni tahrirlash
                  </Button>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/40 dark:bg-background/40 border border-border">
              <div>
                <Label className="text-xs">Tarif</Label>
                <Select
                  value={createForm.plan}
                  onValueChange={(v) => {
                    const preset = plansMap[v];
                    setCreateForm({
                      ...createForm,
                      plan: v,
                      maxUsers: preset ? preset.maxUsers : createForm.maxUsers,
                      allowedModules: preset ? [...preset.modules] : createForm.allowedModules,
                    });
                  }}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(plans.length ? plans : defaultPlansList).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label} ({p.maxUsers === 0 ? "Cheksiz" : `${p.maxUsers} xodim`} ·{" "}
                        {Math.round(p.monthlyPrice / 1000)}k)
                      </SelectItem>
                    ))}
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

            <StoreModulesSelector
              value={createForm.allowedModules}
              onChange={(mods) => setCreateForm({ ...createForm, allowedModules: mods })}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/40 dark:bg-background/40 border border-border">
              <div>
                <Label className="text-xs">Tarif</Label>
                <Select
                  value={editForm.plan}
                  onValueChange={(v) => {
                    const preset = plansMap[v];
                    setEditForm({
                      ...editForm,
                      plan: v,
                      maxUsers: preset ? preset.maxUsers : editForm.maxUsers,
                      allowedModules: preset ? [...preset.modules] : editForm.allowedModules,
                    });
                  }}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(plans.length ? plans : defaultPlansList).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label} ({p.maxUsers === 0 ? "Cheksiz" : `${p.maxUsers} xodim`} ·{" "}
                        {Math.round(p.monthlyPrice / 1000)}k)
                      </SelectItem>
                    ))}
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

            <StoreModulesSelector
              value={editForm.allowedModules}
              onChange={(mods) => setEditForm({ ...editForm, allowedModules: mods })}
              t={t}
            />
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

      {/* Do'kon batafsil ma'lumotlari modali */}
      <Dialog
        open={detailsOpen}
        onOpenChange={(open) => {
          setDetailsOpen(open);
          if (!open) {
            setStoreDetails(null);
            setResetUser(null);
            setResetPass("");
            setShowResetPass(false);
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Store className="h-5 w-5 text-primary" />
              <span>{storeDetails?.name || "Do'kon ma'lumotlari"}</span>
              {storeDetails && (
                <Badge
                  variant={storeDetails.active ? "outline" : "destructive"}
                  className={`text-xs ${
                    !storeDetails.active
                      ? ""
                      : isExpiredDate(storeDetails.expiresAt)
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {storeDetails.active
                    ? isExpiredDate(storeDetails.expiresAt)
                      ? "Muddati tugagan"
                      : "Faol"
                    : "Bloklangan"}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {storeDetails && (
            <div className="space-y-4">
              {/* Asosiy ma'lumotlar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3.5 text-xs">
                <div className="space-y-1">
                  <div className="text-muted-foreground">Egasi</div>
                  <div className="font-medium text-sm">{storeDetails.ownerName || "—"}</div>
                </div>
                <div className="space-y-1">
                  <div className="text-muted-foreground">Tarif & Tugash sanasi</div>
                  <div className="font-medium text-sm flex items-center gap-2">
                    <Badge variant="secondary">{storeDetails.plan || "Start"}</Badge>
                    <span>
                      {storeDetails.expiresAt ? formatDate(storeDetails.expiresAt) : "Cheksiz"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>{storeDetails.phone || "Telefon ko'rsatilmagan"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>{storeDetails.address || "Manzil ko'rsatilmagan"}</span>
                </div>
                {storeDetails.note && (
                  <div className="sm:col-span-2 pt-1 border-t text-muted-foreground">
                    Izoh: <span className="text-foreground">{storeDetails.note}</span>
                  </div>
                )}
              </div>

              {/* Ko'rsatkichlar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border p-3">
                  <div className="text-[11px] text-muted-foreground">Xodimlar</div>
                  <div className="text-base font-bold tabular-nums mt-0.5">
                    {storeDetails.usersCount ?? 0} /{" "}
                    {storeDetails.maxUsers > 0 ? storeDetails.maxUsers : "∞"}
                  </div>
                </div>
                <div className="rounded-xl border p-3">
                  <div className="text-[11px] text-muted-foreground">Tovarlar</div>
                  <div className="text-base font-bold tabular-nums mt-0.5">
                    {storeDetails.productsCount ?? 0} xil
                  </div>
                </div>
                <div className="rounded-xl border p-3">
                  <div className="text-[11px] text-muted-foreground">Sotuvlar</div>
                  <div className="text-base font-bold tabular-nums mt-0.5">
                    {storeDetails.salesCount ?? 0} ta
                  </div>
                </div>
                <div className="rounded-xl border p-3">
                  <div className="text-[11px] text-muted-foreground">Jami savdo</div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {formatSom(storeDetails.totalSalesAmount ?? 0)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground px-1">
                <span>Yaratilgan: {formatDateTime(storeDetails.createdAt)}</span>
                <span>
                  Oxirgi sotuv:{" "}
                  {storeDetails.lastSaleDate
                    ? formatDateTime(storeDetails.lastSaleDate)
                    : "Hali sotuv yo'q"}
                </span>
              </div>

              {/* Xodimlar ro'yxati */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <UserCheck className="h-3.5 w-3.5" />
                  Do&apos;kon xodimlari ({storeDetails.users?.length || 0})
                </div>

                {resetUser && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5" />
                        &quot;{resetUser.name}&quot; ({resetUser.email}) uchun yangi parol
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setResetUser(null);
                          setResetPass("");
                        }}
                        className="text-muted-foreground hover:text-foreground text-[11px]"
                      >
                        Bekor qilish
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={showResetPass ? "text" : "password"}
                          value={resetPass}
                          onChange={(e) => setResetPass(e.target.value)}
                          placeholder="Yangi parol (kamida 4 belgi)"
                          className="h-8 text-xs pr-8 bg-background"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetPass(!showResetPass)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          tabIndex={-1}
                        >
                          {showResetPass ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <Button
                        size="sm"
                        className="h-8 text-xs"
                        disabled={savingUserAction}
                        onClick={() => void handleResetEmployeePassword()}
                      >
                        {savingUserAction ? "Saqlanmoqda..." : "Saqlash"}
                      </Button>
                    </div>
                  </div>
                )}

                {detailsLoading ? (
                  <div className="flex items-center justify-center py-6 text-xs text-muted-foreground gap-2 border rounded-xl">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Xodimlar yuklanmoqda...
                  </div>
                ) : !storeDetails.users || storeDetails.users.length === 0 ? (
                  <div className="text-center py-5 text-xs text-muted-foreground border rounded-xl">
                    Bu do&apos;konga biriktirilgan xodimlar topilmadi
                  </div>
                ) : (
                  <div className="border rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="h-9 text-xs">Ism</TableHead>
                          <TableHead className="h-9 text-xs">Login</TableHead>
                          <TableHead className="h-9 text-xs">Lavozim</TableHead>
                          <TableHead className="h-9 text-xs">Holat</TableHead>
                          <TableHead className="h-9 text-xs text-right">Boshqarish</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {storeDetails.users.map((u) => (
                          <TableRow key={u.id}>
                            <TableCell className="py-2 text-xs font-medium">{u.name}</TableCell>
                            <TableCell className="py-2 text-xs font-mono text-muted-foreground">
                              {u.email}
                            </TableCell>
                            <TableCell className="py-2 text-xs">
                              <Badge variant="secondary" className="text-[10px]">
                                {u.role}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-2 text-xs">
                              <div className="flex items-center gap-1.5">
                                <Switch
                                  checked={u.active}
                                  disabled={savingUserAction}
                                  onCheckedChange={() => void handleToggleEmployeeActive(u)}
                                  aria-label="Xodim holatini o'zgartirish"
                                />
                                <Badge
                                  variant={u.active ? "outline" : "destructive"}
                                  className={`text-[10px] ${
                                    u.active
                                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : ""
                                  }`}
                                >
                                  {u.active ? "Faol" : "Nofaol"}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell className="py-2 text-xs text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] gap-1 px-2"
                                onClick={() => {
                                  setResetUser(u);
                                  setResetPass("");
                                  setShowResetPass(false);
                                }}
                                title="Xodim parolini tiklash"
                              >
                                <KeyRound className="h-3 w-3" />
                                Parol
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDetailsOpen(false)}>
              Yopish
            </Button>
            {storeDetails && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    const target = storeDetails;
                    setDetailsOpen(false);
                    openPaymentModal(target);
                  }}
                >
                  <Banknote className="h-3.5 w-3.5 mr-1.5 text-emerald-500" />
                  To&apos;lov
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    const target = storeDetails;
                    setDetailsOpen(false);
                    openEdit(target);
                  }}
                >
                  <Edit className="h-3.5 w-3.5 mr-1.5" />
                  Tahrirlash
                </Button>
                <Button
                  onClick={() => {
                    const target = storeDetails;
                    setDetailsOpen(false);
                    void handleEnterStore(target);
                  }}
                >
                  <LogIn className="h-3.5 w-3.5 mr-1.5" />
                  Tekshirish rejimi (Kirish)
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SaaS obuna to'lovi qabul qilish modali */}
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-emerald-500" />
              Obuna to&apos;lovini qabul qilish
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5">
            <div>
              <Label className="text-xs">Do&apos;kon *</Label>
              <Select
                value={paymentForm.storeId}
                onValueChange={(v) => {
                  const st = stores.find((x) => x.id === v);
                  const planKey = st?.plan && plansMap[st.plan] ? st.plan : paymentForm.plan;
                  const unitPrice = plansMap[planKey]?.monthlyPrice || 200000;
                  setPaymentForm({
                    ...paymentForm,
                    storeId: v,
                    plan: planKey,
                    amount:
                      paymentForm.months > 0 ? unitPrice * paymentForm.months : paymentForm.amount,
                  });
                }}
              >
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue placeholder="Do'konni tanlang" />
                </SelectTrigger>
                <SelectContent>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Tarif</Label>
                <Select
                  value={paymentForm.plan}
                  onValueChange={(v) => {
                    const preset = plansMap[v];
                    setPaymentForm({
                      ...paymentForm,
                      plan: v,
                      amount:
                        preset && paymentForm.months > 0
                          ? preset.monthlyPrice * paymentForm.months
                          : paymentForm.amount,
                    });
                  }}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(plans.length ? plans : defaultPlansList).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Muddat (oy)</Label>
                <Select
                  value={String(paymentForm.months)}
                  onValueChange={(v) => {
                    const m = Number(v);
                    const preset = plansMap[paymentForm.plan];
                    setPaymentForm({
                      ...paymentForm,
                      months: m,
                      amount: preset && m > 0 ? preset.monthlyPrice * m : paymentForm.amount,
                    });
                  }}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 oy</SelectItem>
                    <SelectItem value="3">3 oy</SelectItem>
                    <SelectItem value="6">6 oy</SelectItem>
                    <SelectItem value="12">12 oy (1 yil)</SelectItem>
                    <SelectItem value="0">Muddat uzaytirmasdan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">To&apos;lov summasi (so&apos;m) *</Label>
                <Input
                  type="number"
                  min={1}
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, amount: Math.max(0, Number(e.target.value)) })
                  }
                  className="mt-1 h-9 font-mono"
                />
              </div>
              <div>
                <Label className="text-xs">To&apos;lov usuli</Label>
                <Select
                  value={paymentForm.paymentMethod}
                  onValueChange={(v) =>
                    setPaymentForm({
                      ...paymentForm,
                      paymentMethod: v as "Naqd" | "Karta" | "O'tkazma",
                    })
                  }
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Naqd">Naqd</SelectItem>
                    <SelectItem value="Karta">Karta</SelectItem>
                    <SelectItem value="O'tkazma">O&apos;tkazma</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="text-xs">To&apos;lov sanasi</Label>
              <Input
                type="date"
                value={paymentForm.paidAt}
                onChange={(e) => setPaymentForm({ ...paymentForm, paidAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>

            {paymentForm.months > 0 && (
              <div className="flex items-center justify-between rounded-xl border p-3">
                <div>
                  <div className="text-xs font-medium">Obunani avtomatik uzaytirish</div>
                  <div className="text-[11px] text-muted-foreground">
                    Tugash sanasiga +{paymentForm.months} oy qo&apos;shiladi va do&apos;kon
                    faollashadi
                  </div>
                </div>
                <Switch
                  checked={paymentForm.extendSubscription}
                  onCheckedChange={(v) => setPaymentForm({ ...paymentForm, extendSubscription: v })}
                />
              </div>
            )}

            <div>
              <Label className="text-xs">Izoh</Label>
              <Input
                value={paymentForm.note}
                onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                placeholder="Masalan: Dekabr oyi uchun naqd to'landi"
                className="mt-1 h-9"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentOpen(false)}>
              Bekor qilish
            </Button>
            <Button onClick={() => void handleSavePayment()} disabled={savingPayment}>
              {savingPayment ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Yangi e'lon yuborish / Tahrirlash modali */}
      <Dialog
        open={annOpen}
        onOpenChange={(open) => {
          setAnnOpen(open);
          if (!open) setEditingAnn(null);
        }}
      >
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
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                placeholder="Masalan: Tizim yangilanishi"
                className="mt-1 h-9"
              />
            </div>

            <div>
              <Label className="text-xs">Xabar matni *</Label>
              <textarea
                value={annForm.message}
                onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                placeholder="Masalan: Ertaga soat 02:00 da profilaktika ishlari olib boriladi..."
                rows={3}
                className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Qabul qiluvchi</Label>
                <Select
                  value={annForm.targetStoreId}
                  onValueChange={(v) => setAnnForm({ ...annForm, targetStoreId: v })}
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
                  value={annForm.severity}
                  onValueChange={(v) =>
                    setAnnForm({ ...annForm, severity: v as "info" | "warning" | "urgent" })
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
                value={annForm.expiresAt}
                onChange={(e) => setAnnForm({ ...annForm, expiresAt: e.target.value })}
                className="mt-1 h-9"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAnnOpen(false);
                setEditingAnn(null);
              }}
            >
              Bekor qilish
            </Button>
            <Button onClick={() => void handleSaveAnnouncement()} disabled={savingAnn}>
              {savingAnn ? "Saqlanmoqda..." : editingAnn ? "Saqlash" : "Yuborish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Murojaatga javob berish modali */}
      <Dialog
        open={Boolean(editingTicket)}
        onOpenChange={(open) => {
          if (!open) setEditingTicket(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-sky-500" />
              Murojaatga javob berish
            </DialogTitle>
          </DialogHeader>

          {editingTicket && (
            <div className="space-y-3.5">
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {editingTicket.storeName} · {editingTicket.userName}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {editingTicket.category}
                  </Badge>
                </div>
                <p className="font-medium text-foreground pt-1">{editingTicket.subject}</p>
                <p className="text-muted-foreground whitespace-pre-wrap">{editingTicket.message}</p>
              </div>

              <div>
                <Label className="text-xs">Holat</Label>
                <Select
                  value={ticketStatusInput}
                  onValueChange={(v) => setTicketStatusInput(v as SaasTicketStatus)}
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
                  value={ticketReplyInput}
                  onChange={(e) => setTicketReplyInput(e.target.value)}
                  placeholder="Do'kon admini ko'radigan javob matnini yozing..."
                  className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTicket(null)}>
              Bekor qilish
            </Button>
            <Button onClick={() => void handleSaveTicket()} disabled={savingTicket}>
              {savingTicket ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tarifni tahrirlash modali */}
      <Dialog
        open={Boolean(editingPlan)}
        onOpenChange={(open) => {
          if (!open) setEditingPlan(null);
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-violet-500" />
              Tarifni tahrirlash: {editingPlan?.id}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Nomi *</Label>
                <Input
                  value={planForm.label}
                  onChange={(e) => setPlanForm({ ...planForm, label: e.target.value })}
                  className="mt-1 h-9"
                />
              </div>
              <div>
                <Label className="text-xs">Oylik narx (so&apos;m)</Label>
                <Input
                  type="number"
                  min={0}
                  value={planForm.monthlyPrice}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, monthlyPrice: Number(e.target.value) || 0 })
                  }
                  className="mt-1 h-9"
                />
              </div>
              <div>
                <Label className="text-xs">Xodim limiti (0 = cheksiz)</Label>
                <Input
                  type="number"
                  min={0}
                  value={planForm.maxUsers}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, maxUsers: Number(e.target.value) || 0 })
                  }
                  className="mt-1 h-9"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">Tarif tavsifi</Label>
              <Input
                value={planForm.description}
                onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                placeholder="Qisqacha tarif haqida..."
                className="mt-1 h-9"
              />
            </div>

            <StoreModulesSelector
              value={planForm.modules}
              onChange={(next) =>
                setPlanForm({
                  ...planForm,
                  modules: next ?? [...ALL_PERMISSIONS],
                })
              }
              t={t}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPlan(null)}>
              Bekor qilish
            </Button>
            <Button onClick={() => void handleSavePlan()} disabled={savingPlan}>
              {savingPlan ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
