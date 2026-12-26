import { Fragment, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Calendar,
  ChevronDown,
  Clock,
  Edit,
  Info,
  LogIn,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import { daysUntilExpiry, formatDate, formatSom, getSaasPlanLabel } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { StoreTenant } from "@/lib/types";
import { getPaymentStatusBadgeMeta, isStoreGraceActive } from "./payment-schedule";
import { StoreBranchesTreeRow } from "./StoreBranchesTreeRow";
import { isExpiredDate } from "./stores-constants";

export type StoreStatusFilter =
  | "all"
  | "active"
  | "grace"
  | "expiring"
  | "unpaid"
  | "blocked"
  | "expired";

export interface StoreListStats {
  total: number;
  active: number;
  grace: number;
  expiringSoon: number;
  unpaidThisMonth: number;
  blocked: number;
  expired: number;
  totalTurnover: number;
  totalSalesCount: number;
  totalProductsCount: number;
  planCounts: { Start: number; Pro: number; Business: number };
  topStores: StoreTenant[];
}

interface StoreListTabProps {
  stores: StoreTenant[];
  filtered: StoreTenant[];
  stats: StoreListStats;
  activeStoreId: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StoreStatusFilter;
  onStatusFilterChange: (value: StoreStatusFilter) => void;
  onToggleActive: (s: StoreTenant) => void;
  onOpenPayment: (s: StoreTenant) => void;
  onOpenGrace: (s: StoreTenant) => void;
  onOpenDetails: (s: StoreTenant) => void;
  onEnterStore: (s: StoreTenant) => void;
  onOpenEdit: (s: StoreTenant) => void;
  onDeleteStore: (s: StoreTenant) => void;
}

export function StoreListTab({
  stores,
  filtered,
  stats,
  activeStoreId,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onToggleActive,
  onOpenPayment,
  onOpenGrace,
  onOpenDetails,
  onEnterStore,
  onOpenEdit,
  onDeleteStore,
}: StoreListTabProps) {
  const { isRu, tr } = useLocale();
  const [expandedStores, setExpandedStores] = useState<Record<string, boolean>>({});

  const toggleExpand = (storeId: string) => {
    setExpandedStores((prev) => ({ ...prev, [storeId]: !prev[storeId] }));
  };

  return (
    <Card className="rounded-2xl border-border/60">
      <div className="p-4 border-b flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={tr(
              "Do'kon nomi, egasi yoki telefon...",
              "Название магазина, владелец или телефон...",
            )}
            className="pl-9 h-9"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => onStatusFilterChange(v as StoreStatusFilter)}
        >
          <SelectTrigger className="w-full sm:w-64 h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {tr("Barchasi", "Все")} ({stores.length})
            </SelectItem>
            <SelectItem value="active">
              {tr("Faol", "Активные")} ({stats.active})
            </SelectItem>
            <SelectItem value="grace">
              {tr("Imtiyozli ochiq", "Льготный доступ")} ({stats.grace})
            </SelectItem>
            <SelectItem value="expiring">
              {tr("Tez orada tugaydi", "Скоро истекают")} ({stats.expiringSoon})
            </SelectItem>
            <SelectItem value="unpaid">
              {tr("Bu oy to'lov qilmaganlar", "Не оплатили в этом месяце")} ({stats.unpaidThisMonth}
              )
            </SelectItem>
            <SelectItem value="blocked">
              {tr("Bloklangan", "Заблокированные")} ({stats.blocked})
            </SelectItem>
            <SelectItem value="expired">
              {tr("Muddati tugagan", "Истекшие")} ({stats.expired})
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Do'kon", "Магазин")}</TableHead>
              <TableHead>{tr("Tarif & Muddat", "Тариф и срок")}</TableHead>
              <TableHead>{tr("Xodimlar", "Сотрудники")}</TableHead>
              <TableHead>{tr("Ko'rsatkichlar", "Показатели")}</TableHead>
              <TableHead>{tr("Holat", "Статус")}</TableHead>
              <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                  {tr("Do'konlar topilmadi", "Магазины не найдены")}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((s) => {
                const inGrace = isStoreGraceActive(s);
                const expired = isExpiredDate(s.expiresAt);
                const strictlyExpired = expired && !inGrace;
                const daysLeft = daysUntilExpiry(s.expiresAt);
                const expiringSoon =
                  s.active && !expired && daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
                const isCurrentPreview = activeStoreId === s.id;
                const isExpanded = Boolean(expandedStores[s.id]);
                return (
                  <Fragment key={s.id}>
                    <TableRow className="hover:bg-muted/30">
                      <TableCell>
                        <div className="font-semibold text-sm flex items-center gap-2">
                          <span>{s.name}</span>
                          {s.id === "store_default" && (
                            <Badge variant="outline" className="text-[10px]">
                              {tr("Standart", "Стандарт")}
                            </Badge>
                          )}
                          {isCurrentPreview && (
                            <Badge className="text-[10px]">
                              {tr("Faol ko'rilmoqda", "Активен просмотр")}
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {s.ownerName || "—"} {s.phone ? `· ${s.phone}` : ""}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <Badge variant="secondary">
                            {getSaasPlanLabel(s.plan || "Start", s.plan || "Start", isRu)}
                          </Badge>
                          {s.monthPaymentStatus === "To'langan" || s.paidThisMonth ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            >
                              {tr("Shu oy to'langan", "Оплачено в этом мес.")}
                            </Badge>
                          ) : s.monthPaymentStatus === "Qisman" ||
                            s.monthPaymentStatus === "Kutilmoqda" ? (
                            <Badge
                              variant="outline"
                              className={`text-[10px] px-1.5 py-0 ${getPaymentStatusBadgeMeta(s.monthPaymentStatus, isRu).className}`}
                            >
                              {getPaymentStatusBadgeMeta(s.monthPaymentStatus, isRu).label}
                            </Badge>
                          ) : (
                            s.active && (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              >
                                {tr("To'lov kutilmoqda", "Ожидается оплата")}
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
                              <span>{tr("Cheksiz", "Бессрочно")}</span>
                            )}
                          </span>
                          {expiringSoon && (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            >
                              <AlertTriangle className="h-2.5 w-2.5 mr-1 text-amber-600 dark:text-amber-400" />
                              {daysLeft === 0
                                ? tr("Bugun tugaydi", "Истекает сегодня")
                                : tr(`${daysLeft} kun qoldi`, `Осталось ${daysLeft} дн.`)}
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs tabular-nums">
                        <div className="font-medium">
                          {s.usersCount ?? 0} / {s.maxUsers > 0 ? s.maxUsers : "∞"}{" "}
                          {tr("xodim", "сотр.")}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {s.branchesCount ?? 0} / {s.maxBranches ?? 3} {tr("filial", "филиал(ов)")}
                        </div>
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
                          {tr("Oxirgi sotuv:", "Последняя продажа:")}{" "}
                          {s.lastSaleDate ? formatDate(s.lastSaleDate) : tr("Yo'q", "Нет")}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={s.active}
                            onCheckedChange={() => onToggleActive(s)}
                            aria-label={tr(
                              "Do'konni faollashtirish yoki bloklash",
                              "Активировать или заблокировать магазин",
                            )}
                          />
                          {!s.active ? (
                            <Badge variant="destructive" className="text-[10px]">
                              {tr("Bloklangan", "Заблокирован")}
                            </Badge>
                          ) : inGrace ? (
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenGrace(s)}
                                className="inline-flex items-center rounded-md border border-indigo-500/50 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/25 transition w-fit cursor-pointer"
                                title={
                                  s.graceNote ||
                                  tr("Imtiyozli ruxsatni tahrirlash", "Изменить льготный доступ")
                                }
                              >
                                <ShieldCheck className="h-3 w-3 mr-1" />
                                {tr(
                                  `Imtiyoz (${formatDate(s.graceUntil)} gacha)`,
                                  `Льгота (до ${formatDate(s.graceUntil)})`,
                                )}
                              </button>
                              {s.graceNote && (
                                <span className="text-[10px] text-muted-foreground max-w-[140px] truncate">
                                  {s.graceNote}
                                </span>
                              )}
                            </div>
                          ) : strictlyExpired ? (
                            <div className="flex flex-col gap-1">
                              <Badge
                                variant="outline"
                                className="text-[10px] border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300 w-fit"
                              >
                                <Clock className="h-3 w-3 mr-1" />
                                {tr("Muddati tugagan", "Срок истёк")}
                              </Badge>
                              <button
                                type="button"
                                onClick={() => onOpenGrace(s)}
                                className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline text-left cursor-pointer"
                              >
                                {tr("+ Vaqtincha ochish", "+ Открыть временно")}
                              </button>
                            </div>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            >
                              {tr("Faol", "Активен")}
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-grid grid-cols-[84px_88px_84px_32px_32px_32px] items-center justify-items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-full px-2 text-xs gap-1 justify-center"
                            onClick={() => onOpenPayment(s)}
                            title={tr(
                              "Obuna to'lovini qabul qilish va muddatni uzaytirish",
                              "Принять оплату подписки и продлить срок",
                            )}
                          >
                            <Banknote className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            {tr("To'lov", "Оплата")}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-full px-2 text-xs gap-1 justify-center"
                            onClick={() => onOpenDetails(s)}
                            title={tr(
                              "Do'kon statistikasi va xodimlarini ko'rish",
                              "Статистика и сотрудники магазина",
                            )}
                          >
                            <Info className="h-3.5 w-3.5" />
                            {tr("Batafsil", "Подробнее")}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 w-full px-2 text-xs gap-1 justify-center"
                            onClick={() => onEnterStore(s)}
                            title={tr(
                              "Tekshirish rejimi: do'kon menyularini vaqtincha ochish",
                              "Режим проверки: временно открыть меню магазина",
                            )}
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            {tr("Kirish", "Войти")}
                          </Button>
                          <Button
                            size="icon"
                            variant={isExpanded ? "secondary" : "ghost"}
                            className="h-8 w-8"
                            onClick={() => toggleExpand(s.id)}
                            title={
                              isExpanded
                                ? tr("Filiallarni yopish", "Скрыть филиалы")
                                : tr("Do'kon filiallarini ko'rish", "Показать филиалы магазина")
                            }
                            aria-expanded={isExpanded}
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform duration-200 ${
                                isExpanded ? "rotate-180" : ""
                              }`}
                            />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => onOpenEdit(s)}
                            title={tr("Tahrirlash", "Редактировать")}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          {s.id !== "store_default" && s.id !== "store_demo_zapzap" ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => onDeleteStore(s)}
                              title={tr("O'chirish", "Удалить")}
                            >
                              <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                            </Button>
                          ) : (
                            <span className="inline-block h-8 w-8" aria-hidden="true" />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                    {isExpanded && <StoreBranchesTreeRow store={s} />}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
