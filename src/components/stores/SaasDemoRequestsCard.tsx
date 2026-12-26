import { AlertTriangle, Phone, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { formatDateTime, getSaasPlanLabel } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import { normalizeTelHref } from "@/lib/platform-contact";
import type { DemoRequest, DemoRequestStatus } from "@/lib/types";

interface SaasDemoRequestsCardProps {
  requests: DemoRequest[];
  tableMissing: boolean;
  onUpdateStatus: (req: DemoRequest, status: DemoRequestStatus) => void;
  onDelete: (req: DemoRequest) => void;
  canResetDemo?: boolean;
  resettingDemo?: boolean;
  onResetDemo?: () => void;
}

export function SaasDemoRequestsCard({
  requests,
  tableMissing,
  onUpdateStatus,
  onDelete,
  canResetDemo,
  resettingDemo,
  onResetDemo,
}: SaasDemoRequestsCardProps) {
  const { isRu, tr } = useLocale();
  return (
    <Card className="overflow-hidden">
      <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            {tr("Veb-saytdan kelgan demo arizalar", "Демо-заявки с сайта")} ({requests.length})
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {tr(
              "Asosiy saytdan ulanish yoki demo so'rab ariza qoldirgan mijozlar",
              "Клиенты, оставившие заявку на подключение или демо на основном сайте",
            )}
          </p>
        </div>
        {canResetDemo && onResetDemo && (
          <Button
            variant="outline"
            size="sm"
            onClick={onResetDemo}
            disabled={resettingDemo}
            className="gap-1.5"
            title={tr(
              "Demo do'kon ma'lumotlarini boshlang'ich holatga qaytarish",
              "Сбросить данные демо-магазина к начальному состоянию",
            )}
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resettingDemo ? "animate-spin" : ""}`} />
            {tr("Demo tiklash", "Сбросить демо")}
          </Button>
        )}
      </div>

      {tableMissing && (
        <div className="p-4 border-b border-amber-500/30 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            {tr("Supabase bazasida", "В базе Supabase таблица")}{" "}
            <code className="font-mono">saas_demo_requests</code>{" "}
            {tr("jadvali topilmadi. Saqlash uchun", "не найдена. Для сохранения выполните")}{" "}
            <code className="font-mono">backend/migrations/15_saas_demo_requests.sql</code>{" "}
            {tr("skriptini Supabase SQL Editor'da ishga tushiring.", "в Supabase SQL Editor.")}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Sana", "Дата")}</TableHead>
              <TableHead>{tr("Mijoz / Telefon", "Клиент / Телефон")}</TableHead>
              <TableHead>{tr("Do'kon / Filial", "Магазин / Филиал")}</TableHead>
              <TableHead>{tr("Tarif / Izoh", "Тариф / Примечание")}</TableHead>
              <TableHead>{tr("Holat", "Статус")}</TableHead>
              <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-6 text-muted-foreground text-xs">
                  {tr("Hozircha veb-saytdan demo arizalar yo'q", "Демо-заявок с сайта пока нет")}
                </TableCell>
              </TableRow>
            ) : (
              requests.map((r) => {
                const telHref = normalizeTelHref(r.phone);
                return (
                  <TableRow key={r.id} className="hover:bg-muted/30 align-top">
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDateTime(r.createdAt)}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-semibold text-foreground">{r.name}</div>
                      {telHref ? (
                        <a
                          href={telHref}
                          className="inline-flex items-center gap-1 text-primary hover:underline mt-0.5"
                        >
                          <Phone className="h-3 w-3" />
                          {r.phone}
                        </a>
                      ) : (
                        <div className="text-muted-foreground">{r.phone}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-medium text-foreground">
                        {r.storeName || tr("Kiritilmagan", "Не указано")}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {r.branchesCount} {tr("ta filial", "филиал(ов)")}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs max-w-xs">
                      <Badge variant="secondary" className="text-[10px]">
                        {getSaasPlanLabel(r.plan, r.plan, isRu)}
                      </Badge>
                      {r.note && (
                        <p className="text-muted-foreground mt-1 whitespace-pre-wrap">{r.note}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Select
                        value={r.status}
                        onValueChange={(v) => onUpdateStatus(r, v as DemoRequestStatus)}
                      >
                        <SelectTrigger className="h-8 w-32 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Yangi">{tr("Yangi", "Новая")}</SelectItem>
                          <SelectItem value="Bog'lanildi">
                            {tr("Bog'lanildi", "Связались")}
                          </SelectItem>
                          <SelectItem value="Ulandi">{tr("Ulandi", "Подключён")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        onClick={() => onDelete(r)}
                        title={tr("O'chirish", "Удалить")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
