import { useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Banknote, Laptop, Megaphone, Plus } from "lucide-react";
import { toast } from "sonner";
import { storesApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { PageHeader } from "@/components/ui-kit";
import { useConfirm } from "@/lib/ui-hooks";
import { useLocale, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { hasSaasPermission } from "@/lib/constants";
import type { StoresTab } from "@/routes/_app.stores";
import { SaasDashboardTab } from "./SaasDashboardTab";
import { StoreListTab } from "./StoreListTab";
import { SaasPaymentsTab } from "./SaasPaymentsTab";
import { SaasAnnouncementsTab } from "./SaasAnnouncementsTab";
import { SaasAuditTab } from "./SaasAuditTab";
import { SaasTicketsTab } from "./SaasTicketsTab";
import { SaasSupportChatTab } from "./SaasSupportChatTab";
import { SaasPlansTab } from "./SaasPlansTab";
import { CreateStoreDialog, EditStoreDialog } from "./StoreFormDialogs";
import { StoreDetailsDialog } from "./StoreDetailsDialog";
import { StoreGraceDialog } from "./StoreGraceDialog";
import {
  SaasAnnouncementDialog,
  SaasPaymentDialog,
  SaasPlanEditDialog,
  SaasTicketReplyDialog,
} from "./SaasActionDialogs";
import { DesktopExeDialog } from "./DesktopExeDialog";
import { useSaasResources } from "./useSaasResources";
import { useStoreCrud } from "./useStoreCrud";

const TAB_META: Record<
  StoresTab,
  { title: string; titleRu: string; subtitle: string; subtitleRu: string }
> = {
  dashboard: {
    title: "SaaS Dashboard",
    titleRu: "SaaS Панель",
    subtitle: "Do'konlar, obuna tushumlari, top do'konlar va umumiy tizim ko'rsatkichlari",
    subtitleRu: "Магазины, поступления от подписок, топ-магазины и общие показатели системы",
  },
  stores: {
    title: "Do'konlar boshqaruvi (SaaS)",
    titleRu: "Управление магазинами (SaaS)",
    subtitle: "Barcha ulangan do'konlar, obuna muddati, filiallar va xodimlar nazorati",
    subtitleRu: "Все подключённые магазины, сроки подписки, филиалы и контроль сотрудников",
  },
  payments: {
    title: "Obuna to'lovlari",
    titleRu: "Оплаты подписок",
    subtitle: "Do'konlardan tushgan oylik to'lovlar tarixi va tushum statistikasi",
    subtitleRu: "История ежемесячных оплат от магазинов и статистика поступлений",
  },
  announcements: {
    title: "E'lonlar",
    titleRu: "Объявления",
    subtitle: "Barcha yoki tanlangan do'konlarga tizim xabarlari va e'lonlar yuborish",
    subtitleRu: "Отправка системных сообщений и объявлений всем или выбранным магазинам",
  },
  audit: {
    title: "SaaS Audit jurnali",
    titleRu: "Журнал аудита SaaS",
    subtitle: "Super Admin panelida amalga oshirilgan barcha harakatlar tarixi",
    subtitleRu: "История всех действий, выполненных в панели Супер-админа",
  },
  tickets: {
    title: "Murojaatlar (Yordam)",
    titleRu: "Обращения (Поддержка)",
    subtitle: "Do'kon adminlaridan kelgan savollar, xatoliklar va tarif so'rovlari",
    subtitleRu: "Вопросы, ошибки и запросы по тарифам от администраторов магазинов",
  },
  chat: {
    title: "Bot Chat",
    titleRu: "Чат бота",
    subtitle: "Telegram botdagi «Adminga murojaat» orqali kelgan xabarlarga jonli javob berish",
    subtitleRu: "Живые ответы на сообщения из раздела «Связаться с админом» в Telegram-боте",
  },
  plans: {
    title: "Tariflar va Telegram bot",
    titleRu: "Тарифы и Telegram-бот",
    subtitle: "Start / Pro / Business tarif narxlari, limitlari va umumiy platforma boti",
    subtitleRu: "Цены и лимиты тарифов Start / Pro / Business и общий бот платформы",
  },
};

const TAB_PERMISSION_MAP: Record<StoresTab, string> = {
  dashboard: "saas:dashboard",
  stores: "saas:stores",
  payments: "saas:payments",
  announcements: "saas:announcements",
  audit: "saas:audit",
  tickets: "saas:tickets",
  chat: "saas:tickets",
  plans: "saas:plans",
};

export function StoresManagementPage() {
  const t = useT();
  const navigate = useNavigate();
  const rawTab = useRouterState({
    select: (s) => (s.location.search as { tab?: string } | undefined)?.tab,
  });
  const {
    user,
    stores,
    loadStores,
    createStore,
    updateStore,
    deleteStore,
    switchActiveStore,
    activeStoreId,
  } = useStore();
  const allowedTabs = (Object.keys(TAB_META) as StoresTab[]).filter((tab) =>
    hasSaasPermission(user, TAB_PERMISSION_MAP[tab]),
  );
  const requestedTab: StoresTab =
    rawTab && rawTab in TAB_META ? (rawTab as StoresTab) : "dashboard";
  const activeTab: StoresTab = allowedTabs.includes(requestedTab)
    ? requestedTab
    : allowedTabs[0] || "dashboard";
  const pageMeta = TAB_META[activeTab];
  const canStores = hasSaasPermission(user, "saas:stores");
  const canPayments = hasSaasPermission(user, "saas:payments");
  const canAnnouncements = hasSaasPermission(user, "saas:announcements");
  const { confirm, confirmNode } = useConfirm();
  const [resettingDemo, setResettingDemo] = useState(false);
  const [desktopExeOpen, setDesktopExeOpen] = useState(false);
  const isPureSuperAdmin = user?.role === "SuperAdmin" && !activeStoreId;

  const saas = useSaasResources({ stores, loadStores, confirm });

  const { isRu, tr } = useLocale();
  const handleResetDemo = async () => {
    const ok = await confirm({
      title: tr("Demo do'konni tiklash", "Восстановить демо-магазин"),
      description: tr(
        "Demo Avto Zapchast do'konidagi vaqtinchalik o'zgarishlar tozalanib, boshlang'ich namuna tovarlar va sotuvlar qayta tiklanadi. Davom etasizmi?",
        "Временные изменения в демо-магазине Avto Zapchast будут очищены, а исходные товары и продажи восстановлены. Продолжить?",
      ),
      confirmText: tr("Tiklash", "Восстановить"),
      cancelText: tr("Bekor qilish", "Отмена"),
    });
    if (!ok) return;
    setResettingDemo(true);
    try {
      await storesApi.resetDemo();
      await saas.refreshAll();
      toast.success(
        tr(
          "Demo do'kon ma'lumotlari boshlang'ich holatiga qaytarildi!",
          "Данные демо-магазина возвращены в исходное состояние!",
        ),
      );
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setResettingDemo(false);
    }
  };
  const crud = useStoreCrud({
    stores,
    loadStores,
    createStore,
    updateStore,
    deleteStore,
    switchActiveStore,
    plansMap: saas.plansMap,
    defaultPlansList: saas.defaultPlansList,
    loadAuditLogs: saas.loadAuditLogs,
    confirm,
  });

  return (
    <div className="space-y-5">
      {confirmNode}
      <PageHeader
        showBack={false}
        title={isRu ? pageMeta.titleRu : pageMeta.title}
        subtitle={isRu ? pageMeta.subtitleRu : pageMeta.subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={saas.refreshAll}>
              {tr("Yangilash", "Обновить")}
            </Button>
            {isPureSuperAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDesktopExeOpen(true)}
                className="gap-1.5"
              >
                <Laptop className="h-4 w-4 text-primary" />
                {tr("Ilovalar (.exe / .apk)", "Приложения (.exe / .apk)")}
              </Button>
            )}
            {canAnnouncements && (
              <Button
                variant="outline"
                size="sm"
                onClick={saas.openCreateAnnouncement}
                className="gap-1.5"
              >
                <Megaphone className="h-4 w-4 text-primary" />
                {tr("E'lon yuborish", "Отправить объявление")}
              </Button>
            )}
            {canPayments && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => saas.openPaymentModal()}
                className="gap-1.5"
                disabled={stores.length === 0}
              >
                <Banknote className="h-4 w-4 text-emerald-500" />
                {tr("To'lov qabul qilish", "Принять оплату")}
              </Button>
            )}
            {canStores && (
              <Button size="sm" onClick={crud.openCreateModal} className="gap-1.5">
                <Plus className="h-4 w-4" />
                {tr("Yangi do'kon ochish", "Открыть новый магазин")}
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(next) =>
          void navigate({
            to: "/stores",
            search: next === "dashboard" ? {} : { tab: next as StoresTab },
          })
        }
        className="space-y-4"
      >
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          {allowedTabs.map((tabKey) => {
            const isAct = activeTab === tabKey;
            const shortLabel = (isRu ? TAB_META[tabKey].titleRu : TAB_META[tabKey].title)
              .replace(" (SaaS)", "")
              .replace(" (Yordam)", "")
              .replace(" (Поддержка)", "");
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() =>
                  void navigate({
                    to: "/stores",
                    search: tabKey === "dashboard" ? {} : { tab: tabKey },
                  })
                }
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                  isAct
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-card text-muted-foreground border-border/70 hover:text-foreground"
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
        <TabsContent value="dashboard">
          <SaasDashboardTab
            stats={crud.stats}
            paymentsSummary={saas.paymentsSummary}
            paymentsChartData={saas.paymentsChartData}
          />
        </TabsContent>

        <TabsContent value="stores">
          <StoreListTab
            stores={stores}
            filtered={crud.filtered}
            stats={crud.stats}
            activeStoreId={activeStoreId}
            search={crud.search}
            onSearchChange={crud.setSearch}
            statusFilter={crud.statusFilter}
            onStatusFilterChange={crud.setStatusFilter}
            onToggleActive={(s) => void crud.handleToggleActive(s)}
            onOpenPayment={saas.openPaymentModal}
            onOpenGrace={crud.setGraceStore}
            onOpenDetails={(s) => void crud.openDetails(s)}
            onEnterStore={(s) => void crud.handleEnterStore(s)}
            onOpenEdit={crud.openEdit}
            onDeleteStore={(s) => void crud.handleDelete(s)}
          />
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          <SaasPaymentsTab
            stores={stores}
            allPayments={saas.payments}
            filteredPayments={saas.filteredPayments}
            plansMap={saas.plansMap}
            paymentsSummary={saas.paymentsSummary}
            paymentsTableMissing={saas.paymentsTableMissing}
            paymentStoreFilter={saas.paymentStoreFilter}
            onPaymentStoreFilterChange={saas.setPaymentStoreFilter}
            onExportExcel={saas.handleExportPaymentsExcel}
            onOpenPaymentModal={saas.openPaymentModal}
            onOpenGrace={crud.setGraceStore}
            onUpdatePaymentStatus={(p, nextStatus) =>
              void saas.handleUpdatePaymentStatus(p, nextStatus)
            }
            onDeletePayment={(p) => void saas.handleDeletePayment(p)}
          />
        </TabsContent>

        <TabsContent value="announcements">
          <SaasAnnouncementsTab
            announcements={saas.announcements}
            announcementsTableMissing={saas.announcementsTableMissing}
            onOpenCreate={saas.openCreateAnnouncement}
            onOpenEdit={saas.openEditAnnouncement}
            onToggle={(a) => void saas.handleToggleAnnouncement(a)}
            onDelete={(a) => void saas.handleDeleteAnnouncement(a)}
          />
        </TabsContent>

        <TabsContent value="audit">
          <SaasAuditTab
            totalCount={saas.auditLogs.length}
            filteredAuditLogs={saas.filteredAuditLogs}
            auditTableMissing={saas.auditTableMissing}
            auditSearch={saas.auditSearch}
            onAuditSearchChange={saas.setAuditSearch}
            auditActionFilter={saas.auditActionFilter}
            onAuditActionFilterChange={saas.setAuditActionFilter}
            onClearAuditLogs={() => void saas.handleClearAuditLogs()}
          />
        </TabsContent>

        <TabsContent value="tickets" className="space-y-4">
          <SaasTicketsTab
            totalCount={saas.tickets.length}
            openTicketsCount={saas.openTicketsCount}
            filteredTickets={saas.filteredTickets}
            ticketsTableMissing={saas.ticketsTableMissing}
            ticketStatusFilter={saas.ticketStatusFilter}
            onTicketStatusFilterChange={saas.setTicketStatusFilter}
            onOpenReply={saas.openTicketReply}
            onDeleteTicket={(tk) => void saas.handleDeleteTicket(tk)}
            demoRequests={saas.demoRequests}
            demoTableMissing={saas.demoTableMissing}
            onUpdateDemoStatus={(reqItem, st) => void saas.handleUpdateDemoStatus(reqItem, st)}
            onDeleteDemoRequest={(reqItem) => void saas.handleDeleteDemoRequest(reqItem)}
            canResetDemo={stores.some((s) => s.id === "store_demo_zapzap")}
            resettingDemo={resettingDemo}
            onResetDemo={() => void handleResetDemo()}
          />
        </TabsContent>

        <TabsContent value="chat">
          <SaasSupportChatTab confirm={confirm} />
        </TabsContent>

        <TabsContent value="plans" className="space-y-4">
          <SaasPlansTab
            plans={saas.activePlansList}
            stores={stores}
            plansTableMissing={saas.plansTableMissing}
            onOpenEditPlan={saas.openEditPlan}
            tgHasBot={saas.tgHasBot}
            tgBotUsername={saas.tgBotUsername}
            tgBotToken={saas.tgBotToken}
            onTgBotTokenChange={saas.setTgBotToken}
            tgWebhookUrl={saas.tgWebhookUrl}
            onTgWebhookUrlChange={saas.setTgWebhookUrl}
            tgActiveWebhook={saas.tgActiveWebhook}
            tgWebhookLastError={saas.tgWebhookLastError}
            tgSuggestedWebhookUrl={saas.tgSuggestedWebhookUrl}
            savingTgPlatform={saas.savingTgPlatform}
            onSavePlatformTelegram={() => void saas.handleSavePlatformTelegram()}
            onDisablePlatformWebhook={() => void saas.handleDisablePlatformWebhook()}
            t={t}
          />
        </TabsContent>
      </Tabs>

      <CreateStoreDialog
        open={crud.createOpen}
        onOpenChange={crud.setCreateOpen}
        form={crud.createForm}
        onChange={crud.setCreateForm}
        plansList={saas.activePlansList}
        plansMap={saas.plansMap}
        saving={crud.saving}
        onSubmit={() => void crud.handleCreate()}
        t={t}
      />

      <EditStoreDialog
        editingStore={crud.editingStore}
        onClose={() => crud.setEditingStore(null)}
        form={crud.editForm}
        onChange={crud.setEditForm}
        plansList={saas.activePlansList}
        plansMap={saas.plansMap}
        saving={crud.saving}
        onSubmit={() => void crud.handleEditSave()}
        t={t}
      />

      <StoreDetailsDialog
        open={crud.detailsOpen}
        onOpenChange={(open) => {
          crud.setDetailsOpen(open);
          if (!open) {
            crud.setStoreDetails(null);
            crud.setResetUser(null);
            crud.setResetPass("");
            crud.setShowResetPass(false);
          }
        }}
        detailsLoading={crud.detailsLoading}
        storeDetails={crud.storeDetails}
        storePayments={
          crud.storeDetails ? saas.payments.filter((p) => p.storeId === crud.storeDetails?.id) : []
        }
        plansMap={saas.plansMap}
        resetUser={crud.resetUser}
        onSelectResetUser={(u) => {
          crud.setResetUser(u);
          crud.setShowResetPass(false);
        }}
        resetPass={crud.resetPass}
        onResetPassChange={crud.setResetPass}
        showResetPass={crud.showResetPass}
        onToggleShowResetPass={() => crud.setShowResetPass((v) => !v)}
        savingUserAction={crud.savingUserAction}
        onToggleEmployeeActive={(u) => void crud.handleToggleEmployeeActive(u)}
        onResetEmployeePassword={() => void crud.handleResetEmployeePassword()}
        onOpenPayment={(target, preset) => saas.openPaymentModal(target, preset)}
        onOpenGrace={crud.setGraceStore}
        onOpenEdit={crud.openEdit}
        onEnterStore={(target) => void crud.handleEnterStore(target)}
      />

      <SaasPaymentDialog
        open={saas.paymentOpen}
        onOpenChange={saas.setPaymentOpen}
        stores={stores}
        plansList={saas.activePlansList}
        plansMap={saas.plansMap}
        form={saas.paymentForm}
        onChange={saas.setPaymentForm}
        saving={saas.savingPayment}
        onSubmit={() => void saas.handleSavePayment()}
      />

      <StoreGraceDialog
        store={crud.graceStore}
        onClose={() => crud.setGraceStore(null)}
        saving={crud.savingGrace}
        onSubmit={(storeId, payload) => void crud.handleGrantGrace(storeId, payload)}
      />

      <SaasAnnouncementDialog
        open={saas.annOpen}
        onOpenChange={(open) => {
          saas.setAnnOpen(open);
          if (!open) saas.setEditingAnn(null);
        }}
        editingAnn={saas.editingAnn}
        stores={stores}
        form={saas.annForm}
        onChange={saas.setAnnForm}
        saving={saas.savingAnn}
        onSubmit={() => void saas.handleSaveAnnouncement()}
      />

      <SaasTicketReplyDialog
        ticket={saas.editingTicket}
        onClose={() => saas.setEditingTicket(null)}
        statusInput={saas.ticketStatusInput}
        onStatusChange={saas.setTicketStatusInput}
        replyInput={saas.ticketReplyInput}
        onReplyChange={saas.setTicketReplyInput}
        saving={saas.savingTicket}
        onSubmit={() => void saas.handleSaveTicket()}
      />

      <SaasPlanEditDialog
        plan={saas.editingPlan}
        onClose={() => saas.setEditingPlan(null)}
        form={saas.planForm}
        onChange={saas.setPlanForm}
        saving={saas.savingPlan}
        onSubmit={() => void saas.handleSavePlan()}
        t={t}
      />

      {isPureSuperAdmin && (
        <DesktopExeDialog open={desktopExeOpen} onOpenChange={setDesktopExeOpen} />
      )}
    </div>
  );
}
