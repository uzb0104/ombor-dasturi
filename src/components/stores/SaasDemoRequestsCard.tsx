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
import { formatDateTime } from "@/lib/constants";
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
  return (
    <Card className="overflow-hidden">
      <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Veb-saytdan kelgan demo arizalar ({requests.length})
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Asosiy saytdan ulanish yoki demo so&apos;rab ariza qoldirgan mijozlar
          </p>
        </div>
        {canResetDemo && onResetDemo && (
          <Button
            variant="outline"
            size="sm"
            onClick={onResetDemo}
            disabled={resettingDemo}
            className="gap-1.5"
            title="Demo do'kon ma'lumotlarini boshlang'ich holatga qaytarish"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resettingDemo ? "animate-spin" : ""}`} />
            Demo tiklash
          </Button>
        )}
      </div>

      {tableMissing && (
        <div className="p-4 border-b border-amber-500/30 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            Supabase bazasida <code className="font-mono">saas_demo_requests</code> jadvali
            topilmadi. Saqlash uchun{" "}
            <code className="font-mono">backend/migrations/15_saas_demo_requests.sql</code>{" "}
            skriptini Supabase SQL Editor&apos;da ishga tushiring.
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sana</TableHead>
              <TableHead>Mijoz / Telefon</TableHead>
              <TableHead>Do&apos;kon / Filial</TableHead>
              <TableHead>Tarif / Izoh</TableHead>
              <TableHead>Holat</TableHead>
              <TableHead className="text-right">Amallar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-6 text-muted-foreground text-xs">
                  Hozircha veb-saytdan demo arizalar yo&apos;q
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
                        {r.storeName || "Kiritilmagan"}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {r.branchesCount} ta filial
                      </div>
                    </TableCell>
                    <TableCell className="text-xs max-w-xs">
                      <Badge variant="secondary" className="text-[10px]">
                        {r.plan}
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
                          <SelectItem value="Yangi">Yangi</SelectItem>
                          <SelectItem value="Bog'lanildi">Bog&apos;lanildi</SelectItem>
                          <SelectItem value="Ulandi">Ulandi</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        onClick={() => onDelete(r)}
                        title="O'chirish"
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
