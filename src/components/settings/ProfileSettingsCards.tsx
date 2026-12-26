import { useState } from "react";
import { Eye, EyeOff, Lock, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale, useT } from "@/lib/i18n";
import { roleLabel } from "@/lib/i18n/helpers";
import type { SessionUser } from "@/lib/types";

interface ProfileSettingsCardsProps {
  user: SessionUser | null;
  updateProfile: (updates: { name: string; email: string }) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
}

export function ProfileSettingsCards({
  user,
  updateProfile,
  changePassword,
}: ProfileSettingsCardsProps) {
  const t = useT();
  const { tr } = useLocale();
  const isBranchAccount = Boolean(user?.branch);
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profileEmail, setProfileEmail] = useState(user?.email || "");
  const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
  const [visiblePass, setVisiblePass] = useState<Record<"current" | "new" | "confirm", boolean>>({
    current: false,
    new: false,
    confirm: false,
  });

  const handleProfileSave = async () => {
    if (!profileName.trim()) {
      toast.error(t("settings.nameEmpty"));
      return;
    }
    if (!profileEmail.trim()) {
      toast.error(tr("Email yoki Login kiritilishi shart", "Необходимо указать Email или Логин"));
      return;
    }
    const ok = await updateProfile({ name: profileName.trim(), email: profileEmail.trim() });
    if (ok) {
      toast.success(t("settings.profileUpdated"));
    }
  };

  const handlePasswordChange = async () => {
    if (!passwords.current || !passwords.new || !passwords.confirm) {
      toast.error(t("toast.fillAll"));
      return;
    }
    if (passwords.new !== passwords.confirm) {
      toast.error(t("toast.passwordMismatch"));
      return;
    }
    const ok = await changePassword(passwords.current, passwords.new);
    if (ok) {
      toast.success(t("settings.passwordUpdated"));
      setPasswords({ current: "", new: "", confirm: "" });
    }
  };

  const passwordFields: Array<{
    key: "current" | "new" | "confirm";
    label: string;
    autoComplete: string;
  }> = [
    {
      key: "current",
      label: t("settings.currentPassword"),
      autoComplete: "current-password",
    },
    {
      key: "new",
      label: t("settings.newPassword"),
      autoComplete: "new-password",
    },
    {
      key: "confirm",
      label: t("settings.confirmPassword"),
      autoComplete: "new-password",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl items-start">
      <Card className="p-4 sm:p-5 rounded-xl space-y-3.5 border-border/60 shadow-xs">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <UserIcon className="h-4 w-4 text-primary" />
          {t("settings.myProfile")}
        </h3>
        <div className="space-y-2.5">
          <div>
            <Label className="text-xs text-muted-foreground">{t("common.name")}</Label>
            <Input
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="h-9 text-xs sm:text-sm mt-1"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">
              {tr("Email / Login", "Email / Логин")}
            </Label>
            <Input
              value={profileEmail}
              disabled={isBranchAccount}
              onChange={(e) => setProfileEmail(e.target.value)}
              placeholder={tr("admin@avtostock.uz yoki login", "admin@avtostock.uz или логин")}
              className={`h-9 text-xs sm:text-sm mt-1 ${isBranchAccount ? "bg-muted/40" : ""}`}
            />
            {isBranchAccount && (
              <p className="text-[11px] text-muted-foreground mt-1">
                {tr(
                  "Filial logini faqat Bosh do'kon Admini tomonidan o'zgartiriladi.",
                  "Логин филиала может изменить только администратор главного магазина.",
                )}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs text-muted-foreground">{t("common.role")}</Label>
              <Input
                value={user?.role ? roleLabel(t, user.role) : ""}
                disabled
                className="h-9 text-xs mt-1 bg-muted/40"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">{t("settings.userId")}</Label>
              <Input
                value={user?.id}
                disabled
                className="h-9 text-[11px] font-mono mt-1 bg-muted/40"
              />
            </div>
          </div>
        </div>
        <div className="pt-1">
          <Button
            size="sm"
            onClick={() => void handleProfileSave()}
            className="h-8 px-4 text-xs font-semibold"
          >
            {t("common.save")}
          </Button>
        </div>
      </Card>

      <Card className="p-4 sm:p-5 rounded-xl space-y-3.5 border-border/60 shadow-xs">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" />
          {t("settings.changePassword")}
        </h3>
        {isBranchAccount ? (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
            <p className="font-semibold">
              🔒 {tr("Filial paroli himoyalangan", "Пароль филиала защищён")}
            </p>
            <p className="leading-relaxed">
              {tr(
                "Filial hisobining kirish paroli (kodi) Bosh do'kon tomonidan belgilanadi va filial ichidan o'zgartirib bo'lmaydi. Parolni yangilash uchun Bosh do'kon Adminiga murojaat qiling.",
                "Пароль входа аккаунта филиала задаётся главным магазином и не может быть изменён из филиала. Для смены пароля обратитесь к администратору главного магазина.",
              )}
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handlePasswordChange();
            }}
            className="space-y-2.5"
          >
            {passwordFields.map((field) => {
              const isShown = visiblePass[field.key];
              return (
                <div key={field.key}>
                  <Label className="text-xs text-muted-foreground">{field.label}</Label>
                  <div className="relative mt-1">
                    <Input
                      type={isShown ? "text" : "password"}
                      value={passwords[field.key]}
                      onChange={(e) =>
                        setPasswords((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="h-9 text-xs sm:text-sm pr-9"
                      autoComplete={field.autoComplete}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVisiblePass((prev) => ({ ...prev, [field.key]: !prev[field.key] }))
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-0.5"
                      tabIndex={-1}
                    >
                      {isShown ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
            <div className="pt-1">
              <Button size="sm" type="submit" className="h-8 px-4 text-xs font-semibold">
                {t("common.change")}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
