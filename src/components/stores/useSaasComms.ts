import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { storesApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { tr } from "@/lib/i18n";
import type {
  DemoRequest,
  DemoRequestStatus,
  SaasAnnouncement,
  SaasAuditLog,
  SaasTicket,
  SaasTicketStatus,
} from "@/lib/types";
import type { AnnouncementFormState } from "./stores-constants";

interface UseSaasCommsOptions {
  confirm: (opts: {
    title: string;
    description: string;
    destructive?: boolean;
    confirmText?: string;
  }) => Promise<boolean>;
}

export function useSaasComms({ confirm }: UseSaasCommsOptions) {
  const [announcements, setAnnouncements] = useState<SaasAnnouncement[]>([]);
  const [announcementsTableMissing, setAnnouncementsTableMissing] = useState(false);
  const [annOpen, setAnnOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<SaasAnnouncement | null>(null);
  const [savingAnn, setSavingAnn] = useState(false);
  const [annForm, setAnnForm] = useState<AnnouncementFormState>({
    title: "",
    message: "",
    severity: "info",
    targetStoreId: "all",
    expiresAt: "",
  });

  const [auditLogs, setAuditLogs] = useState<SaasAuditLog[]>([]);
  const [auditTableMissing, setAuditTableMissing] = useState(false);
  const [auditSearch, setAuditSearch] = useState("");
  const [auditActionFilter, setAuditActionFilter] = useState("all");

  const [tickets, setTickets] = useState<SaasTicket[]>([]);
  const [ticketsTableMissing, setTicketsTableMissing] = useState(false);
  const [ticketStatusFilter, setTicketStatusFilter] = useState<"all" | SaasTicketStatus>("all");
  const [editingTicket, setEditingTicket] = useState<SaasTicket | null>(null);
  const [ticketStatusInput, setTicketStatusInput] = useState<SaasTicketStatus>("Jarayonda");
  const [ticketReplyInput, setTicketReplyInput] = useState("");
  const [savingTicket, setSavingTicket] = useState(false);

  const [demoRequests, setDemoRequests] = useState<DemoRequest[]>([]);
  const [demoTableMissing, setDemoTableMissing] = useState(false);

  const loadAnnouncements = async () => {
    try {
      const res = await storesApi.getAnnouncements();
      setAnnouncements(res.announcements || []);
      setAnnouncementsTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  const loadAuditLogs = async () => {
    try {
      const res = await storesApi.getAuditLogs();
      setAuditLogs(res.logs || []);
      setAuditTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  const loadTickets = async () => {
    try {
      const res = await storesApi.getTickets();
      setTickets(res.tickets || []);
      setTicketsTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  const loadDemoRequests = async () => {
    try {
      const res = await storesApi.getDemoRequests();
      setDemoRequests(res.requests || []);
      setDemoTableMissing(Boolean(res.tableMissing));
    } catch {
      // silent fallback
    }
  };

  useEffect(() => {
    void loadAnnouncements();
    void loadAuditLogs();
    void loadTickets();
    void loadDemoRequests();
  }, []);

  const openTicketsCount = useMemo(
    () => tickets.filter((tk) => tk.status !== "Hal qilindi").length,
    [tickets],
  );

  const filteredTickets = useMemo(() => {
    if (ticketStatusFilter === "all") return tickets;
    return tickets.filter((tk) => tk.status === ticketStatusFilter);
  }, [tickets, ticketStatusFilter]);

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

  const handleClearAuditLogs = async () => {
    const ok = await confirm({
      title: tr("SaaS Audit jurnalini tozalash", "Очистить журнал аудита SaaS"),
      description: tr(
        "Faqat Super Admin harakatlari tarixi tozalanadi (do'konlarning audit jurnallariga ta'sir qilmaydi). Davom etasizmi?",
        "Будет очищена только история действий Супер-админа (на журналы магазинов не повлияет). Продолжить?",
      ),
      destructive: true,
      confirmText: tr("Tozalash", "Очистить"),
    });
    if (!ok) return;
    try {
      await storesApi.clearAuditLogs();
      setAuditLogs([]);
      toast.success(tr("SaaS audit jurnali tozalandi", "Журнал аудита SaaS очищен"));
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
      toast.error(
        tr("E'lon sarlavhasi va matnini kiriting", "Введите заголовок и текст объявления"),
      );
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
        toast.success(tr("E'lon muvaffaqiyatli yangilandi", "Объявление успешно обновлено"));
      } else {
        await storesApi.createAnnouncement({ ...payload, active: true });
        toast.success(tr("E'lon muvaffaqiyatli yuborildi", "Объявление успешно отправлено"));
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
      toast.success(
        updated.active
          ? tr("E'lon faollashtirildi", "Объявление активировано")
          : tr("E'lon to'xtatildi", "Объявление остановлено"),
      );
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleDeleteAnnouncement = async (a: SaasAnnouncement) => {
    const ok = await confirm({
      title: tr("E'lonni o'chirish", "Удалить объявление"),
      description: tr(
        `"${a.title}" e'lonini o'chirmoqchimisiz?`,
        `Удалить объявление «${a.title}»?`,
      ),
      destructive: true,
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!ok) return;
    try {
      await storesApi.deleteAnnouncement(a.id);
      toast.success(tr("E'lon o'chirildi", "Объявление удалено"));
      await Promise.all([loadAnnouncements(), loadAuditLogs()]);
    } catch (err) {
      toast.error(formatApiError(err));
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
      toast.success(tr("Murojaat yangilandi", "Обращение обновлено"));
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
      title: tr("Murojaatni o'chirish", "Удалить обращение"),
      description: tr(
        `"${tk.subject}" murojaatini o'chirasizmi?`,
        `Удалить обращение «${tk.subject}»?`,
      ),
      destructive: true,
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!ok) return;
    try {
      await storesApi.deleteTicket(tk.id);
      toast.success(tr("Murojaat o'chirildi", "Обращение удалено"));
      await loadTickets();
      void loadAuditLogs();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleUpdateDemoStatus = async (reqItem: DemoRequest, status: DemoRequestStatus) => {
    try {
      const updated = await storesApi.updateDemoRequestStatus(reqItem.id, status);
      setDemoRequests((prev) => prev.map((x) => (x.id === reqItem.id ? updated : x)));
      toast.success(tr("Ariza holati yangilandi", "Статус заявки обновлён"));
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const handleDeleteDemoRequest = async (reqItem: DemoRequest) => {
    const ok = await confirm({
      title: tr("Arizani o'chirish", "Удалить заявку"),
      description: tr(
        `${reqItem.name} (${reqItem.phone}) arizasini o'chirasizmi?`,
        `Удалить заявку ${reqItem.name} (${reqItem.phone})?`,
      ),
      destructive: true,
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!ok) return;
    try {
      await storesApi.deleteDemoRequest(reqItem.id);
      setDemoRequests((prev) => prev.filter((x) => x.id !== reqItem.id));
      toast.success(tr("Ariza o'chirildi", "Заявка удалена"));
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return {
    loadAnnouncements,
    loadAuditLogs,
    loadTickets,
    loadDemoRequests,
    announcements,
    announcementsTableMissing,
    annOpen,
    setAnnOpen,
    editingAnn,
    setEditingAnn,
    savingAnn,
    annForm,
    setAnnForm,
    openCreateAnnouncement,
    openEditAnnouncement,
    handleSaveAnnouncement,
    handleToggleAnnouncement,
    handleDeleteAnnouncement,
    auditLogs,
    auditTableMissing,
    auditSearch,
    setAuditSearch,
    auditActionFilter,
    setAuditActionFilter,
    filteredAuditLogs,
    handleClearAuditLogs,
    tickets,
    ticketsTableMissing,
    ticketStatusFilter,
    setTicketStatusFilter,
    filteredTickets,
    openTicketsCount,
    editingTicket,
    setEditingTicket,
    ticketStatusInput,
    setTicketStatusInput,
    ticketReplyInput,
    setTicketReplyInput,
    savingTicket,
    openTicketReply,
    handleSaveTicket,
    handleDeleteTicket,
    demoRequests,
    demoTableMissing,
    handleUpdateDemoStatus,
    handleDeleteDemoRequest,
  };
}
