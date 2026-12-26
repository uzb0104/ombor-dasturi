import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader, StatCard, PaginationBar, BulkBar, SelectCell } from "@/components/ui-kit";
import { useConfirm, usePagination, useSelection } from "@/lib/ui-hooks";
import { useStore } from "@/lib/store";
import { formatSom, ROLES } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Users, Wallet, TrendingDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, HandCoins, Edit, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/employees")({ component: EmployeesPage });

function EmployeesPage() {
  const { tr } = useLocale();
  const navigate = useNavigate();
  const roleLabel = (r: string) =>
    r === "Admin"
      ? tr("Admin", "Админ")
      : r === "Sotuvchi"
        ? tr("Sotuvchi", "Продавец")
        : r === "Omborchi"
          ? tr("Omborchi", "Кладовщик")
          : r;
  const {
    employees,
    sales,
    sellerCommissions,
    setSellerCommission,
    addEmployee,
    updateEmployee,
    deleteEmployee,
  } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [advanceFor, setAdvanceFor] = useState<string | null>(null);
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [paymentType, setPaymentType] = useState<"Avans" | "Oylik">("Avans");
  const [form, setForm] = useState({
    name: "",
    phone: "",
    role: ROLES[1] as string,
    salary: 4000000,
    commissionPct: 0,
    hireDate: new Date().toISOString().slice(0, 10),
  });
  const { confirmWithReason, confirmNode } = useConfirm();
  const sel = useSelection();
  const pg = usePagination(employees, 50);
  const pageIds = pg.paged.map((p) => p.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => sel.has(id));

  const totalSalary = employees
    .filter((e) => e.status === "Faol")
    .reduce((a, e) => a + e.salary, 0);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const paymentsThisMonth = (employee: (typeof employees)[number], type: "Avans" | "Oylik") =>
    (employee.paymentHistory || [])
      .filter((payment) => payment.type === type && payment.date.startsWith(currentMonth))
      .reduce((sum, payment) => sum + payment.amount, 0);
  const advanceThisMonth = (employee: (typeof employees)[number]) =>
    employee.paymentHistory?.length ? paymentsThisMonth(employee, "Avans") : employee.advance;
  const totalAdvance = employees.reduce((sum, employee) => sum + advanceThisMonth(employee), 0);
  const monthlySalesByEmployee = (empId: string) =>
    sales
      .filter((s) => s.sellerId === empId && s.date.startsWith(currentMonth))
      .reduce((sum, s) => sum + (s.total || 0), 0);
  const monthlyBonusByEmployee = (empId: string) => {
    const pct = Number(sellerCommissions[empId] || 0);
    if (pct <= 0) return 0;
    return Math.round((monthlySalesByEmployee(empId) * pct) / 100);
  };
  const totalBonus = employees.reduce((sum, e) => sum + monthlyBonusByEmployee(e.id), 0);

  const submit = () => {
    if (!form.name) {
      toast.error(tr("Ism majburiy", "Имя обязательно"));
      return;
    }
    const { commissionPct, ...empData } = form;
    if (editing) {
      updateEmployee(editing, {
        ...empData,
        role: form.role as "Admin" | "Sotuvchi" | "Omborchi",
      });
      setSellerCommission(editing, commissionPct);
      toast.success(tr("Yangilandi", "Обновлено"));
    } else {
      const id = `emp_${Math.random().toString(36).slice(2, 9)}`;
      addEmployee({
        id,
        ...empData,
        role: form.role as "Admin" | "Sotuvchi" | "Omborchi",
        advance: 0,
        status: "Faol",
      });
      if (commissionPct > 0) {
        setSellerCommission(id, commissionPct);
      }
      toast.success(tr("Xodim qo'shildi", "Сотрудник добавлен"));
    }
    setOpen(false);
    setEditing(null);
    setForm({
      name: "",
      phone: "",
      role: ROLES[1],
      salary: 4000000,
      commissionPct: 0,
      hireDate: new Date().toISOString().slice(0, 10),
    });
  };

  const startEdit = (id: string) => {
    const e = employees.find((x) => x.id === id);
    if (!e) return;
    setEditing(id);
    setForm({
      name: e.name,
      phone: e.phone,
      role: e.role,
      salary: e.salary,
      commissionPct: Number(sellerCommissions[e.id] || 0),
      hireDate: e.hireDate,
    });
    setOpen(true);
  };

  const recordPayment = () => {
    if (!advanceFor) return;
    const emp = employees.find((e) => e.id === advanceFor);
    if (!emp) return;
    if (advanceAmount <= 0) {
      toast.error(tr("Summa 0 dan katta bo'lishi kerak", "Сумма должна быть больше 0"));
      return;
    }
    const payment = {
      id: `epay_${Math.random().toString(36).slice(2, 9)}`,
      type: paymentType,
      amount: advanceAmount,
      date: new Date().toISOString(),
    };
    updateEmployee(advanceFor, {
      advance: emp.advance + (paymentType === "Avans" ? advanceAmount : 0),
      paymentHistory: [...(emp.paymentHistory || []), payment],
    });
    const ptLabel = paymentType === "Avans" ? tr("Avans", "Аванс") : tr("Oylik", "Зарплата");
    toast.success(`${ptLabel} ${tr("berildi:", "выдано:")} ${formatSom(advanceAmount)}`);
    setAdvanceFor(null);
    setAdvanceAmount(0);
  };

  const removeOne = async (id: string, name: string) => {
    const reason = await confirmWithReason({
      title: tr("Xodimni o'chirish", "Удаление сотрудника"),
      description: tr(`${name} o'chirilsinmi?`, `Удалить сотрудника ${name}?`),
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (reason) {
      deleteEmployee(id, reason);
      toast.success(tr("O'chirildi", "Удалено"));
    }
  };
  const removeBulk = async () => {
    const reason = await confirmWithReason({
      title: tr("Tanlanganlarni o'chirish", "Удаление выбранных"),
      description: tr(
        `${sel.count} ta xodim o'chiriladi.`,
        `Будет удалено сотрудников: ${sel.count}.`,
      ),
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (!reason) return;
    const n = sel.count;
    sel.selected.forEach((id) => deleteEmployee(id, reason));
    sel.clear();
    toast.success(tr(`${n} ta xodim o'chirildi`, `Удалено сотрудников: ${n}`));
  };

  return (
    <div className="space-y-5">
      {confirmNode}
      <PageHeader
        title={tr("Xodimlar", "Сотрудники")}
        subtitle={`${employees.length} ${tr("ta xodim", "сотрудников")}`}
        actions={
          <Dialog
            open={open}
            onOpenChange={(v) => {
              setOpen(v);
              if (!v) setEditing(null);
            }}
          >
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-1" />
                {tr("Yangi xodim", "Новый сотрудник")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editing
                    ? tr("Xodimni tahrirlash", "Редактировать сотрудника")
                    : tr("Yangi xodim", "Новый сотрудник")}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>{tr("F.I.SH", "Ф.И.О.")}</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>{tr("Telefon", "Телефон")}</Label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div>
                  <Label>{tr("Lavozim", "Должность")}</Label>
                  <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {roleLabel(r)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>{tr("Oylik (so'm)", "Зарплата (сум)")}</Label>
                    <Input
                      type="number"
                      value={form.salary}
                      onChange={(e) => setForm({ ...form, salary: +e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>{tr("Savdodan bonus (% KPI)", "Бонус от продаж (% KPI)")}</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={form.commissionPct || ""}
                      placeholder={tr("Masalan: 2", "Например: 2")}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          commissionPct: Math.max(0, Math.min(100, +e.target.value || 0)),
                        })
                      }
                    />
                  </div>
                </div>
                <div>
                  <Label>{tr("Ishga olingan sana", "Дата приёма")}</Label>
                  <Input
                    type="date"
                    value={form.hireDate}
                    onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={submit}>{tr("Saqlash", "Сохранить")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label={tr("Xodimlar", "Сотрудники")}
          value={String(employees.length)}
          icon={Users}
          accent="primary"
        />
        <StatCard
          label={tr("Oylik jami (faol)", "Общий ФОТ (акт.)")}
          value={formatSom(totalSalary)}
          icon={Wallet}
          accent="info"
        />
        <StatCard
          label={tr("Berilgan avanslar", "Выданные авансы")}
          value={formatSom(totalAdvance)}
          icon={TrendingDown}
          accent="warning"
        />
        <StatCard
          label={tr("Shu oy KPI bonuslar", "KPI бонусы за месяц")}
          value={formatSom(totalBonus)}
          icon={Wallet}
          accent="success"
        />
      </div>

      <Card className="rounded-2xl p-3 md:p-4">
        <BulkBar
          count={sel.count}
          onDelete={removeBulk}
          onClear={sel.clear}
          label={tr("xodim tanlandi", "сотрудников выбрано")}
        />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(v) => sel.toggleAll(pageIds, !!v)}
                  />
                </TableHead>
                <TableHead>{tr("F.I.SH", "Ф.И.О.")}</TableHead>
                <TableHead className="hidden sm:table-cell">{tr("Telefon", "Телефон")}</TableHead>
                <TableHead>{tr("Lavozim", "Должность")}</TableHead>
                <TableHead className="hidden md:table-cell">{tr("Sana", "Дата")}</TableHead>
                <TableHead className="text-right">{tr("Oylik", "Зарплата")}</TableHead>
                <TableHead className="hidden lg:table-cell text-right">
                  {tr("KPI Bonus", "KPI Бонус")}
                </TableHead>
                <TableHead className="hidden sm:table-cell text-right">
                  {tr("Avans", "Аванс")}
                </TableHead>
                <TableHead className="hidden md:table-cell text-right">
                  {tr("Qoldiq", "Остаток")}
                </TableHead>
                <TableHead className="hidden sm:table-cell">{tr("Holat", "Статус")}</TableHead>
                <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.paged.map((e) => (
                <TableRow
                  key={e.id}
                  className="hover:bg-muted/40 cursor-pointer transition-colors"
                  data-state={sel.has(e.id) ? "selected" : undefined}
                  onClick={() => navigate({ to: "/employees/$id", params: { id: e.id } })}
                >
                  <TableCell onClick={(ev) => ev.stopPropagation()}>
                    <SelectCell checked={sel.has(e.id)} onChange={() => sel.toggle(e.id)} />
                  </TableCell>
                  <TableCell className="font-medium text-primary hover:underline">
                    <div className="flex items-center gap-1.5">
                      <span>{e.name}</span>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <div className="sm:hidden text-xs text-muted-foreground">{e.phone}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm">{e.phone}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{roleLabel(e.role)}</Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                    {e.hireDate}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatSom(e.salary)}</TableCell>
                  <TableCell className="hidden lg:table-cell text-right tabular-nums">
                    {Number(sellerCommissions[e.id] || 0) > 0 ? (
                      <div className="text-xs">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          +{formatSom(monthlyBonusByEmployee(e.id))}
                        </span>
                        <span className="text-[10px] text-muted-foreground block">
                          {sellerCommissions[e.id]}% {tr("savdodan", "с продаж")}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right tabular-nums text-warning-foreground">
                    {formatSom(advanceThisMonth(e))}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-right tabular-nums font-semibold">
                    {formatSom(
                      Math.max(0, e.salary - advanceThisMonth(e) - paymentsThisMonth(e, "Oylik")),
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant={e.status === "Faol" ? "default" : "secondary"}>
                      {e.status === "Faol" ? tr("Faol", "Активный") : tr("Nofaol", "Неактивный")}
                    </Badge>
                  </TableCell>
                  <TableCell
                    className="text-right whitespace-nowrap"
                    onClick={(ev) => ev.stopPropagation()}
                  >
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setAdvanceFor(e.id);
                        setAdvanceAmount(0);
                        setPaymentType("Avans");
                      }}
                    >
                      <HandCoins className="h-3 w-3 mr-1" />
                      {tr("Avans", "Аванс")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        startEdit(e.id);
                      }}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        removeOne(e.id, e.name);
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <PaginationBar {...pg} />
      </Card>

      <Dialog open={!!advanceFor} onOpenChange={(v) => !v && setAdvanceFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {paymentType === "Avans"
                ? tr("Avans berish", "Выдать аванс")
                : tr("Oylik berish", "Выдать зарплату")}
            </DialogTitle>
          </DialogHeader>
          <div>
            <Label>{tr("To'lov turi", "Тип выплаты")}</Label>
            <Select
              value={paymentType}
              onValueChange={(value) => setPaymentType(value as "Avans" | "Oylik")}
            >
              <SelectTrigger className="mb-3">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Avans">{tr("Avans", "Аванс")}</SelectItem>
                <SelectItem value="Oylik">{tr("Oylik", "Зарплата")}</SelectItem>
              </SelectContent>
            </Select>
            <Label>{tr("Summa (so'm)", "Сумма (сум)")}</Label>
            <Input
              type="number"
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(+e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button onClick={recordPayment}>{tr("Tasdiqlash", "Подтвердить")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
