import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Circle } from "lucide-react";
import { useLocale } from "@/lib/i18n";

interface ProductVehiclesPickerProps {
  vehicleBrands: readonly string[];
  selectedVehicles: string[];
  onChange: (vehicles: string[]) => void;
}

export function ProductVehiclesPicker({
  vehicleBrands,
  selectedVehicles,
  onChange,
}: ProductVehiclesPickerProps) {
  const { isRu, tr } = useLocale();
  const isAllSelected =
    vehicleBrands.length > 0 && selectedVehicles.length === vehicleBrands.length;

  const handleToggleAll = () => {
    if (isAllSelected) {
      onChange([]);
    } else {
      onChange([...vehicleBrands]);
    }
  };

  const handleToggleOne = (b: string) => {
    if (selectedVehicles.includes(b)) {
      onChange(selectedVehicles.filter((v) => v !== b));
    } else {
      onChange([...selectedVehicles, b]);
    }
  };

  const handleToggleUniversal = () => {
    onChange(["Universal"]);
  };

  return (
    <div className="space-y-2 border rounded-2xl p-4 bg-muted/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="font-bold text-foreground text-xs uppercase tracking-wider">
          {tr(
            "MOS KELADIGAN AVTOMOBILLAR (IXTIYORIY · AKSESUAR BO'LSA UNIVERSAL)",
            "ПОДХОДЯЩИЕ АВТО (НЕОБЯЗ. · ДЛЯ АКСЕССУАРОВ — UNIVERSAL)",
          )}
        </Label>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant={selectedVehicles.includes("Universal") ? "secondary" : "ghost"}
            size="sm"
            className="h-6 text-xs font-semibold px-2"
            onClick={handleToggleUniversal}
          >
            Universal
          </Button>
          {vehicleBrands.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 text-xs font-semibold text-foreground hover:text-primary px-2"
              onClick={handleToggleAll}
            >
              {isAllSelected
                ? tr("Bekor qilish", "Снять все")
                : tr("Barchasini tanlash", "Выбрать все")}
            </Button>
          )}
        </div>
      </div>

      {vehicleBrands.length === 0 ? (
        <p className="text-xs text-muted-foreground pt-1">
          {isRu ? (
            <>
              Марки авто не добавлены — товар автоматически сохранится как{" "}
              <strong>Universal</strong>.
            </>
          ) : (
            <>
              Mashina brendlari qo&apos;shilmagan — tovar avtomatik <strong>Universal</strong> deb
              saqlanadi.
            </>
          )}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2 pt-2">
          {vehicleBrands.map((b) => {
            const isSelected = selectedVehicles.includes(b);
            return (
              <button
                key={b}
                type="button"
                onClick={() => handleToggleOne(b)}
                className={`px-3 py-1.5 text-xs rounded-full border transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-600 font-semibold shadow-sm"
                    : "bg-background hover:bg-muted text-foreground border-border/80"
                }`}
              >
                {isSelected ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-white fill-white/20" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-muted-foreground" />
                )}
                <span>{b}</span>
              </button>
            );
          })}
        </div>
      )}

      {selectedVehicles.length > 0 && (
        <div className="text-xs text-muted-foreground pt-2 flex flex-wrap gap-1 items-center">
          <span>
            {tr("Tanlangan mashinalar", "Выбрано моделей")} ({selectedVehicles.length}):
          </span>
          <span className="font-semibold text-foreground">{selectedVehicles.join(", ")}</span>
        </div>
      )}
    </div>
  );
}
