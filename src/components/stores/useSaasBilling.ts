import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { SAAS_PLANS, formatDate } from "@/lib/constants";
import { exportToExcel } from "@/lib/export";
import { storesApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { getDateLocale, tr } from "@/lib/i18n";
import type { SaasPayment, SaasPaymentStatus, SaasPlanConfig, StoreTenant } from "@/lib/types";
import { getTashkentDateStr, getTashkentMonthStr } from "./payment-schedule";
import type { PaymentFormState, PlanFormState } from "./stores-constants";

interface UseSaasBillingOptions {
  stores: StoreTenant[];
  loadStores: () => Promise<void>;
  loadAuditLogs: () => Promise<void>;
  confirm: (opts: {
    title: string;
    description: string;
    destructive?: boolean;
    confirmText?: string;
  }) => Promise<boolean>;
}

export function useSaasBilling({
  stores,
  loadStores,
  loadAuditLogs,
  confirm,
}: UseSaasBillingOptions) {
  const [payments, setPayments] = useState<SaasPayment[]>([]);
  const [paymentsSummary, setPaymentsSummary] = useState<{
    totalAmount: number;
    thisMonthAmount: number;
    pendingAmount?: number;
    count: number;
    paidCount?: number;
    pendingCount?: number;
  }>({
    totalAmount: 0,
    thisMonthAmount: 0,
    pendingAmount: 0,
    count: 0,
    paidCount: 0,
    pendingCount: 0,
  });
  const [paymentsTableMissing, setPaymentsTableMissing] = useState(false);
  const [paymentStoreFilter, setPaymentStoreFilter] = useState<string>("all");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const todayStr = getTashkentDateStr();
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>({
    storeId: "",
    plan: "Start",
    months: 1,
    amount: SAAS_PLANS.Start.monthlyPrice,
    paymentMethod: "Naqd",
    paidAt: todayStr,
    billingMonth: getTashkentMonthStr(),
    status: "To'langan",
    extendSubscription: true,
    note: "",
  });

  const defaultPlansList = useMemo<SaasPlanConfig[]>(
    () =>
      Object.entries(SAAS_PLANS).map(([id, p]) => ({
        id,
        label: p.label,
        monthlyPrice: p.monthlyPrice,
        maxUsers: p.maxUsers,
        maxBranches: id === "Start" ? 1 : id === "Pro" ? 3 : 15,
        description: p.description,
        modules: [...p.modules],
      })),
    [],
  );
  const [plans, setPlans] = useState<SaasPlanConfig[]>(defaultPlansList);
  const [plansTableMissing, setPlansTableMissing] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SaasPlanConfig | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState<PlanFormState>({
    label: "",
    monthlyPrice: 200000,
    maxUsers: 5,
    maxBranches: 1,
    description: "",
    modules: [],
  });

  const activePlansList = plans.length ? plans : defaultPlansList;

  const plansMap = useMemo<Record<string, SaasPlanConfig>>(() => {
    const map: Record<string, SaasPlanConfig> = {};
    for (const p of activePlansList) {
      map[p.id] = p;
    }
    return map;
  }, [activePlansList]);

  const [tgBotToken, setTgBotToken] = useState("");
  const [tgWebhookUrl, setTgWebhookUrl] = useState("");
  const [tgBotUsername, setTgBotUsername] = useState("");
  const [tgHasBot, setTgHasBot] = useState(false);
  const [tgActiveWebhook, setTgActiveWebhook] = useState("");
  const [tgWebhookLastError, setTgWebhookLastError] = useState("");
  const [tgSuggestedWebhookUrl, setTgSuggestedWebhookUrl] = useState("");
  const [savingTgPlatform, setSavingTgPlatform] = useState(false);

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

  const loadPlatformTelegram = async () => {
    try {
      const res = await storesApi.getPlatformTelegram();
      setTgHasBot(Boolean(res.hasPlatformBot));
      setTgBotUsername(res.botUsername || "");
      setTgBotToken(res.botToken || "");
      setTgActiveWebhook(res.webhookUrl || "");
      setTgWebhookLastError(res.webhookLastError || "");
      setTgSuggestedWebhookUrl(res.suggestedWebhookUrl || "");
      if (res.webhookUrl) {
        setTgWebhookUrl(res.webhookUrl);
      } else if (res.suggestedWebhookUrl) {
        setTgWebhookUrl(res.suggestedWebhookUrl);
      }
    } catch {
      // silent fallback
    }
  };

  useEffect(() => {
    void loadPayments();
    void loadPlans();
    void loadPlatformTelegram();
  }, []);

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
      const label = d.toLocaleDateString(getDateLocale(), { month: "short", year: "2-digit" });
      const summa = payments
        .filter((p) => {
          const st = p.status || "To'langan";
          if (st === "Kutilmoqda" || st === "Bekor qilingan") return false;
          return String(p.paidAt || "").slice(0, 7) === ym;
        })
        .reduce((acc, p) => acc + Number(p.amount || 0), 0);
      monthsList.push({ ym, label, summa });
    }
    return monthsList;
  }, [payments]);

  const openPaymentModal = (
    store?: StoreTenant,
    preset?: { billingMonth?: string; amount?: number; status?: SaasPaymentStatus },
  ) => {
    const targetStore = store || stores[0];
    const planKey = targetStore?.plan && plansMap[targetStore.plan] ? targetStore.plan : "Start";
    const defaultPrice = plansMap[planKey]?.monthlyPrice ?? SAAS_PLANS.Start.monthlyPrice;
    const paidAt = getTashkentDateStr();
    setPaymentForm({
      storeId: targetStore?.id || "",
      plan: planKey,
      months: 1,
      amount: preset?.amount !== undefined && preset.amount > 0 ? preset.amount : defaultPrice,
      paymentMethod: "Naqd",
      paidAt,
      billingMonth: preset?.billingMonth || paidAt.slice(0, 7),
      status: preset?.status || "To'langan",
      extendSubscription: true,
      note: "",
    });
    setPaymentOpen(true);
  };

  const handleSavePayment = async () => {
    if (!paymentForm.storeId) {
      toast.error(tr("Do'konni tanlang", "Выберите магазин"));
      return;
    }
    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) {
      toast.error(
        tr("To'lov summasi 0 dan katta bo'lishi kerak", "Сумма оплаты должна быть больше 0"),
      );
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
        billingMonth: paymentForm.billingMonth || paymentForm.paidAt.slice(0, 7),
        status: paymentForm.status,
        extendSubscription: paymentForm.extendSubscription,
        note: paymentForm.note.trim(),
      });
      toast.success(tr("Obuna to'lovi saqlandi", "Оплата подписки сохранена"));
      setPaymentOpen(false);
      await Promise.all([loadStores(), loadPayments(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingPayment(false);
    }
  };

  const handleUpdatePaymentStatus = async (p: SaasPayment, nextStatus: SaasPaymentStatus) => {
    try {
      const extend = nextStatus === "To'langan" && p.status !== "To'langan" && p.months > 0;
      await storesApi.updatePayment(p.id, {
        status: nextStatus,
        extendSubscription: extend,
      });
      toast.success(
        tr(
          `To'lov holati "${nextStatus}" ga o'zgartirildi`,
          `Статус оплаты изменён на «${nextStatus}»`,
        ),
      );
      await Promise.all([loadStores(), loadPayments(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleDeletePayment = async (p: SaasPayment) => {
    const ok = await confirm({
      title: tr("To'lov yozuvini o'chirish", "Удалить запись об оплате"),
      description: tr(
        `${p.storeName} — ${p.amount.toLocaleString(getDateLocale())} so'm (${formatDate(p.paidAt)}) to'lovini o'chirmoqchimisiz?`,
        `Удалить оплату ${p.storeName} — ${p.amount.toLocaleString(getDateLocale())} сум (${formatDate(p.paidAt)})?`,
      ),
      destructive: true,
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!ok) return;
    try {
      await storesApi.deletePayment(p.id);
      toast.success(tr("To'lov yozuvi o'chirildi", "Запись об оплате удалена"));
      await Promise.all([loadStores(), loadPayments(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleExportPaymentsExcel = () => {
    if (filteredPayments.length === 0) {
      toast.error(tr("Eksport qilish uchun to'lovlar mavjud emas", "Нет оплат для экспорта"));
      return;
    }
    const rows = filteredPayments.map((p) => ({
      paidAt: formatDate(p.paidAt),
      billingMonth: p.billingMonth || String(p.paidAt || "").slice(0, 7),
      storeName: p.storeName || "—",
      status: p.status || "To'langan",
      plan: p.plan,
      months: p.months > 0 ? `+${p.months} ${tr("oy", "мес.")}` : tr("Bir martalik", "Разовый"),
      paymentMethod: p.paymentMethod,
      amount: p.amount,
      note: p.note || "—",
    }));
    exportToExcel(
      rows,
      [
        { label: tr("Sana", "Дата"), key: "paidAt" },
        { label: tr("Hisob oyi", "Расчётный месяц"), key: "billingMonth" },
        { label: tr("Do'kon", "Магазин"), key: "storeName" },
        { label: tr("Status", "Статус"), key: "status" },
        { label: tr("Tarif", "Тариф"), key: "plan" },
        { label: tr("Muddat", "Срок"), key: "months" },
        { label: tr("To'lov usuli", "Способ оплаты"), key: "paymentMethod" },
        { label: tr("Summa (so'm)", "Сумма (сум)"), key: "amount" },
        { label: tr("Izoh", "Примечание"), key: "note" },
      ],
      tr("SaaS Obuna To'lovlari Tarixi", "История оплат подписок SaaS"),
      `saas-tolovlar-${getTashkentDateStr()}.xls`,
    );
    toast.success(tr("Excel fayl yuklandi", "Файл Excel скачан"));
  };

  const openEditPlan = (p: SaasPlanConfig) => {
    setEditingPlan(p);
    setPlanForm({
      label: p.label,
      monthlyPrice: p.monthlyPrice,
      maxUsers: p.maxUsers,
      maxBranches: p.maxBranches ?? 3,
      description: p.description || "",
      modules: [...p.modules],
    });
  };

  const handleSavePlan = async () => {
    if (!editingPlan) return;
    if (!planForm.label.trim()) {
      toast.error(tr("Tarif nomini kiriting", "Введите название тарифа"));
      return;
    }
    setSavingPlan(true);
    try {
      await storesApi.updatePlan(editingPlan.id, {
        label: planForm.label.trim(),
        monthlyPrice: Math.max(0, Number(planForm.monthlyPrice) || 0),
        maxUsers: Math.max(0, Number(planForm.maxUsers) || 0),
        maxBranches: Math.max(1, Number(planForm.maxBranches) || 3),
        description: planForm.description.trim(),
        modules: planForm.modules,
      });
      toast.success(
        tr(
          `"${planForm.label.trim()}" tarifi yangilandi`,
          `Тариф «${planForm.label.trim()}» обновлён`,
        ),
      );
      setEditingPlan(null);
      await loadPlans();
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingPlan(false);
    }
  };

  const applyPlatformTelegramUpdate = async (options?: { disableWebhook?: boolean }) => {
    setSavingTgPlatform(true);
    try {
      const res = await storesApi.updatePlatformTelegram({
        botToken: tgBotToken,
        webhookBaseUrl: options?.disableWebhook ? undefined : tgWebhookUrl.trim() || undefined,
        disableWebhook: options?.disableWebhook,
      });
      setTgHasBot(Boolean(res.hasPlatformBot));
      setTgBotUsername(res.botUsername || "");
      setTgBotToken(res.botToken || "");
      setTgActiveWebhook(res.webhookUrl || "");
      setTgWebhookLastError(res.webhookLastError || "");
      if (res.suggestedWebhookUrl) setTgSuggestedWebhookUrl(res.suggestedWebhookUrl);
      if (options?.disableWebhook) {
        toast.success(
          tr(
            "Webhook o'chirildi — bot faqat lokal polling rejimida ishlaydi",
            "Webhook отключён — бот работает только в локальном режиме polling",
          ),
        );
      } else if (res.webhookUrl) {
        toast.success(
          tr(
            "Bot va 24/7 Webhook muvaffaqiyatli saqlandi!",
            "Бот и 24/7 Webhook успешно сохранены!",
          ),
        );
      } else {
        toast.success(
          res.botUsername
            ? tr(
                `Platforma boti saqlandi: @${res.botUsername}`,
                `Бот платформы сохранён: @${res.botUsername}`,
              )
            : tr("Platforma Telegram boti saqlandi", "Telegram-бот платформы сохранён"),
        );
      }
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSavingTgPlatform(false);
    }
  };

  const handleSavePlatformTelegram = () => applyPlatformTelegramUpdate();
  const handleDisablePlatformWebhook = () => applyPlatformTelegramUpdate({ disableWebhook: true });

  return {
    loadPayments,
    loadPlans,
    defaultPlansList,
    activePlansList,
    plansMap,
    payments,
    paymentsSummary,
    paymentsTableMissing,
    paymentStoreFilter,
    setPaymentStoreFilter,
    filteredPayments,
    paymentsChartData,
    paymentOpen,
    setPaymentOpen,
    savingPayment,
    paymentForm,
    setPaymentForm,
    openPaymentModal,
    handleSavePayment,
    handleUpdatePaymentStatus,
    handleDeletePayment,
    handleExportPaymentsExcel,
    plansTableMissing,
    editingPlan,
    setEditingPlan,
    savingPlan,
    planForm,
    setPlanForm,
    openEditPlan,
    handleSavePlan,
    tgBotToken,
    setTgBotToken,
    tgWebhookUrl,
    setTgWebhookUrl,
    tgBotUsername,
    tgHasBot,
    tgActiveWebhook,
    tgWebhookLastError,
    tgSuggestedWebhookUrl,
    savingTgPlatform,
    handleSavePlatformTelegram,
    handleDisablePlatformWebhook,
  };
}
