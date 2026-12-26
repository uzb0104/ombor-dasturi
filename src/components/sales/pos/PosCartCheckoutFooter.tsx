import { useMemo, useState } from "react";
import { Banknote, Tag, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatSom } from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import type { Customer } from "@/lib/types";

interface PosCartCheckoutFooterProps {
  hasItems: boolean;
  subtotal: number;
  discountAmount: number;
  discountMode: "som" | "pct";
  setDiscountMode: (m: "som" | "pct") => void;
  discountInput: number;
  setDiscountInput: (v: number) => void;
  finalTotal: number;
  priceTier: "retail" | "wholesale";
  onPriceTierChange: (tier: "retail" | "wholesale") => void;
  paymentType: "Naqd" | "Karta" | "O'tkazma" | "Aralash";
  setPaymentType: (t: "Naqd" | "Karta" | "O'tkazma" | "Aralash") => void;
  mixedCash: number;
  setMixedCash: (v: number) => void;
  receivedCash: number;
  setReceivedCash: (v: number) => void;
  customers: Customer[];
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
  onCheckout: () => void;
}

export function PosCartCheckoutFooter({
  hasItems,
  subtotal,
  discountAmount,
  discountMode,
  setDiscountMode,
  discountInput,
  setDiscountInput,
  finalTotal,
  priceTier,
  onPriceTierChange,
  paymentType,
  setPaymentType,
  mixedCash,
  setMixedCash,
  receivedCash,
  setReceivedCash,
  customers,
  selectedCustomerId,
  setSelectedCustomerId,
  onCheckout,
}: PosCartCheckoutFooterProps) {
  const { lang } = useLang();
  const [showDiscountBox, setShowDiscountBox] = useState(false);

  const quickCashOptions = useMemo(() => {
    if (finalTotal <= 0) return [];
    const rounded50k = Math.ceil(finalTotal / 50000) * 50000;
    const rounded100k = Math.ceil(finalTotal / 100000) * 100000;
    return Array.from(new Set([finalTotal, rounded50k, rounded100k, rounded100k + 100000])).slice(
      0,
      4,
    );
  }, [finalTotal]);

  const changeAmount = receivedCash > 0 ? receivedCash - finalTotal : 0;
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId],
  );

  return (
    <div className="p-3 border-t border-border/70 bg-muted/15 space-y-2 shrink-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="inline-flex rounded-xl bg-background p-0.5 border border-border/70 shrink-0 h-8 items-center">
          <button
            type="button"
            onClick={() => onPriceTierChange("retail")}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              priceTier === "retail"
                ? "bg-muted text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {lang === "ru" ? "Розница" : "Chakana"}
          </button>
          <button
            type="button"
            onClick={() => onPriceTierChange("wholesale")}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              priceTier === "wholesale"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {lang === "ru" ? "Оптом" : "Optom"}
          </button>
        </div>

        <div className="flex-1 min-w-[125px] flex items-center gap-1.5 bg-background px-2 h-8 rounded-xl border border-border/70">
          <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
            <SelectTrigger className="h-7 border-0 bg-transparent shadow-none p-0 focus:ring-0 text-xs">
              <SelectValue placeholder={lang === "ru" ? "Общий клиент" : "Umumiy mijoz"} />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              <SelectItem value="none">
                {lang === "ru" ? "Общий клиент (касса)" : "Umumiy mijoz"}
              </SelectItem>
              {customers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name} {c.phone ? `(${c.phone})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          type="button"
          variant={showDiscountBox || discountAmount > 0 ? "default" : "outline"}
          size="sm"
          onClick={() => setShowDiscountBox((v) => !v)}
          disabled={!hasItems}
          className="h-8 px-2.5 rounded-xl text-[11px] font-semibold gap-1 shrink-0"
        >
          <Tag className="h-3 w-3" />
          <span>
            {discountAmount > 0
              ? `-${formatSom(discountAmount)}`
              : lang === "ru"
                ? "Скидка"
                : "Chegirma"}
          </span>
        </Button>
      </div>

      {selectedCustomer && selectedCustomer.debt > 0 && (
        <div className="flex items-center justify-between text-[11px] px-1">
          <span className="text-muted-foreground">
            {lang === "ru" ? "Текущий долг клиента:" : "Mijozning joriy qarzi:"}
          </span>
          <Badge
            variant="outline"
            className="text-[10px] border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          >
            {formatSom(selectedCustomer.debt)}
          </Badge>
        </div>
      )}

      {(showDiscountBox || discountAmount > 0) && hasItems && (
        <div className="p-2.5 rounded-xl border border-border/70 bg-background/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-muted/50 p-0.5 rounded-lg border border-border/60">
              {(["pct", "som"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setDiscountMode(m);
                    setDiscountInput(0);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                    discountMode === m
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  {m === "pct" ? "%" : lang === "ru" ? "сум" : "so'm"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {[0, 5, 10].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setDiscountMode("pct");
                    setDiscountInput(pct);
                  }}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-muted/60 hover:bg-primary/15 hover:text-primary transition"
                >
                  {pct === 0 ? "0" : `${pct}%`}
                </button>
              ))}
            </div>
          </div>
          <Input
            type="number"
            min={0}
            max={discountMode === "pct" ? 100 : subtotal}
            value={discountInput || ""}
            onChange={(e) => setDiscountInput(Math.max(0, Number(e.target.value) || 0))}
            placeholder={
              discountMode === "pct"
                ? lang === "ru"
                  ? "Процент скидки (напр.: 5)"
                  : "Chegirma foizi (masalan: 5)"
                : lang === "ru"
                  ? "Сумма скидки (сум)"
                  : "Chegirma summasi (so'm)"
            }
            className="h-8 text-xs tabular-nums"
          />
        </div>
      )}

      <div className="grid grid-cols-4 gap-1.5">
        {(["Naqd", "Karta", "O'tkazma", "Aralash"] as const).map((type) => {
          const isActive = paymentType === type;
          const label =
            lang === "ru"
              ? type === "Naqd"
                ? "Наличные"
                : type === "Karta"
                  ? "Карта"
                  : type === "Aralash"
                    ? "Смешанная"
                    : "Перевод"
              : type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => setPaymentType(type)}
              className={`h-8 rounded-xl text-[11px] font-semibold transition-all flex items-center justify-center border px-1 cursor-pointer ${
                isActive
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-background border-border/70 text-foreground hover:bg-muted/50"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {paymentType === "Aralash" && hasItems && (
        <div className="p-2.5 rounded-xl border border-primary/30 bg-primary/5 space-y-2">
          <div className="text-[11px] font-semibold text-primary flex items-center justify-between">
            <span>{lang === "ru" ? "Наличные + Карта" : "Aralash to'lov (Naqd + Karta)"}</span>
            <span className="tabular-nums text-muted-foreground font-normal">
              {lang === "ru" ? "Итого:" : "Jami:"} {formatSom(finalTotal)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[10px] text-muted-foreground">
                {lang === "ru" ? "Наличные (сум)" : "Naqd (so'm)"}
              </Label>
              <Input
                type="number"
                min={0}
                max={finalTotal}
                value={mixedCash || ""}
                onChange={(e) =>
                  setMixedCash(
                    Math.min(finalTotal, Math.max(0, Math.round(Number(e.target.value) || 0))),
                  )
                }
                placeholder="0"
                className="mt-0.5 h-8 text-xs tabular-nums bg-background"
              />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">
                {lang === "ru" ? "Карта (сум)" : "Karta (so'm)"}
              </Label>
              <Input
                type="number"
                min={0}
                max={finalTotal}
                value={Math.max(0, finalTotal - Math.min(finalTotal, mixedCash)) || ""}
                onChange={(e) => {
                  const cardVal = Math.min(
                    finalTotal,
                    Math.max(0, Math.round(Number(e.target.value) || 0)),
                  );
                  setMixedCash(Math.max(0, finalTotal - cardVal));
                }}
                placeholder="0"
                className="mt-0.5 h-8 text-xs tabular-nums bg-background"
              />
            </div>
          </div>
        </div>
      )}

      {paymentType === "Naqd" && hasItems && (
        <div className="p-2 rounded-xl border border-border/70 bg-background/80 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              min={0}
              value={receivedCash || ""}
              onChange={(e) => setReceivedCash(Math.max(0, Number(e.target.value) || 0))}
              placeholder={`${lang === "ru" ? "Наличные" : "Bergan naqd"}: ${formatSom(finalTotal)}`}
              className="h-7 text-xs tabular-nums flex-1"
            />
            {receivedCash > 0 ? (
              <span
                className={`text-[11px] font-bold tabular-nums shrink-0 ${
                  changeAmount >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"
                }`}
              >
                {changeAmount >= 0
                  ? `${lang === "ru" ? "Сдача" : "Qaytim"}: ${formatSom(changeAmount)}`
                  : `-${formatSom(Math.abs(changeAmount))}`}
              </span>
            ) : (
              quickCashOptions.slice(0, 2).map((amt, i) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setReceivedCash(amt)}
                  className="px-2 py-1 rounded-md text-[10px] font-semibold border bg-muted/50 border-border/60 hover:bg-muted text-foreground tabular-nums shrink-0"
                >
                  {i === 0 ? (lang === "ru" ? "Точно" : "Aniq") : formatSom(amt)}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <div className="space-y-0.5 pt-1.5 border-t border-border/60">
        {discountAmount > 0 && (
          <div className="flex justify-between text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            <span>
              {lang === "ru" ? "Сумма:" : "Summa:"} {formatSom(subtotal)} ·{" "}
              {lang === "ru" ? "Скидка:" : "Chegirma:"}
            </span>
            <span className="tabular-nums">-{formatSom(discountAmount)}</span>
          </div>
        )}
        <div className="flex justify-between items-baseline">
          <span className="text-xs sm:text-sm font-bold text-foreground">
            {lang === "ru" ? "ИТОГО К ОПЛАТЕ:" : "JAMI TO'LOV:"}
          </span>
          <span className="text-lg sm:text-xl font-black text-primary tabular-nums tracking-tight">
            {formatSom(finalTotal)}
          </span>
        </div>
      </div>

      <Button
        size="lg"
        onClick={onCheckout}
        disabled={!hasItems}
        className="w-full h-10 rounded-xl text-sm font-bold shadow-md bg-emerald-600 hover:bg-emerald-700 text-white transition-all duration-200"
      >
        <Banknote className="h-4 w-4 mr-2" />
        {lang === "ru" ? "Завершить продажу (F9)" : "Savdoni yakunlash (F9)"}
      </Button>
    </div>
  );
}
