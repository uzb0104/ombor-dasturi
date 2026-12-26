import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import { formatSom } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui-kit";
import { Plus, Edit } from "lucide-react";
import { toast } from "sonner";
import { EmployeeInfoSection } from "./EmployeeInfoSection";
import { EmployeePaymentsTable } from "./EmployeePaymentsTable";
import { EmployeePaymentDialog } from "./EmployeePaymentDialog";
import { EmployeeEditDialog, type EmployeeEditFormData } from "./EmployeeEditDialog";

interface EmployeeDetailPageProps {
  id: string;
}

export function EmployeeDetailPage({ id }: EmployeeDetailPageProps) {
  const { tr } = useLocale();
  const navigate = useNavigate();
  const { employees, sales, sellerCommissions, setSellerCommission, updateEmployee } = useStore();

  const employee = employees.find((e) => e.id === id);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentType, setPaymentType] = useState<"Avans" | "Oylik">("Avans");
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentNote, setPaymentNote] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<EmployeeEditFormData>({
    name: "",
    phone: "",
    role: "",
    salary: 0,
    commissionPct: 0,
    hireDate: "",
    status: "Faol",
  });

  if (!employee) {
    return (
      <div className="space-y-5">
        <PageHeader
          title={tr("Xodim topilmadi", "Сотрудник не найден")}
          subtitle={tr(
            "So'ralgan xodim tizimda mavjud emas yoki o'chirilgan.",
            "Запрашиваемый сотрудник не найден или удалён.",
          )}
          onBack={() => navigate({ to: "/employees" })}
        />
      </div>
    );
  }

  const currentMonth = new Date().toISOString().slice(0, 7);
  const payments = employee.paymentHistory || [];

  const advanceThisMonth = payments
    .filter((p) => p.type === "Avans" && p.date.startsWith(currentMonth))
    .reduce((sum, p) => sum + p.amount, 0);

  const salaryPaidThisMonth = payments
    .filter((p) => p.type === "Oylik" && p.date.startsWith(currentMonth))
    .reduce((sum, p) => sum + p.amount, 0);

  const totalAdvanceAllTime = payments
    .filter((p) => p.type === "Avans")
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPaidAllTime = payments.reduce((sum, p) => sum + p.amount, 0);

  const commissionPct = Number(sellerCommissions[employee.id] || 0);
  const monthlySalesTotal = sales
    .filter((s) => s.sellerId === employee.id && s.date.startsWith(currentMonth))
    .reduce((sum, s) => sum + (s.total || 0), 0);
  const monthlyBonus =
    commissionPct > 0 ? Math.round((monthlySalesTotal * commissionPct) / 100) : 0;

  const remainingThisMonth = Math.max(
    0,
    (employee.salary || 0) + monthlyBonus - advanceThisMonth - salaryPaidThisMonth,
  );

  const handlePayment = () => {
    if (paymentAmount <= 0) {
      toast.error(tr("Summa 0 dan katta bo'lishi kerak", "Сумма должна быть больше 0"));
      return;
    }

    const newPayment = {
      id: `epay_${Math.random().toString(36).slice(2, 9)}`,
      type: paymentType,
      amount: paymentAmount,
      date: new Date().toISOString(),
      note: paymentNote.trim() || undefined,
    };

    updateEmployee(employee.id, {
      advance: employee.advance + (paymentType === "Avans" ? paymentAmount : 0),
      paymentHistory: [...payments, newPayment],
    });

    const typeLabel = paymentType === "Avans" ? tr("Avans", "Аванс") : tr("Oylik", "Зарплата");
    toast.success(
      tr(
        `${typeLabel} muvaffaqiyatli berildi: ${formatSom(paymentAmount)}`,
        `${typeLabel} выдан(а): ${formatSom(paymentAmount)}`,
      ),
    );
    setPaymentOpen(false);
    setPaymentAmount(0);
    setPaymentNote("");
  };

  const openEditDialog = () => {
    setEditForm({
      name: employee.name,
      phone: employee.phone,
      role: employee.role,
      salary: employee.salary,
      commissionPct,
      hireDate: employee.hireDate,
      status: employee.status,
    });
    setEditOpen(true);
  };

  const handleEditSubmit = () => {
    if (!editForm.name) {
      toast.error(tr("Ism majburiy", "Имя обязательно"));
      return;
    }
    const { commissionPct: nextPct, ...empUpdates } = editForm;
    updateEmployee(employee.id, {
      ...empUpdates,
      role: editForm.role as "Admin" | "Sotuvchi" | "Omborchi",
    });
    setSellerCommission(employee.id, nextPct);
    toast.success(tr("Xodim ma'lumotlari yangilandi", "Данные сотрудника обновлены"));
    setEditOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={employee.name}
        subtitle={`${employee.role} • ${tr("Tel:", "Тел:")} ${employee.phone || tr("Kiritilmagan", "Не указан")}`}
        onBack={() => navigate({ to: "/employees" })}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={openEditDialog}>
              <Edit className="h-4 w-4 mr-1.5" />
              {tr("Tahrirlash", "Редактировать")}
            </Button>
            <Button
              onClick={() => {
                setPaymentType("Avans");
                setPaymentAmount(0);
                setPaymentNote("");
                setPaymentOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              {tr("To'lov berish", "Выдать выплату")}
            </Button>
          </div>
        }
      />

      <EmployeeInfoSection
        employee={employee}
        advanceThisMonth={advanceThisMonth}
        salaryPaidThisMonth={salaryPaidThisMonth}
        remainingThisMonth={remainingThisMonth}
        totalAdvanceAllTime={totalAdvanceAllTime}
        totalPaidAllTime={totalPaidAllTime}
        paymentsCount={payments.length}
        commissionPct={commissionPct}
        monthlySalesTotal={monthlySalesTotal}
        monthlyBonus={monthlyBonus}
      />

      <EmployeePaymentsTable payments={payments} employeeName={employee.name} />

      <EmployeePaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        employeeName={employee.name}
        paymentType={paymentType}
        setPaymentType={setPaymentType}
        paymentAmount={paymentAmount}
        setPaymentAmount={setPaymentAmount}
        paymentNote={paymentNote}
        setPaymentNote={setPaymentNote}
        onSubmit={handlePayment}
      />

      <EmployeeEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        form={editForm}
        setForm={setEditForm}
        onSubmit={handleEditSubmit}
      />
    </div>
  );
}
