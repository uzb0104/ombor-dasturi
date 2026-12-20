import { createFileRoute } from "@tanstack/react-router";
import { DollarSign, Headset, Shield, Sun, User as UserIcon, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui-kit";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { hasSaasPermission } from "@/lib/constants";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { UsersManagement } from "@/components/settings/UsersManagement";
import { PlatformContactSettings } from "@/components/settings/PlatformContactSettings";
import { ProfileSettingsCards } from "@/components/settings/ProfileSettingsCards";
import { CurrencySettingsCard } from "@/components/settings/CurrencySettingsCard";
import { SuperAdminTeamCard } from "@/components/settings/SuperAdminTeamCard";

export const Route = createFileRoute("/_app/settings")({ component: SettingsPage });

function SettingsPage() {
  const t = useT();
  const {
    user,
    activeStoreId,
    theme,
    toggleTheme,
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

  return (
    <div className="space-y-5">
      <PageHeader showBack={false} title={t("settings.title")} subtitle={t("settings.subtitle")} />

      <Tabs defaultValue="profile">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="profile">
            <UserIcon className="h-4 w-4 mr-1.5" />
            {t("settings.tab.profile")}
          </TabsTrigger>
          {showStoreSettings && (
            <TabsTrigger value="currency">
              <DollarSign className="h-4 w-4 mr-1.5 text-emerald-500" />
              {t("settings.tab.currency")}
            </TabsTrigger>
          )}
          {isAdmin && showStoreSettings && (
            <TabsTrigger value="users">
              <Shield className="h-4 w-4 mr-1.5" />
              {t("settings.tab.users")}
            </TabsTrigger>
          )}
          {isSuperAdmin && canManageSuperAdminSettings && (
            <TabsTrigger value="superadmin-team">
              <Users className="h-4 w-4 mr-1.5 text-primary" />
              SuperAdmin jamoasi
            </TabsTrigger>
          )}
          {isSuperAdmin && canManageSuperAdminSettings && (
            <TabsTrigger value="platform">
              <Headset className="h-4 w-4 mr-1.5 text-primary" />
              {t("settings.tab.platform")}
            </TabsTrigger>
          )}
          <TabsTrigger value="appearance">
            <Sun className="h-4 w-4 mr-1.5" />
            {t("settings.tab.appearance")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-5">
          <ProfileSettingsCards
            user={user}
            updateProfile={updateProfile}
            changePassword={changePassword}
          />
        </TabsContent>

        {showStoreSettings && (
          <TabsContent value="currency" className="mt-5 space-y-5">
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
          <TabsContent value="users" className="mt-5">
            <UsersManagement
              appUsers={appUsers}
              add={addAppUser}
              update={updateAppUser}
              remove={deleteAppUser}
            />
          </TabsContent>
        )}

        {isSuperAdmin && canManageSuperAdminSettings && (
          <TabsContent value="superadmin-team" className="mt-5">
            <SuperAdminTeamCard />
          </TabsContent>
        )}

        {isSuperAdmin && canManageSuperAdminSettings && (
          <TabsContent value="platform" className="mt-5">
            <PlatformContactSettings />
          </TabsContent>
        )}

        <TabsContent value="appearance" className="mt-5">
          <Card className="p-6 rounded-2xl space-y-4 max-w-2xl">
            <h3 className="font-semibold">{t("settings.tab.appearance")}</h3>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-sm">{t("settings.darkMode")}</div>
                <div className="text-xs text-muted-foreground">{t("settings.darkModeHint")}</div>
              </div>
              <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
