import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/constants";
import { useLocale } from "@/lib/i18n";
import type { TelegramLog } from "@/lib/types";

interface TelegramLogsCardProps {
  logs: TelegramLog[];
  previewHtml: string;
}

export function TelegramLogsCard({ logs, previewHtml }: TelegramLogsCardProps) {
  const { tr } = useLocale();
  return (
    <>
      {previewHtml && (
        <Card className="p-4 border-sky-500/30 bg-sky-500/5">
          <h4 className="text-xs font-semibold mb-2 text-sky-700 dark:text-sky-300">
            {tr(
              "Yuborilgan oxirgi kunlik hisobot ko'rinishi:",
              "Последний отправленный дневной отчёт:",
            )}
          </h4>
          <pre className="text-xs whitespace-pre-wrap font-sans text-foreground">
            {previewHtml.replace(/<[^>]+>/g, "")}
          </pre>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-border">
          <h3 className="text-sm font-semibold">
            {tr("Yuborilgan Telegram xabarlari tarixi", "История отправленных сообщений Telegram")}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Vaqt", "Время")}</TableHead>
                <TableHead>{tr("Turi", "Тип")}</TableHead>
                <TableHead>{tr("Holat", "Статус")}</TableHead>
                <TableHead>{tr("Xabar matni", "Текст сообщения")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-muted-foreground text-sm">
                    {tr(
                      "Hali Telegram xabarlari yuborilmagan",
                      "Сообщения в Telegram ещё не отправлялись",
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDateTime(l.createdAt)}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline" className="text-[10px]">
                        {l.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      <Badge
                        className={
                          l.status === "sent"
                            ? "text-[10px] border-none bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "text-[10px] border-none bg-destructive/15 text-red-600 dark:text-red-300"
                        }
                      >
                        {l.status === "sent" ? tr("Yuborildi", "Отправлено") : tr("Xato", "Ошибка")}
                      </Badge>
                      {l.errorText && (
                        <p className="text-[11px] text-destructive mt-0.5">{l.errorText}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs max-w-lg">
                      <p className="whitespace-pre-wrap line-clamp-3 text-muted-foreground">
                        {l.message.replace(/<[^>]+>/g, "")}
                      </p>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </>
  );
}
