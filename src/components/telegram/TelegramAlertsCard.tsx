import { BellRing, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TelegramConfig } from "@/lib/types";

interface TelegramAlertsCardProps {
  config: TelegramConfig;
  setConfig: (next: TelegramConfig) => void;
}

export function TelegramAlertsCard({ config, setConfig }: TelegramAlertsCardProps) {
  return (
    <Card className="p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <BellRing className="h-4 w-4 text-amber-500" />
          Hisobot va xavfsizlik bildirishnomalari
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Qaysi holatlarda Telegram&apos;ga darhol xabar kelishini tanlang
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Avtomatik kunlik hisobot</p>
            <p className="text-[11px] text-muted-foreground">
              Har kuni kechqurun savdo, kassa, foyda va ombor xulosasi
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={String(config.dailyReportHour)}
              onValueChange={(v) => setConfig({ ...config, dailyReportHour: Number(v) })}
            >
              <SelectTrigger className="w-24 h-8 text-xs">
                <Clock className="h-3.5 w-3.5 mr-1 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 24 }, (_, h) => (
                  <SelectItem key={h} value={String(h)}>
                    {String(h).padStart(2, "0")}:00
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Switch
              checked={config.dailyReportEnabled}
              onCheckedChange={(v) => setConfig({ ...config, dailyReportEnabled: v })}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Sotuv o&apos;chirilganda ogohlantirish</p>
            <p className="text-[11px] text-muted-foreground">
              Xodim sotuv chekini bekor qilsa darhol xabar boradi
            </p>
          </div>
          <Switch
            checked={config.alertOnSaleDelete}
            onCheckedChange={(v) => setConfig({ ...config, alertOnSaleDelete: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Vozvrat (qaytarish) qilinganda</p>
            <p className="text-[11px] text-muted-foreground">
              Mijoz tovar qaytarganda summa va sababi yuboriladi
            </p>
          </div>
          <Switch
            checked={config.alertOnReturn}
            onCheckedChange={(v) => setConfig({ ...config, alertOnReturn: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Katta chegirma berilganda</p>
            <p className="text-[11px] text-muted-foreground">
              Belgilangan foizdan katta skidka qilinsa xabar boradi
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <Input
                type="number"
                min={1}
                max={100}
                value={config.bigDiscountPercent}
                onChange={(e) =>
                  setConfig({ ...config, bigDiscountPercent: Number(e.target.value) || 15 })
                }
                className="w-16 h-8 text-xs text-right"
              />
              <span className="text-xs text-muted-foreground">%</span>
            </div>
            <Switch
              checked={config.alertOnBigDiscount}
              onCheckedChange={(v) => setConfig({ ...config, alertOnBigDiscount: v })}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Tovar bazadan o&apos;chirilganda</p>
            <p className="text-[11px] text-muted-foreground">
              Mahsulot o&apos;chirilsa izohi bilan xabar yuborish
            </p>
          </div>
          <Switch
            checked={config.alertOnProductDelete}
            onCheckedChange={(v) => setConfig({ ...config, alertOnProductDelete: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Barcha boshqa o&apos;chirishlar (Majburiy izoh)</p>
            <p className="text-[11px] text-muted-foreground">
              Kirim, xarajat, mijoz, ta&apos;minotchi, smena, vozvrat va transfer o&apos;chirilsa
            </p>
          </div>
          <Switch
            checked={config.alertOnAnyDelete !== false}
            onCheckedChange={(v) => setConfig({ ...config, alertOnAnyDelete: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">
              Filiallar (Shogirtlar) barcha amallari darhol kelsin
            </p>
            <p className="text-[11px] text-muted-foreground">
              Filial xodimi sotuv, kirim, xarajat, tahrir, smena yoki o&apos;chirish qilsa darhol
              Bosh do&apos;kon botiga boradi
            </p>
          </div>
          <Switch
            checked={config.alertOnBranchActions !== false}
            onCheckedChange={(v) => setConfig({ ...config, alertOnBranchActions: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Qo&apos;shish va operatsiyalar (Real-vaqt)</p>
            <p className="text-[11px] text-muted-foreground">
              Yangi tovar, kirim, xarajat, qarz to&apos;lovi, smena va ko&apos;chirishlar darhol
              keladi
            </p>
          </div>
          <Switch
            checked={Boolean(config.alertOnOperations)}
            onCheckedChange={(v) => setConfig({ ...config, alertOnOperations: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">Har bir sotuv (Kassa cheki) darhol kelsin</p>
            <p className="text-[11px] text-muted-foreground">
              Yoqilsa, kassadagi har bir yangi sotuv cheki ham real-vaqtda Telegram&apos;ga boradi
            </p>
          </div>
          <Switch
            checked={Boolean(config.alertOnEverySale)}
            onCheckedChange={(v) => setConfig({ ...config, alertOnEverySale: v })}
          />
        </div>
      </div>
    </Card>
  );
}
