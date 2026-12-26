import {
  Banknote,
  Edit,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatDateTime, formatSom, getSaasPlanLabel } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type {
  SaasPayment,
  SaasPaymentStatus,
  SaasPlanConfig,
  StoreDetails,
  StoreEmployeeSummary,
  StoreTenant,
} from "@/lib/types";
import { isStoreGraceActive } from "./payment-schedule";
import { StoreDetailsScheduleStrip } from "./StoreDetailsScheduleStrip";
import { isExpiredDate } from "./stores-constants";

interface StoreDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  detailsLoading: boolean;
  storeDetails: StoreDetails | null;
  storePayments: SaasPayment[];
  plansMap: Record<string, SaasPlanConfig>;
  resetUser: StoreEmployeeSummary | null;
  onSelectResetUser: (u: StoreEmployeeSummary | null) => void;
  resetPass: string;
  onResetPassChange: (value: string) => void;
  showResetPass: boolean;
  onToggleShowResetPass: () => void;
  savingUserAction: boolean;
  onToggleEmployeeActive: (u: StoreEmployeeSummary) => void;
  onResetEmployeePassword: () => void;
  onOpenPayment: (
    target: StoreTenant,
    preset?: { billingMonth?: string; amount?: number; status?: SaasPaymentStatus },
  ) => void;
  onOpenGrace: (target: StoreTenant) => void;
  onOpenEdit: (target: StoreTenant) => void;
  onEnterStore: (target: StoreTenant) => void;
}

export function StoreDetailsDialog({
  open,
  onOpenChange,
  detailsLoading,
  storeDetails,
  storePayments,
  plansMap,
  resetUser,
  onSelectResetUser,
  resetPass,
  onResetPassChange,
  showResetPass,
  onToggleShowResetPass,
  savingUserAction,
  onToggleEmployeeActive,
  onResetEmployeePassword,
  onOpenPayment,
  onOpenGrace,
  onOpenEdit,
  onEnterStore,
}: StoreDetailsDialogProps) {
  const { isRu, tr } = useLocale();
  const inGrace = storeDetails ? isStoreGraceActive(storeDetails) : false;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            <span>{storeDetails?.name || tr("Do'kon ma'lumotlari", "Данные магазина")}</span>
            {storeDetails && (
              <Badge
                variant={storeDetails.active ? "outline" : "destructive"}
                className={`text-xs ${
                  !storeDetails.active
                    ? ""
                    : inGrace
                      ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : isExpiredDate(storeDetails.expiresAt)
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {!storeDetails.active
                  ? tr("Bloklangan", "Заблокирован")
                  : inGrace
                    ? tr(
                        `Imtiyozli (${formatDate(storeDetails.graceUntil)} gacha)`,
                        `Льготный (до ${formatDate(storeDetails.graceUntil)})`,
                      )
                    : isExpiredDate(storeDetails.expiresAt)
                      ? tr("Muddati tugagan", "Срок истёк")
                      : tr("Faol", "Активен")}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {storeDetails && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3.5 text-xs">
              <div className="space-y-1">
                <div className="text-muted-foreground">{tr("Egasi", "Владелец")}</div>
                <div className="font-medium text-sm">{storeDetails.ownerName || "—"}</div>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">
                  {tr("Tarif & Tugash sanasi", "Тариф и дата окончания")}
                </div>
                <div className="font-medium text-sm flex items-center gap-2">
                  <Badge variant="secondary">
                    {getSaasPlanLabel(
                      storeDetails.plan || "Start",
                      storeDetails.plan || "Start",
                      isRu,
                    )}
                  </Badge>
                  <span>
                    {storeDetails.expiresAt
                      ? formatDate(storeDetails.expiresAt)
                      : tr("Cheksiz", "Бессрочно")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {storeDetails.phone || tr("Telefon ko'rsatilmagan", "Телефон не указан")}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {storeDetails.address || tr("Manzil ko'rsatilmagan", "Адрес не указан")}
                </span>
              </div>
              {storeDetails.note && (
                <div className="sm:col-span-2 pt-1 border-t text-muted-foreground">
                  {tr("Izoh:", "Примечание:")}{" "}
                  <span className="text-foreground">{storeDetails.note}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-xl border p-3">
                <div className="text-[11px] text-muted-foreground">
                  {tr("Xodimlar", "Сотрудники")}
                </div>
                <div className="text-base font-bold tabular-nums mt-0.5">
                  {storeDetails.usersCount ?? 0} /{" "}
                  {storeDetails.maxUsers > 0 ? storeDetails.maxUsers : "∞"}
                </div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-[11px] text-muted-foreground">
                  {tr("Filiallar", "Филиалы")}
                </div>
                <div className="text-base font-bold tabular-nums mt-0.5">
                  {storeDetails.branchesCount ?? storeDetails.branches?.length ?? 0} /{" "}
                  {storeDetails.maxBranches ?? 3}
                </div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-[11px] text-muted-foreground">{tr("Tovarlar", "Товары")}</div>
                <div className="text-base font-bold tabular-nums mt-0.5">
                  {storeDetails.productsCount ?? 0} {tr("xil", "вид.")}
                </div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-[11px] text-muted-foreground">{tr("Sotuvlar", "Продажи")}</div>
                <div className="text-base font-bold tabular-nums mt-0.5">
                  {storeDetails.salesCount ?? 0} {tr("ta", "шт.")}
                </div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-[11px] text-muted-foreground">
                  {tr("Jami savdo", "Общие продажи")}
                </div>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  {formatSom(storeDetails.totalSalesAmount ?? 0)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground px-1">
              <span>
                {tr("Yaratilgan:", "Создан:")} {formatDateTime(storeDetails.createdAt)}
              </span>
              <span>
                {tr("Oxirgi sotuv:", "Последняя продажа:")}{" "}
                {storeDetails.lastSaleDate
                  ? formatDateTime(storeDetails.lastSaleDate)
                  : tr("Hali sotuv yo'q", "Продаж ещё нет")}
              </span>
            </div>

            {storeDetails.branches && storeDetails.branches.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-muted-foreground mr-1">{tr("Filiallar:", "Филиалы:")}</span>
                {storeDetails.branches.map((br) => (
                  <Badge key={br} variant="outline" className="text-[11px]">
                    {br}
                  </Badge>
                ))}
              </div>
            )}

            <StoreDetailsScheduleStrip
              store={storeDetails}
              storePayments={storePayments}
              plansMap={plansMap}
              onSelectMonth={(preset) => {
                onOpenChange(false);
                onOpenPayment(storeDetails, preset);
              }}
            />

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <UserCheck className="h-3.5 w-3.5" />
                {tr("Do'kon xodimlari", "Сотрудники магазина")} ({storeDetails.users?.length || 0})
              </div>

              {resetUser && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5" />
                      {tr(
                        `"${resetUser.name}" (${resetUser.email}) uchun yangi parol`,
                        `Новый пароль для «${resetUser.name}» (${resetUser.email})`,
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectResetUser(null);
                        onResetPassChange("");
                      }}
                      className="text-muted-foreground hover:text-foreground text-[11px]"
                    >
                      {tr("Bekor qilish", "Отмена")}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Input
                        type={showResetPass ? "text" : "password"}
                        value={resetPass}
                        onChange={(e) => onResetPassChange(e.target.value)}
                        placeholder={tr(
                          "Yangi parol (kamida 4 belgi)",
                          "Новый пароль (минимум 4 символа)",
                        )}
                        className="h-8 text-xs pr-8 bg-background"
                      />
                      <button
                        type="button"
                        onClick={onToggleShowResetPass}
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
                      onClick={onResetEmployeePassword}
                    >
                      {savingUserAction
                        ? tr("Saqlanmoqda...", "Сохранение...")
                        : tr("Saqlash", "Сохранить")}
                    </Button>
                  </div>
                </div>
              )}

              {detailsLoading ? (
                <div className="flex items-center justify-center py-6 text-xs text-muted-foreground gap-2 border rounded-xl">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {tr("Xodimlar yuklanmoqda...", "Загрузка сотрудников...")}
                </div>
              ) : !storeDetails.users || storeDetails.users.length === 0 ? (
                <div className="text-center py-5 text-xs text-muted-foreground border rounded-xl">
                  {tr(
                    "Bu do'konga biriktirilgan xodimlar topilmadi",
                    "Сотрудники этого магазина не найдены",
                  )}
                </div>
              ) : (
                <div className="border rounded-xl overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="h-9 text-xs">{tr("Ism", "Имя")}</TableHead>
                        <TableHead className="h-9 text-xs">{tr("Login", "Логин")}</TableHead>
                        <TableHead className="h-9 text-xs">{tr("Lavozim", "Должность")}</TableHead>
                        <TableHead className="h-9 text-xs">{tr("Filial", "Филиал")}</TableHead>
                        <TableHead className="h-9 text-xs">{tr("Holat", "Статус")}</TableHead>
                        <TableHead className="h-9 text-xs text-right">
                          {tr("Boshqarish", "Управление")}
                        </TableHead>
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
                            <Badge variant="outline" className="text-[10px]">
                              {u.branch || tr("Bosh do'kon", "Главный магазин")}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-2 text-xs">
                            <div className="flex items-center gap-1.5">
                              <Switch
                                checked={u.active}
                                disabled={savingUserAction}
                                onCheckedChange={() => onToggleEmployeeActive(u)}
                                aria-label={tr(
                                  "Xodim holatini o'zgartirish",
                                  "Изменить статус сотрудника",
                                )}
                              />
                              <Badge
                                variant={u.active ? "outline" : "destructive"}
                                className={`text-[10px] ${
                                  u.active
                                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : ""
                                }`}
                              >
                                {u.active ? tr("Faol", "Активен") : tr("Nofaol", "Неактивен")}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="py-2 text-xs text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] gap-1 px-2"
                              onClick={() => {
                                onSelectResetUser(u);
                                onResetPassChange("");
                              }}
                              title={tr("Xodim parolini tiklash", "Сбросить пароль сотрудника")}
                            >
                              <KeyRound className="h-3 w-3" />
                              {tr("Parol", "Пароль")}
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tr("Yopish", "Закрыть")}
          </Button>
          {storeDetails && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  const target = storeDetails;
                  onOpenChange(false);
                  onOpenPayment(target);
                }}
              >
                <Banknote className="h-3.5 w-3.5 mr-1.5 text-emerald-500" />
                {tr("To'lov", "Оплата")}
              </Button>
              {isExpiredDate(storeDetails.expiresAt) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    const target = storeDetails;
                    onOpenChange(false);
                    onOpenGrace(target);
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-indigo-500" />
                  {tr("Imtiyoz", "Льгота")}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  const target = storeDetails;
                  onOpenChange(false);
                  onOpenEdit(target);
                }}
              >
                <Edit className="h-3.5 w-3.5 mr-1.5" />
                {tr("Tahrirlash", "Редактировать")}
              </Button>
              <Button
                onClick={() => {
                  const target = storeDetails;
                  onOpenChange(false);
                  onEnterStore(target);
                }}
              >
                <LogIn className="h-3.5 w-3.5 mr-1.5" />
                {tr("Tekshirish rejimi (Kirish)", "Режим проверки (Войти)")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
