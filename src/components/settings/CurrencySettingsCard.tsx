import { useEffect, useState } from "react";
import { Check, DollarSign, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/lib/i18n";

interface CurrencySettingsCardProps {
  isAdmin: boolean;
  usdRate: number;
  usdRateMode: "manual" | "cbu";
  cbuRate: number | null;
  setUsdRateMode: (mode: "manual" | "cbu") => void;
  setUsdRate: (rate: number) => void;
  fetchLiveUsdRate: () => Promise<number | null>;
}

export function CurrencySettingsCard({
  isAdmin,
  usdRate,
  usdRateMode,
  cbuRate,
  setUsdRateMode,
  setUsdRate,
  fetchLiveUsdRate,
}: CurrencySettingsCardProps) {
  const { tr } = useLocale();
  const [fetchingRate, setFetchingRate] = useState(false);
  const [manualInputRate, setManualInputRate] = useState(usdRate || 12835);

  useEffect(() => {
    setManualInputRate(usdRate || 12835);
  }, [usdRate]);

  const handleManualRateSave = () => {
    const val = Math.max(1, Number(manualInputRate));
    setUsdRate(val);
    toast.success(
      tr(
        `Dollar kursi saqlandi: 1 USD = ${val.toLocaleString("uz-UZ")} so'm (Qo'lda kiritilgan)`,
        `Курс доллара сохранён: 1 USD = ${val.toLocaleString("ru-RU")} сум (Вручную)`,
      ),
    );
  };

  return (
    <Card className="p-6 rounded-2xl space-y-5 max-w-2xl border-border/60 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-emerald-500" />
            {tr("Dollar Kursi (Valyuta sozlamalari)", "Курс доллара (Настройки валюты)")}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            {tr(
              "Tovarlarga narx kiritish va butun tizimda soʻm hamda dollar oʻrtasida hisob-kitob qilishda ishlatiladi.",
              "Используется при указании цен товаров и расчётах между сумом и долларом во всей системе.",
            )}
          </p>
        </div>
        <Badge
          variant="outline"
          className={`text-xs px-2.5 py-1 ${
            usdRateMode === "manual"
              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
              : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
          }`}
        >
          {usdRateMode === "manual"
            ? tr("Qo'lda kiritilgan kurs faol", "Активен ручной курс")
            : tr("Markaziy Bank kursi faol", "Активен курс ЦБ")}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={!isAdmin}
          onClick={() => setUsdRateMode("manual")}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            !isAdmin ? "opacity-70 cursor-not-allowed" : ""
          } ${
            usdRateMode === "manual"
              ? "border-amber-500 bg-amber-500/5 ring-1 ring-amber-500 shadow-sm"
              : "border-border hover:bg-muted/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-sm">
              {tr("Qo'lda kiritish (Rushnoy)", "Ручной ввод")}
            </span>
            {usdRateMode === "manual" && <Check className="h-4 w-4 text-amber-500" />}
          </div>
          <p className="text-xs text-muted-foreground">
            {tr(
              "Admin oʻzi xohlagan kursni kiritadi va barcha tovarlar shu kurs asosida hisoblanadi.",
              "Админ задаёт нужный курс, и все товары пересчитываются по нему.",
            )}
          </p>
        </button>

        <button
          type="button"
          disabled={!isAdmin}
          onClick={() => {
            setUsdRateMode("cbu");
            toast.success(tr("Markaziy Bank kursi faollashtirildi", "Активирован курс ЦБ"));
          }}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            !isAdmin ? "opacity-70 cursor-not-allowed" : ""
          } ${
            usdRateMode === "cbu"
              ? "border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500 shadow-sm"
              : "border-border hover:bg-muted/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-sm">
              {tr("Markaziy Bank (CBU)", "Центральный Банк (ЦБ)")}
            </span>
            {usdRateMode === "cbu" && <Check className="h-4 w-4 text-emerald-500" />}
          </div>
          <p className="text-xs text-muted-foreground">
            {tr(
              "Oʻzbekiston Markaziy Bankining rasmiy kursi boʻyicha avtomatik ishlaydi.",
              "Работает автоматически по официальному курсу Центрального Банка Узбекистана.",
            )}
          </p>
        </button>
      </div>

      <div className="p-4 rounded-xl bg-muted/30 border border-border/50 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {tr("Admin belgilagan kurs (Rushnoy):", "Курс, заданный админом:")}
          </Label>
          {usdRateMode === "manual" && (
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
              ●{" "}
              {tr(
                "Hozir butun tizimda shu kurs ishlayapti",
                "Сейчас этот курс действует по всей системе",
              )}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 max-w-md">
          <span className="text-sm font-semibold text-muted-foreground whitespace-nowrap">
            1 USD ($) =
          </span>
          <Input
            type="number"
            disabled={!isAdmin}
            value={manualInputRate}
            onChange={(e) => {
              const val = Math.max(0, Number(e.target.value));
              setManualInputRate(val);
            }}
            className="font-mono text-base font-bold text-foreground h-10"
          />
          <span className="text-sm font-semibold text-muted-foreground">{tr("so'm", "сум")}</span>
          {isAdmin && (
            <Button size="sm" onClick={handleManualRateSave} className="shrink-0 h-10">
              {tr("Saqlash", "Сохранить")}
            </Button>
          )}
        </div>
      </div>

      <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground uppercase font-semibold">
            {tr("Markaziy Bank rasmiy kursi:", "Официальный курс ЦБ:")}
          </div>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
            1 USD = {(cbuRate || 12835).toLocaleString("uz-UZ")} {tr("so'm", "сум")}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={fetchingRate}
            onClick={async () => {
              setFetchingRate(true);
              const rate = await fetchLiveUsdRate();
              setFetchingRate(false);
              if (rate) {
                toast.success(
                  tr(
                    `Markaziy Bank kursi yangilandi: 1 USD = ${rate.toLocaleString()} so'm`,
                    `Курс ЦБ обновлён: 1 USD = ${rate.toLocaleString()} сум`,
                  ),
                );
              } else {
                toast.error(
                  tr(
                    "Markaziy Bank kursini olib bo'lmadi",
                    "Не удалось получить курс Центрального Банка",
                  ),
                );
              }
            }}
            className="gap-1.5 text-xs h-8"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${fetchingRate ? "animate-spin" : ""}`} />
            {tr("MB kursini yangilash", "Обновить курс ЦБ")}
          </Button>
          {isAdmin && usdRateMode !== "cbu" && cbuRate && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setManualInputRate(cbuRate);
                setUsdRate(cbuRate);
                toast.success(
                  tr(
                    `MB kursi (${cbuRate.toLocaleString()} so'm) qo'lda kiritilgan kursga olindi`,
                    `Курс ЦБ (${cbuRate.toLocaleString()} сум) применён к ручному курсу`,
                  ),
                );
              }}
              className="text-xs h-8"
            >
              {tr("Ushbu kursni qo'llash", "Применить этот курс")}
            </Button>
          )}
        </div>
      </div>

      <div className="text-xs text-muted-foreground pt-1 flex items-center justify-between border-t border-border/40">
        <span>Hozirgi tovarlar hisob-kitobi uchun faol kurs:</span>
        <span className="font-bold font-mono text-foreground text-sm">
          1 USD = {usdRate.toLocaleString("uz-UZ")} so&apos;m
        </span>
      </div>
    </Card>
  );
}
