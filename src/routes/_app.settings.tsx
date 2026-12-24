import { Suspense, lazy } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui-kit";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  BUSINESS_TYPE_LABELS,
  hasRoutePermission,
  hasSaasPermission,
  type StoreBusinessType,
} from "@/lib/constants";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { UsersManagement } from "@/components/settings/UsersManagement";
import { PlatformContactSettings } from "@/components/settings/PlatformContactSettings";
import { ProfileSettingsCards } from "@/components/settings/ProfileSettingsCards";
import { CurrencySettingsCard } from "@/components/settings/CurrencySettingsCard";
import { SuperAdminTeamCard } from "@/components/settings/SuperAdminTeamCard";
import { ReceiptDesignerCard } from "@/components/settings/ReceiptDesignerCard";

const BarcodePrintPage = lazy(() =>
  import("@/components/barcode/BarcodePrintPage").then((m) => ({
    default: m.BarcodePrintPage,
  })),
);
const AuditLogPanel = lazy(() =>
  import("@/components/settings/AuditLogPanel").then((m) => ({
    default: m.AuditLogPanel,
  })),
);

export const Route = createFileRoute("/_app/settings")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const t = useT();
  const { tab: searchTab } = Route.useSearch();
  const {
    user,
    activeStoreId,
    theme,
    toggleTheme,
    simpleMode,
    setSimpleMode,
    businessType,
    setBusinessType,
    appUsers,
    addAppUser,
    updateAppUser,
    deleteAppUser,
    updateProfile,
    changePassword,
    usdRate,
    usdRateMode,
    cbuRate,
    setUsdRateMode,
    setUsdRate,
    fetchLiveUsdRate,
  } = useStore();

  const isPureSuperAdmin = user?.role === "SuperAdmin" && !activeStoreId;
  const isSuperAdmin = user?.role === "SuperAdmin";
  const canManageSuperAdminSettings = hasSaasPermission(user, "saas:settings");
  const showStoreSettings = !isPureSuperAdmin;
  const isAdmin = user?.role === "Admin" || user?.role === "SuperAdmin";
  const canUseBarcode =
    showStoreSettings &&
    !simpleMode &&
    (isAdmin || hasRoutePermission(user, "/products", activeStoreId));
  const canViewAudit =
    showStoreSettings &&
    !simpleMode &&
    isAdmin &&
    hasRoutePermission(user, "/audit", activeStoreId);

  const allowedTabs = new Set<string>(["profile", "appearance"]);
  if (showStoreSettings) allowedTabs.add("currency");
  if (isAdmin && showStoreSettings) {
    allowedTabs.add("users");
    if (!simpleMode) allowedTabs.add("receipt");
  }
  if (canUseBarcode) allowedTabs.add("barcode");
  if (canViewAudit) allowedTabs.add("audit");
  if (isSuperAdmin && canManageSuperAdminSettings) {
    allowedTabs.add("superadmin-team");
    allowedTabs.add("platform");
  }

  const activeTab = searchTab && allowedTabs.has(searchTab) ? searchTab : "profile";

  const sectionLabels: Record<string, string> = {
    profile: t("settings.tab.profile"),
    currency: t("settings.tab.currency"),
    users: t("settings.tab.users"),
    receipt: "Chek ko'rinishi",
    barcode: "Barkod etiketka",
    audit: t("nav.audit"),
    "superadmin-team": "SuperAdmin jamoasi",
    platform: t("settings.tab.platform"),
    appearance: t("settings.tab.appearance"),
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        showBack={false}
        title={`${t("settings.title")} · ${sectionLabels[activeTab] || t("settings.tab.profile")}`}
        subtitle={t("settings.subtitle")}
      />

      <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {Array.from(allowedTabs).map((tabKey) => {
          const isAct = activeTab === tabKey;
          return (
            <Link
              key={tabKey}
              to="/settings"
              search={tabKey === "profile" ? {} : { tab: tabKey }}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                isAct
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card text-muted-foreground border-border/70 hover:text-foreground"
              }`}
            >
              {sectionLabels[tabKey] || tabKey}
            </Link>
          );
        })}
      </div>

      <Tabs value={activeTab}>
        <TabsContent value="profile" className="mt-0">
          <ProfileSettingsCards
            user={user}
            updateProfile={updateProfile}
            changePassword={changePassword}
          />
        </TabsContent>

        {showStoreSettings && (
          <TabsContent value="currency" className="mt-0 space-y-5">
            <CurrencySettingsCard
              isAdmin={isAdmin}
              usdRate={usdRate}
              usdRateMode={usdRateMode}
              cbuRate={cbuRate}
              setUsdRateMode={setUsdRateMode}
              setUsdRate={setUsdRate}
              fetchLiveUsdRate={fetchLiveUsdRate}
            />
          </TabsContent>
        )}

        {isAdmin && showStoreSettings && (
          <TabsContent value="users" className="mt-0">
            <UsersManagement
              appUsers={appUsers}
              add={addAppUser}
              update={updateAppUser}
              remove={deleteAppUser}
            />
          </TabsContent>
        )}

        {isAdmin && showStoreSettings && (
          <TabsContent value="receipt" className="mt-0">
            <ReceiptDesignerCard />
          </TabsContent>
        )}

        {canUseBarcode && (
          <TabsContent value="barcode" className="mt-0">
            <Suspense
              fallback={
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Yuklanmoqda...
                </div>
              }
            >
              <BarcodePrintPage embedded />
            </Suspense>
          </TabsContent>
        )}

        {canViewAudit && (
          <TabsContent value="audit" className="mt-0">
            <Suspense
              fallback={
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Yuklanmoqda...
                </div>
              }
            >
              <AuditLogPanel embedded />
            </Suspense>
          </TabsContent>
        )}

        {isSuperAdmin && canManageSuperAdminSettings && (
          <TabsContent value="superadmin-team" className="mt-0">
            <SuperAdminTeamCard />
          </TabsContent>
        )}

        {isSuperAdmin && canManageSuperAdminSettings && (
          <TabsContent value="platform" className="mt-0">
            <PlatformContactSettings />
          </TabsContent>
        )}

        <TabsContent value="appearance" className="mt-0">
          <Card className="p-6 rounded-2xl space-y-5 max-w-2xl">
            <h3 className="font-semibold">{t("settings.tab.appearance")}</h3>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-sm">{t("settings.darkMode")}</div>
                <div className="text-xs text-muted-foreground">{t("settings.darkModeHint")}</div>
              </div>
              <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
            </div>

            {showStoreSettings && isAdmin && (
              <div className="flex items-center justify-between gap-4 pt-4 border-t border-border/60">
                <div>
                  <div className="font-medium text-sm">
                    Oddiy rejim (Kichik / Aksesuar do&apos;koni)
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Filiallar, Z-otchet, reviziya, audit kabi katta bo&apos;limlarni yashirib, faqat
                    asosiy (Asosiy, Tovarlar, Kirim, Kassa, Qarzlar) bo&apos;limlarni qoldiradi
                  </div>
                </div>
                <Switch
                  checked={simpleMode}
                  onCheckedChange={(checked) => {
                    setSimpleMode(checked);
                    toast.success(
                      checked
                        ? "Oddiy rejim yoqildi — menyu soddalashtirildi"
                        : "To'liq rejim yoqildi — barcha bo'limlar ochildi",
                    );
                  }}
                />
              </div>
            )}

            {showStoreSettings && isAdmin && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-border/60">
                <div>
                  <div className="font-medium text-sm">Do&apos;kon sohasi</div>
                  <div className="text-xs text-muted-foreground">
                    Qurilish mollari tanlansa mashina brendlari yashirilib, o&apos;lchov birliklari
                    (metr, kg, m², qop...) va qurilish toifalari moslashadi
                  </div>
                </div>
                <select
                  value={businessType}
                  onChange={(e) => {
                    const next = e.target.value as StoreBusinessType;
                    setBusinessType(next);
                    toast.success(`Do'kon sohasi "${BUSINESS_TYPE_LABELS[next]}" ga o'zgartirildi`);
                  }}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm sm:w-56"
                >
                  {(Object.keys(BUSINESS_TYPE_LABELS) as StoreBusinessType[]).map((k) => (
                    <option key={k} value={k}>
                      {BUSINESS_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
