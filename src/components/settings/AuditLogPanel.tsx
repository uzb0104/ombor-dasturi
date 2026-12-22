import { useMemo, useState } from "react";
import { FileClock, Search, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { PageHeader, PaginationBar } from "@/components/ui-kit";
import { useConfirm, usePagination } from "@/lib/ui-hooks";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { auditActionLabel } from "@/lib/i18n/helpers";

const ACTION_COLOR: Record<string, string> = {
  create: "bg-success/15 text-success",
  update: "bg-primary/15 text-primary",
  delete: "bg-destructive/15 text-destructive",
  login: "bg-muted text-foreground",
  logout: "bg-muted text-foreground",
};

export function AuditLogPanel({ embedded = false }: { embedded?: boolean }) {
  const t = useT();
  const { auditLog, clearAudit, user, appUsers } = useStore();
  const { confirmWithReason, confirmNode } = useConfirm();

  const [q, setQ] = useState("");
  const [actionF, setActionF] = useState("all");
  const [userF, setUserF] = useState("all");

  const isAdmin = user?.role === "Admin" || user?.role === "SuperAdmin";

  const filtered = useMemo(
    () =>
      auditLog.filter((e) => {
        if (actionF !== "all" && e.action !== actionF) return false;
        if (userF !== "all" && e.userId !== userF) return false;
        if (
          q &&
          !e.summary.toLowerCase().includes(q.toLowerCase()) &&
          !e.userName.toLowerCase().includes(q.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [auditLog, q, actionF, userF],
  );

  const pg = usePagination(filtered, 50);

  if (!isAdmin) {
    return (
      <div className="space-y-5">
        {!embedded && <PageHeader title={t("audit.title")} subtitle={t("audit.adminOnly")} />}
        <Card className="p-10 rounded-2xl text-center text-muted-foreground">
          <Shield className="h-10 w-10 mx-auto mb-3 opacity-50" />
          {t("audit.adminOnlyCard")}
        </Card>
      </div>
    );
  }

  const clearAction = (
    <Button
      variant="outline"
      size={embedded ? "sm" : "default"}
      onClick={async () => {
        const reason = await confirmWithReason({
          title: t("audit.clear"),
          description: t("audit.clearConfirm"),
          confirmText: t("audit.clear"),
        });
        if (reason) {
          clearAudit(reason);
          toast.success(t("toast.cleared"));
        }
      }}
    >
      <Trash2 className="h-4 w-4 mr-1" />
      {t("audit.clear")}
    </Button>
  );

  return (
    <div className="space-y-5">
      {confirmNode}
      {embedded ? (
        <Card className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileClock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">{t("audit.title")}</h3>
              <p className="text-xs text-muted-foreground">
                {t("audit.subtitle", { n: auditLog.length })}
              </p>
            </div>
          </div>
          {clearAction}
        </Card>
      ) : (
        <PageHeader
          title={t("audit.title")}
          subtitle={t("audit.subtitle", { n: auditLog.length })}
          actions={clearAction}
        />
      )}

      <Card className="p-3 md:p-4 rounded-2xl">
        <div className="flex flex-col sm:flex-row gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder={t("common.search")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <Select value={actionF} onValueChange={setActionF}>
            <SelectTrigger className="sm:w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("audit.filter.allActions")}</SelectItem>
              <SelectItem value="create">{t("audit.filter.create")}</SelectItem>
              <SelectItem value="update">{t("audit.filter.update")}</SelectItem>
              <SelectItem value="delete">{t("audit.filter.delete")}</SelectItem>
              <SelectItem value="login">{t("audit.filter.login")}</SelectItem>
              <SelectItem value="logout">{t("audit.filter.logout")}</SelectItem>
            </SelectContent>
          </Select>

          <Select value={userF} onValueChange={setUserF}>
            <SelectTrigger className="sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("audit.filter.allUsers")}</SelectItem>
              {appUsers.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("audit.time")}</TableHead>
                <TableHead>{t("audit.user")}</TableHead>
                <TableHead>{t("audit.action")}</TableHead>
                <TableHead>{t("audit.section")}</TableHead>
                <TableHead>{t("audit.summary")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.paged.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                    {t("audit.notFound")}
                  </TableCell>
                </TableRow>
              )}

              {pg.paged.map((e) => {
                const color = ACTION_COLOR[e.action] || "";
                return (
                  <TableRow key={e.id}>
                    <TableCell className="text-xs tabular-nums whitespace-nowrap">
                      {new Date(e.ts).toLocaleString("uz-UZ", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell className="text-sm font-medium">{e.userName}</TableCell>
                    <TableCell>
                      <Badge className={color} variant="outline">
                        {auditActionLabel(t, e.action)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground capitalize">
                      {e.entity}
                    </TableCell>
                    <TableCell className="text-sm">{e.summary}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <PaginationBar {...pg} />
      </Card>
    </div>
  );
}
