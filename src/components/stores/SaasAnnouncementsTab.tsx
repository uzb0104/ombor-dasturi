import { AlertTriangle, Edit, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { SaasAnnouncement } from "@/lib/types";

interface SaasAnnouncementsTabProps {
  announcements: SaasAnnouncement[];
  announcementsTableMissing: boolean;
  onOpenCreate: () => void;
  onOpenEdit: (a: SaasAnnouncement) => void;
  onToggle: (a: SaasAnnouncement) => void;
  onDelete: (a: SaasAnnouncement) => void;
}

export function SaasAnnouncementsTab({
  announcements,
  announcementsTableMissing,
  onOpenCreate,
  onOpenEdit,
  onToggle,
  onDelete,
}: SaasAnnouncementsTabProps) {
  const { tr } = useLocale();
  return (
    <Card className="rounded-2xl border-border/60">
      {announcementsTableMissing && (
        <div className="m-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
          <span>
            {tr("Supabase bazasida", "В базе Supabase таблица")} <code>saas_announcements</code>{" "}
            {tr("jadvali topilmadi.", "не найдена.")}{" "}
            <code>backend/migrations/06_saas_announcements.sql</code>{" "}
            {tr(
              "faylini Supabase SQL Editor da ishga tushiring.",
              "выполните в Supabase SQL Editor.",
            )}
          </span>
        </div>
      )}

      <div className="p-4 border-b flex items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          {tr(
            "Barcha do'konlarga yoki tanlangan do'konga tizim ichida bildirishnoma chiqarish",
            "Отправка системных уведомлений всем или выбранному магазину",
          )}
        </div>
        <Button size="sm" onClick={onOpenCreate} className="gap-1.5 shrink-0">
          <Plus className="h-4 w-4" />
          {tr("Yangi e'lon yuborish", "Отправить объявление")}
        </Button>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Sarlavha & Xabar", "Заголовок и сообщение")}</TableHead>
              <TableHead>{tr("Manzil", "Получатель")}</TableHead>
              <TableHead>{tr("Muhimlik", "Важность")}</TableHead>
              <TableHead>{tr("Muddat", "Срок")}</TableHead>
              <TableHead>{tr("Holat", "Статус")}</TableHead>
              <TableHead className="text-right">{tr("Amallar", "Действия")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {announcements.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                  {tr("Hozircha e'lonlar yuborilmagan", "Объявлений пока нет")}
                </TableCell>
              </TableRow>
            ) : (
              announcements.map((a) => (
                <TableRow key={a.id} className="hover:bg-muted/30">
                  <TableCell className="max-w-xs">
                    <div className="font-semibold text-xs">{a.title}</div>
                    <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                      {a.message}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    <Badge variant="outline" className="text-[10px]">
                      {a.targetStoreName || tr("Barcha do'konlar", "Все магазины")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    <Badge
                      variant={a.severity === "urgent" ? "destructive" : "secondary"}
                      className={`text-[10px] ${
                        a.severity === "warning"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          : ""
                      }`}
                    >
                      {a.severity === "urgent"
                        ? tr("Shoshilinch", "Срочно")
                        : a.severity === "warning"
                          ? tr("Ogohlantirish", "Предупреждение")
                          : tr("Oddiy", "Обычное")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {a.expiresAt ? formatDate(a.expiresAt) : tr("Cheksiz", "Бессрочно")}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={a.active}
                        onCheckedChange={() => onToggle(a)}
                        aria-label={tr(
                          "E'lonni yoqish yoki o'chirish",
                          "Включить или выключить объявление",
                        )}
                      />
                      <span className="text-xs text-muted-foreground">
                        {a.active ? tr("Faol", "Активно") : tr("O'chirilgan", "Отключено")}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap space-x-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => onOpenEdit(a)}
                      title={tr("E'lonni tahrirlash", "Редактировать объявление")}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => onDelete(a)}
                      title={tr("E'lonni o'chirish", "Удалить объявление")}
                    >
                      <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
