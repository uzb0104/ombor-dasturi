import React, { useCallback, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { formatSom, formatNumber, formatDate } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { usePagination, useConfirm } from "@/lib/ui-hooks";
import { exportToExcel } from "@/lib/export";
import { useLocale } from "@/lib/i18n";
import { BatteryCharging, ArrowDownLeft, ArrowUpRight, Download, Truck, Scale } from "lucide-react";
import { toast } from "sonner";
import type { UsedBatteryEntry } from "@/lib/types";
import { UsedBatteryDialogs, KirimFormState, ChiqimFormState } from "./UsedBatteryDialogs";
import { UsedBatteriesTable } from "./UsedBatteriesTable";

export function UsedBatteriesPage() {
  const { tr } = useLocale();
  const { usedBatteries, addUsedBattery, updateUsedBattery, deleteUsedBattery, customers } =
    useStore();
  const { confirmWithReason, confirmNode } = useConfirm();

  const [activeTab, setActiveTab] = useState<"ALL" | "kirim" | "chiqim">("ALL");
  const [search, setSearch] = useState("");

  const [dateMode, setDateMode] = useState<"ALL" | "DAY" | "MONTH" | "YEAR">("ALL");
  const [selectedDay, setSelectedDay] = useState(new Date().toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);

  const [kirimOpen, setKirimOpen] = useState(false);
  const [chiqimOpen, setChiqimOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [kirimForm, setKirimForm] = useState<KirimFormState>({
    customerName: "",
    batteryType: "60 Ah",
    weightKg: 15,
    totalAmount: 180000,
    note: "",
  });

  const [chiqimForm, setChiqimForm] = useState<ChiqimFormState>({
    factoryName: "Jizzax Akkumulyator Zavodi",
    weightKg: 100,
    pricePerKg: 12500,
    paymentMethod: "O'tkazma",
    status: "To'langan",
    note: "",
  });

  const list = useMemo(() => usedBatteries || [], [usedBatteries]);

  const totalKirimKg = list
    .filter((x) => x.type === "kirim")
    .reduce((sum, x) => sum + x.weightKg, 0);

  const totalChiqimKg = list
    .filter((x) => x.type === "chiqim")
    .reduce((sum, x) => sum + x.weightKg, 0);

  const stockKg = Math.max(0, totalKirimKg - totalChiqimKg);

  const totalChiqimSumma = list
    .filter((x) => x.type === "chiqim")
    .reduce((sum, x) => sum + x.totalAmount, 0);

  const matchesDate = useCallback(
    (isoDate: string) => {
      if (dateMode === "ALL") return true;
      const dateObj = new Date(isoDate);
      const pDateStr = dateObj.toISOString().slice(0, 10);
      const pMonthStr = dateObj.toISOString().slice(0, 7);
      const pYearStr = dateObj.getFullYear().toString();

      if (dateMode === "DAY") return pDateStr === selectedDay;
      if (dateMode === "MONTH") return pMonthStr === selectedMonth;
      if (dateMode === "YEAR") return pYearStr === selectedYear;
      return true;
    },
    [dateMode, selectedDay, selectedMonth, selectedYear],
  );

  const getDateFilterLabel = () => {
    if (dateMode === "ALL") return tr("Sana bo'yicha", "По дате");
    if (dateMode === "DAY") return `${tr("Kun:", "День:")} ${selectedDay}`;
    if (dateMode === "MONTH") return `${tr("Oy:", "Месяц:")} ${selectedMonth}`;
    if (dateMode === "YEAR") return `${tr("Yil:", "Год:")} ${selectedYear}`;
    return tr("Sana", "Дата");
  };

  const filteredList = useMemo(() => {
    return list
      .filter((item) => {
        const matchesTab = activeTab === "ALL" || item.type === activeTab;
        const name = (item.customerName || item.factoryName || "").toLowerCase();
        const note = (item.note || "").toLowerCase();
        const bType = (item.batteryType || "").toLowerCase();
        const matchesSearch =
          name.includes(search.toLowerCase()) ||
          note.includes(search.toLowerCase()) ||
          bType.includes(search.toLowerCase()) ||
          item.weightKg.toString().includes(search);
        const matchesD = matchesDate(item.date);
        return matchesTab && matchesSearch && matchesD;
      })
      .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  }, [list, activeTab, search, matchesDate]);

  const pg = usePagination(filteredList, 50);

  const handleKirimSubmit = () => {
    if (kirimForm.weightKg <= 0) {
      toast.error(tr("Og'irlik (kg) 0 dan katta bo'lishi kerak", "Вес (кг) должен быть больше 0"));
      return;
    }

    if (editingId) {
      updateUsedBattery(editingId, {
        customerName: kirimForm.customerName.trim() || tr("Noma'lum mijoz", "Неизвестный клиент"),
        batteryType: kirimForm.batteryType,
        weightKg: kirimForm.weightKg,
        totalAmount: kirimForm.totalAmount,
        note: kirimForm.note.trim() || undefined,
      });
      toast.success(tr("Kirim yangilandi", "Приход обновлён"));
    } else {
      const entry: UsedBatteryEntry = {
        id: `ub_${Math.random().toString(36).slice(2, 9)}`,
        date: new Date().toISOString(),
        type: "kirim",
        customerName: kirimForm.customerName.trim() || tr("Mijoz", "Клиент"),
        batteryType: kirimForm.batteryType,
        weightKg: kirimForm.weightKg,
        totalAmount: kirimForm.totalAmount,
        note: kirimForm.note.trim() || undefined,
      };
      addUsedBattery(entry);
      toast.success(
        tr(
          `Eski akkumulyator qabul qilindi: ${kirimForm.weightKg} kg`,
          `Старый аккумулятор принят: ${kirimForm.weightKg} кг`,
        ),
      );
    }

    setKirimOpen(false);
    setEditingId(null);
    setKirimForm({
      customerName: "",
      batteryType: "60 Ah",
      weightKg: 15,
      totalAmount: 180000,
      note: "",
    });
  };

  const handleChiqimSubmit = () => {
    if (chiqimForm.weightKg <= 0) {
      toast.error(tr("Og'irlik (kg) 0 dan katta bo'lishi kerak", "Вес (кг) должен быть больше 0"));
      return;
    }

    const calculatedTotal = chiqimForm.weightKg * chiqimForm.pricePerKg;

    if (editingId) {
      updateUsedBattery(editingId, {
        factoryName:
          chiqimForm.factoryName.trim() || tr("Akkumulyator Zavodi", "Аккумуляторный завод"),
        weightKg: chiqimForm.weightKg,
        pricePerKg: chiqimForm.pricePerKg,
        totalAmount: calculatedTotal,
        paymentMethod: chiqimForm.paymentMethod,
        status: chiqimForm.status,
        note: chiqimForm.note.trim() || undefined,
      });
      toast.success(tr("Chiqim yangilandi", "Расход обновлён"));
    } else {
      const entry: UsedBatteryEntry = {
        id: `ub_${Math.random().toString(36).slice(2, 9)}`,
        date: new Date().toISOString(),
        type: "chiqim",
        factoryName:
          chiqimForm.factoryName.trim() || tr("Akkumulyator Zavodi", "Аккумуляторный завод"),
        weightKg: chiqimForm.weightKg,
        pricePerKg: chiqimForm.pricePerKg,
        totalAmount: calculatedTotal,
        paymentMethod: chiqimForm.paymentMethod,
        status: chiqimForm.status,
        note: chiqimForm.note.trim() || undefined,
      };
      addUsedBattery(entry);
      toast.success(
        tr(
          `Zavodga topshirildi: ${chiqimForm.weightKg} kg (${formatSom(calculatedTotal)})`,
          `Сдано на завод: ${chiqimForm.weightKg} кг (${formatSom(calculatedTotal)})`,
        ),
      );
    }

    setChiqimOpen(false);
    setEditingId(null);
    setChiqimForm({
      factoryName: "Jizzax Akkumulyator Zavodi",
      weightKg: 100,
      pricePerKg: 12500,
      paymentMethod: "O'tkazma",
      status: "To'langan",
      note: "",
    });
  };

  const handleRemove = async (id: string) => {
    const reason = await confirmWithReason({
      title: tr("Yozuvni o'chirish", "Удалить запись"),
      description: tr(
        "Ushbu yozuvni o'chirish sababini kiriting. Qoldiqlar qayta hisoblanadi.",
        "Укажите причину удаления записи. Остатки будут пересчитаны.",
      ),
      confirmText: tr("O'chirish", "Удалить"),
    });
    if (reason) {
      deleteUsedBattery(id, reason);
      toast.success(tr("Muvaffaqiyatli o'chirildi", "Успешно удалено"));
    }
  };

  const handleExport = () => {
    const headers = [
      { label: tr("Sana", "Дата"), key: "date" },
      { label: tr("Turi", "Тип"), key: "type" },
      { label: tr("Mijoz / Zavod", "Клиент / Завод"), key: "party" },
      { label: tr("Akkumulyator turi", "Тип аккумулятора"), key: "batteryType" },
      { label: tr("Og'irlik (kg)", "Вес (кг)"), key: "weightKg" },
      { label: tr("1 kg narxi", "Цена за 1 кг"), key: "pricePerKg" },
      { label: tr("Jami summa", "Итого сумма"), key: "totalAmount" },
      { label: tr("Izoh", "Примечание"), key: "note" },
    ];
    const data = filteredList.map((x) => ({
      ...x,
      date: formatDate(x.date),
      type:
        x.type === "kirim"
          ? tr("Mijozdan qabul", "Приём от клиента")
          : tr("Zavodga topshirish", "Сдача на завод"),
      party: x.customerName || x.factoryName || "—",
      pricePerKg: x.pricePerKg ? x.pricePerKg : "—",
    }));
    exportToExcel(
      data,
      headers,
      tr("Eski Akkumulyatorlar Ro'yxati", "Список старых аккумуляторов"),
      `${tr("eski_akkumulyatorlar", "starye_akb")}_${new Date().toISOString().slice(0, 10)}.xls`,
    );
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {confirmNode}

      <PageHeader
        title={tr("Eski akkumulyatorlar (Lom)", "Старые аккумуляторы (Лом)")}
        subtitle={tr(
          "Mijozlardan qabul qilingan eski batareyalar va zavodga topshirish hisobi",
          "Учёт старых АКБ от клиентов и сдачи лома на завод",
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4 mr-1" />
              Excel
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => {
                setEditingId(null);
                setKirimOpen(true);
              }}
            >
              <ArrowDownLeft className="h-4 w-4 mr-1" />
              {tr("Qabul qilish (Kirim)", "Принять (Приход)")}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingId(null);
                setChiqimOpen(true);
              }}
            >
              <Truck className="h-4 w-4 mr-1" />
              {tr("Zavodga topshirish (Chiqim)", "Сдать на завод (Расход)")}
            </Button>
          </div>
        }
      />

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={tr("Ombordagi lom qoldig'i", "Остаток лома на складе")}
          value={`${formatNumber(stockKg)} ${tr("kg", "кг")}`}
          hint={tr("Topshirishga tayyor zaxira", "Готовый к сдаче запас")}
          icon={BatteryCharging}
          accent="primary"
        />
        <StatCard
          label={tr("Jami qabul qilingan", "Всего принято")}
          value={`${formatNumber(totalKirimKg)} ${tr("kg", "кг")}`}
          hint={tr("Mijozlardan olingan eski batareyalar", "Принято АКБ от клиентов")}
          icon={Scale}
          accent="success"
        />
        <StatCard
          label={tr("Zavodga topshirilgan", "Сдано на завод")}
          value={`${formatNumber(totalChiqimKg)} ${tr("kg", "кг")}`}
          hint={tr("Lom sifatida yuborilgan", "Отправлено как лом")}
          icon={Truck}
          accent="info"
        />
        <StatCard
          label={tr("Lomdan tushgan mablag'", "Доход от сдачи лома")}
          value={formatSom(totalChiqimSumma)}
          hint={tr("Zavoddan olingan daromad", "Поступления от завода")}
          icon={ArrowUpRight}
          accent="warning"
        />
      </div>

      {/* Main Table */}
      <UsedBatteriesTable
        pg={pg}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        search={search}
        setSearch={setSearch}
        dateMode={dateMode}
        setDateMode={setDateMode}
        selectedDay={selectedDay}
        setSelectedDay={setSelectedDay}
        selectedMonth={selectedMonth}
        setSelectedMonth={setSelectedMonth}
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        datePopoverOpen={datePopoverOpen}
        setDatePopoverOpen={setDatePopoverOpen}
        totalItemsCount={list.length}
        getDateFilterLabel={getDateFilterLabel}
        onRemove={handleRemove}
      />

      {/* Dialogs */}
      <UsedBatteryDialogs
        kirimOpen={kirimOpen}
        setKirimOpen={setKirimOpen}
        kirimForm={kirimForm}
        setKirimForm={setKirimForm}
        handleKirimSubmit={handleKirimSubmit}
        customers={customers}
        chiqimOpen={chiqimOpen}
        setChiqimOpen={setChiqimOpen}
        chiqimForm={chiqimForm}
        setChiqimForm={setChiqimForm}
        handleChiqimSubmit={handleChiqimSubmit}
      />
    </div>
  );
}
