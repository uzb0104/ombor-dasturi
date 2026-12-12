import { AlertTriangle, Search, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { SaasAuditLog } from "@/lib/types";
import { SAAS_AUDIT_LABELS } from "./stores-constants";

interface SaasAuditTabProps {
  totalCount: number;
  filteredAuditLogs: SaasAuditLog[];
  auditTableMissing: boolean;
  auditSearch: string;
  onAuditSearchChange: (value: string) => void;
  auditActionFilter: string;
  onAuditActionFilterChange: (value: string) => void;
  onClearAuditLogs: () => void;
}

export function SaasAuditTab({
  totalCount,
  filteredAuditLogs,
  auditTableMissing,
  auditSearch,
  onAuditSearchChange,
  auditActionFilter,
  onAuditActionFilterChange,
  onClearAuditLogs,
}: SaasAuditTabProps) {
  return (
    <Card className="rounded-2xl border-border/60">
      {auditTableMissing && (
        <div className="m-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Supabase bazasida <code>saas_audit_logs</code> jadvali topilmadi.{" "}
            <code>backend/migrations/07_saas_enhancements.sql</code> faylini Supabase SQL Editor da
            ishga tushiring.
          </span>
        </div>
      )}

      <div className="p-4 border-b space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs text-muted-foreground">
            Faqat Super Admin harakatlari tarixi (har bir do&apos;konning ichki audit jurnalidan
            mutlaqo alohida saqlanadi).
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={onClearAuditLogs}
            disabled={totalCount === 0}
            className="gap-1.5 shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
            Tozalash
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={auditSearch}
              onChange={(e) => onAuditSearchChange(e.target.value)}
              placeholder="Harakat, do'kon yoki admin ismi..."
              className="pl-9 h-9"
            />
          </div>
          <Select value={auditActionFilter} onValueChange={onAuditActionFilterChange}>
            <SelectTrigger className="w-full sm:w-52 h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Barcha amallar ({totalCount})</SelectItem>
              {Object.entries(SAAS_AUDIT_LABELS).map(([k, meta]) => (
                <SelectItem key={k} value={k}>
                  {meta.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vaqt</TableHead>
              <TableHead>Super Admin</TableHead>
              <TableHead>Amal</TableHead>
              <TableHead>Do&apos;kon</TableHead>
              <TableHead>Tafsilot</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAuditLogs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted-foreground text-sm">
                  SaaS audit yozuvlari topilmadi
                </TableCell>
              </TableRow>
            ) : (
              filteredAuditLogs.map((l) => {
                const meta = SAAS_AUDIT_LABELS[l.action] || {
                  label: l.action,
                  cls: "bg-muted text-foreground",
                };
                return (
                  <TableRow key={l.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDateTime(l.ts)}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{l.actorName}</TableCell>
                    <TableCell className="text-xs">
                      <Badge className={`text-[10px] border-none ${meta.cls}`}>{meta.label}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {l.targetStoreName || "—"}
                    </TableCell>
                    <TableCell className="text-xs">{l.summary}</TableCell>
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
