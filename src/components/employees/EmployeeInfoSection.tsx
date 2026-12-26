import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui-kit";
import { formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import {
  User,
  Phone,
  Briefcase,
  Calendar,
  Wallet,
  TrendingDown,
  HandCoins,
  DollarSign,
  CheckCircle,
  XCircle,
} from "lucide-react";
import type { Employee } from "@/lib/types";

interface EmployeeInfoSectionProps {
  employee: Employee;
  advanceThisMonth: number;
  salaryPaidThisMonth: number;
  remainingThisMonth: number;
  totalAdvanceAllTime: number;
  totalPaidAllTime: number;
  paymentsCount: number;
  commissionPct?: number;
  monthlySalesTotal?: number;
  monthlyBonus?: number;
}

export function EmployeeInfoSection({
  employee,
  advanceThisMonth,
  salaryPaidThisMonth,
  remainingThisMonth,
  totalAdvanceAllTime,
  totalPaidAllTime,
  paymentsCount,
  commissionPct = 0,
  monthlySalesTotal = 0,
  monthlyBonus = 0,
}: EmployeeInfoSectionProps) {
  const { tr } = useLocale();
  const roleLabel = (r: string) =>
    r === "Admin"
      ? tr("Admin", "Админ")
      : r === "Sotuvchi"
        ? tr("Sotuvchi", "Продавец")
        : r === "Omborchi"
          ? tr("Omborchi", "Кладовщик")
          : r;
  return (
    <>
      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={tr("Belgilangan oylik", "Назначенная зарплата")}
          value={formatSom(employee.salary)}
          icon={Wallet}
          accent="primary"
        />
        <StatCard
          label={tr("Shu oygi avans", "Аванс за этот месяц")}
          value={formatSom(advanceThisMonth)}
          icon={TrendingDown}
          accent="warning"
        />
        <StatCard
          label={tr("Shu oygi oylik to'lovi", "Выплата зарплаты за месяц")}
          value={formatSom(salaryPaidThisMonth)}
          icon={HandCoins}
          accent="success"
        />
        <StatCard
          label={tr("Qoldiq to'lov (shu oy)", "Остаток к выплате (за месяц)")}
          value={formatSom(remainingThisMonth)}
          icon={DollarSign}
          accent="info"
        />
      </div>

      {/* Employee Info Card & Summary */}
      <Card className="rounded-2xl p-5 border-border/60">
        <h3 className="text-base font-semibold mb-4 flex items-center gap-2">
          <User className="h-5 w-5 text-primary" />
          {tr("Xodim haqida ma'lumot", "Информация о сотруднике")}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <User className="h-3.5 w-3.5" /> {tr("F.I.SH", "Ф.И.О.")}
            </div>
            <div className="font-semibold text-base">{employee.name}</div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Phone className="h-3.5 w-3.5" /> {tr("Telefon raqami", "Номер телефона")}
            </div>
            <div className="font-medium">{employee.phone || "—"}</div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Briefcase className="h-3.5 w-3.5" /> {tr("Lavozim", "Должность")}
            </div>
            <div>
              <Badge variant="secondary" className="font-medium">
                {roleLabel(employee.role)}
              </Badge>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5" /> {tr("Ishga kirgan sana", "Дата приёма")}
            </div>
            <div className="font-medium">{employee.hireDate || "—"}</div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {tr("Holati", "Статус")}
            </div>
            <div>
              {employee.status === "Faol" ? (
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 border-none">
                  <CheckCircle className="h-3 w-3 mr-1" /> {tr("Faol", "Активный")}
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-muted-foreground">
                  <XCircle className="h-3 w-3 mr-1" /> {tr("Nofaol", "Неактивный")}
                </Badge>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {tr("Jami berilgan avanslar (Barcha davr)", "Всего выдано авансов (за всё время)")}
            </div>
            <div className="font-semibold text-amber-600 dark:text-amber-400">
              {formatSom(totalAdvanceAllTime)}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {tr("Jami to'lovlar (Oylik + Avans)", "Всего выплат (Зарплата + Аванс)")}
            </div>
            <div className="font-semibold text-primary">{formatSom(totalPaidAllTime)}</div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {tr("Barcha o'zgarishlar va to'lovlar soni", "Всего записей выплат")}
            </div>
            <div className="font-medium">
              {paymentsCount} {tr("ta yozuv", "зап.")}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {tr(
                `Shu oygi savdo va KPI bonus (${commissionPct}%)`,
                `Продажи и KPI бонус за месяц (${commissionPct}%)`,
              )}
            </div>
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">
              +{formatSom(monthlyBonus)}{" "}
              <span className="text-[11px] text-muted-foreground font-normal">
                ({tr("savdo:", "продажи:")} {formatSom(monthlySalesTotal)})
              </span>
            </div>
          </div>
        </div>
      </Card>
    </>
  );
}
