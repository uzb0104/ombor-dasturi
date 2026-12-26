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
import { useLocale } from "@/lib/i18n";
import type { TelegramConfig } from "@/lib/types";

interface TelegramAlertsCardProps {
  config: TelegramConfig;
  setConfig: (next: TelegramConfig) => void;
}

export function TelegramAlertsCard({ config, setConfig }: TelegramAlertsCardProps) {
  const { tr } = useLocale();
  return (
    <Card className="p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <BellRing className="h-4 w-4 text-amber-500" />
          {tr("Hisobot va xavfsizlik bildirishnomalari", "Уведомления об отчётах и безопасности")}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {tr(
            "Qaysi holatlarda Telegram'ga darhol xabar kelishini tanlang",
            "Выберите, при каких событиях отправлять мгновенные уведомления в Telegram",
          )}
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">
              {tr("Avtomatik kunlik hisobot", "Автоматический ежедневный отчёт")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Har kuni kechqurun savdo, kassa, foyda va ombor xulosasi",
                "Ежедневная вечерняя сводка по продажам, кассе, прибыли и складу",
              )}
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
            <p className="text-xs font-semibold">
              {tr("Sotuv o'chirilganda ogohlantirish", "Уведомлять об удалении продажи")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Xodim sotuv chekini bekor qilsa darhol xabar boradi",
                "Мгновенное сообщение при отмене чека сотрудником",
              )}
            </p>
          </div>
          <Switch
            checked={config.alertOnSaleDelete}
            onCheckedChange={(v) => setConfig({ ...config, alertOnSaleDelete: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">
              {tr("Vozvrat (qaytarish) qilinganda", "При оформлении возврата")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Mijoz tovar qaytarganda summa va sababi yuboriladi",
                "Отправляет сумму и причину при возврате товара клиентом",
              )}
            </p>
          </div>
          <Switch
            checked={config.alertOnReturn}
            onCheckedChange={(v) => setConfig({ ...config, alertOnReturn: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">
              {tr("Katta chegirma berilganda", "При большой скидке")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Belgilangan foizdan katta skidka qilinsa xabar boradi",
                "Уведомление, если скидка превышает указанный процент",
              )}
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
            <p className="text-xs font-semibold">
              {tr("Tovar bazadan o'chirilganda", "При удалении товара из базы")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Mahsulot o'chirilsa izohi bilan xabar yuborish",
                "Отправляет уведомление с причиной при удалении товара",
              )}
            </p>
          </div>
          <Switch
            checked={config.alertOnProductDelete}
            onCheckedChange={(v) => setConfig({ ...config, alertOnProductDelete: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">
              {tr("Barcha boshqa o'chirishlar (Majburiy izoh)", "Все прочие удаления (с причиной)")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Kirim, xarajat, mijoz, ta'minotchi, smena, vozvrat va transfer o'chirilsa",
                "Удаление прихода, расхода, клиента, поставщика, смены, возврата и перемещения",
              )}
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
              {tr(
                "Filiallar (Shogirtlar) barcha amallari darhol kelsin",
                "Все действия филиалов (сотрудников) в реальном времени",
              )}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Filial xodimi sotuv, kirim, xarajat, tahrir, smena yoki o'chirish qilsa darhol Bosh do'kon botiga boradi",
                "Любые продажи, приходы, расходы, смены и удаления по филиалам сразу приходят в бот",
              )}
            </p>
          </div>
          <Switch
            checked={config.alertOnBranchActions !== false}
            onCheckedChange={(v) => setConfig({ ...config, alertOnBranchActions: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">
              {tr("Qo'shish va operatsiyalar (Real-vaqt)", "Добавления и операции (Real-time)")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Yangi tovar, kirim, xarajat, qarz to'lovi, smena va ko'chirishlar darhol keladi",
                "Мгновенные сообщения о новых товарах, приходах, расходах, оплатах долгов и сменах",
              )}
            </p>
          </div>
          <Switch
            checked={Boolean(config.alertOnOperations)}
            onCheckedChange={(v) => setConfig({ ...config, alertOnOperations: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-semibold">
              {tr("Har bir sotuv (Kassa cheki) darhol kelsin", "Каждый кассовый чек мгновенно")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                "Yoqilsa, kassadagi har bir yangi sotuv cheki ham real-vaqtda Telegram'ga boradi",
                "При включении каждый новый кассовый чек сразу отправляется в Telegram",
              )}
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
