import { Fragment, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Calendar,
  ChevronDown,
  Clock,
  Edit,
  GitBranch,
  Info,
  Layers,
  LogIn,
  Package,
  Search,
  ShoppingCart,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import { daysUntilExpiry, formatDate, formatSom } from "@/lib/constants";
import type { StoreTenant } from "@/lib/types";
import { isExpiredDate } from "./stores-constants";

export type StoreStatusFilter = "all" | "active" | "expiring" | "unpaid" | "blocked" | "expired";

export interface StoreListStats {
  total: number;
  active: number;
  expiringSoon: number;
  unpaidThisMonth: number;
  blocked: number;
  expired: number;
  totalTurnover: number;
  totalSalesCount: number;
  totalProductsCount: number;
  planCounts: { Start: number; Pro: number; Business: number };
  topStores: StoreTenant[];
}

interface StoreListTabProps {
  stores: StoreTenant[];
  filtered: StoreTenant[];
  stats: StoreListStats;
  activeStoreId: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StoreStatusFilter;
  onStatusFilterChange: (value: StoreStatusFilter) => void;
  onToggleActive: (s: StoreTenant) => void;
  onOpenPayment: (s: StoreTenant) => void;
  onOpenDetails: (s: StoreTenant) => void;
  onEnterStore: (s: StoreTenant) => void;
  onOpenEdit: (s: StoreTenant) => void;
  onDeleteStore: (s: StoreTenant) => void;
}

export function StoreListTab({
  stores,
  filtered,
  stats,
  activeStoreId,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onToggleActive,
  onOpenPayment,
  onOpenDetails,
  onEnterStore,
  onOpenEdit,
  onDeleteStore,
}: StoreListTabProps) {
  const [expandedStores, setExpandedStores] = useState<Record<string, boolean>>({});

  const toggleExpand = (storeId: string) => {
    setExpandedStores((prev) => ({ ...prev, [storeId]: !prev[storeId] }));
  };

  return (
    <>
      {stores.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <Card className="p-4 sm:p-5 rounded-2xl border-border/60 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                Top do&apos;konlar (Savdo hajmi bo&apos;yicha)
              </h3>
              <span className="text-[11px] text-muted-foreground">Top 5</span>
            </div>
            <div className="space-y-3">
              {stats.topStores.map((st, idx) => {
                const maxAmount = Math.max(1, stats.topStores[0]?.totalSalesAmount || 1);
                const pct = Math.min(
                  100,
                  Math.round(((st.totalSalesAmount || 0) / maxAmount) * 100),
                );
                return (
                  <div key={st.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-medium truncate">{st.name}</span>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {st.plan || "Start"}
                        </Badge>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatSom(st.totalSalesAmount || 0)}
                        </span>
                        <span className="text-[10px] text-muted-foreground ml-1.5">
                          ({st.salesCount || 0} chek)
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-4 sm:p-5 rounded-2xl border-border/60 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Umumiy tizim ko&apos;rsatkichlari
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
                <div className="text-[11px] text-muted-foreground">Jami do&apos;kon savdosi</div>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  {formatSom(stats.totalTurnover)}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
                <div className="text-[11px] text-muted-foreground">Jami cheklar / Tovarlar</div>
                <div className="text-sm font-bold tabular-nums mt-0.5">
                  {stats.totalSalesCount} chek · {stats.totalProductsCount} xil
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" />
                  Tariflar bo&apos;yicha taqsimot
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Bu oy to&apos;lamagan: {stats.unpaidThisMonth} ta
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="text-xs">
                  Start: {stats.planCounts.Start} ta
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Pro: {stats.planCounts.Pro} ta
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Business: {stats.planCounts.Business} ta
                </Badge>
              </div>
            </div>
          </Card>
        </div>
      )}

      <Card className="rounded-2xl border-border/60">
        <div className="p-4 border-b flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Do'kon nomi, egasi yoki telefon..."
              className="pl-9 h-9"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => onStatusFilterChange(v as StoreStatusFilter)}
          >
            <SelectTrigger className="w-full sm:w-64 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Barchasi ({stores.length})</SelectItem>
              <SelectItem value="active">Faol ({stats.active})</SelectItem>
              <SelectItem value="expiring">Tez orada tugaydi ({stats.expiringSoon})</SelectItem>
              <SelectItem value="unpaid">
                Bu oy to&apos;lov qilmaganlar ({stats.unpaidThisMonth})
              </SelectItem>
              <SelectItem value="blocked">Bloklangan ({stats.blocked})</SelectItem>
              <SelectItem value="expired">Muddati tugagan ({stats.expired})</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Do&apos;kon</TableHead>
                <TableHead>Tarif & Muddat</TableHead>
                <TableHead>Xodimlar</TableHead>
                <TableHead>Ko&apos;rsatkichlar</TableHead>
                <TableHead>Holat</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-10 text-muted-foreground text-sm"
                  >
                    Do&apos;konlar topilmadi
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((s) => {
                  const expired = isExpiredDate(s.expiresAt);
                  const daysLeft = daysUntilExpiry(s.expiresAt);
                  const expiringSoon =
                    s.active && !expired && daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
                  const isCurrentPreview = activeStoreId === s.id;
                  const isExpanded = Boolean(expandedStores[s.id]);
                  const branchItems =
                    s.branchDetails && s.branchDetails.length > 0
                      ? s.branchDetails
                      : (s.branches || []).map((name) => ({
                          name,
                          usersCount: 0,
                          salesCount: 0,
                          totalSalesAmount: 0,
                        }));
                  return (
                    <Fragment key={s.id}>
                      <TableRow className="hover:bg-muted/30">
                        <TableCell>
                          <div className="font-semibold text-sm flex items-center gap-2">
                            <span>{s.name}</span>
                            {s.id === "store_default" && (
                              <Badge variant="outline" className="text-[10px]">
                                Standart
                              </Badge>
                            )}
                            {isCurrentPreview && (
                              <Badge className="text-[10px]">Faol ko&apos;rilmoqda</Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {s.ownerName || "—"} {s.phone ? `· ${s.phone}` : ""}
                          </div>
                        </TableCell>

                        <TableCell className="text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <Badge variant="secondary">{s.plan || "Start"}</Badge>
                            {s.paidThisMonth ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              >
                                Shu oy to&apos;langan
                              </Badge>
                            ) : (
                              s.active && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                >
                                  To&apos;lov kutilmoqda
                                </Badge>
                              )
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {s.expiresAt ? (
                                <span className={expired ? "text-destructive font-medium" : ""}>
                                  {formatDate(s.expiresAt)}
                                </span>
                              ) : (
                                <span>Cheksiz</span>
                              )}
                            </span>
                            {expiringSoon && (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              >
                                <AlertTriangle className="h-2.5 w-2.5 mr-1 text-amber-600 dark:text-amber-400" />
                                {daysLeft === 0 ? "Bugun tugaydi" : `${daysLeft} kun qoldi`}
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="text-xs tabular-nums">
                          <div className="font-medium">
                            {s.usersCount ?? 0} / {s.maxUsers > 0 ? s.maxUsers : "∞"} xodim
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {s.branchesCount ?? 0} / {s.maxBranches ?? 3} filial
                          </div>
                        </TableCell>

                        <TableCell className="text-xs">
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Package className="h-3.5 w-3.5" />
                              {s.productsCount ?? 0}
                            </span>
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <ShoppingCart className="h-3.5 w-3.5" />
                              {s.salesCount ?? 0}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                            {formatSom(s.totalSalesAmount ?? 0)}
                          </div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            Oxirgi sotuv: {s.lastSaleDate ? formatDate(s.lastSaleDate) : "Yo'q"}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={s.active}
                              onCheckedChange={() => onToggleActive(s)}
                              aria-label="Do'konni faollashtirish yoki bloklash"
                            />
                            {!s.active ? (
                              <Badge variant="destructive" className="text-[10px]">
                                Bloklangan
                              </Badge>
                            ) : expired ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              >
                                <Clock className="h-3 w-3 mr-1" />
                                Muddati tugagan
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              >
                                Faol
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-grid grid-cols-[84px_88px_84px_32px_32px_32px] items-center justify-items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-full px-2 text-xs gap-1 justify-center"
                              onClick={() => onOpenPayment(s)}
                              title="Obuna to'lovini qabul qilish va muddatni uzaytirish"
                            >
                              <Banknote className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              To&apos;lov
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-full px-2 text-xs gap-1 justify-center"
                              onClick={() => onOpenDetails(s)}
                              title="Do'kon statistikasi va xodimlarini ko'rish"
                            >
                              <Info className="h-3.5 w-3.5" />
                              Batafsil
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 w-full px-2 text-xs gap-1 justify-center"
                              onClick={() => onEnterStore(s)}
                              title="Tekshirish rejimi: do'kon menyularini vaqtincha ochish"
                            >
                              <LogIn className="h-3.5 w-3.5" />
                              Kirish
                            </Button>
                            <Button
                              size="icon"
                              variant={isExpanded ? "secondary" : "ghost"}
                              className="h-8 w-8"
                              onClick={() => toggleExpand(s.id)}
                              title={
                                isExpanded ? "Filiallarni yopish" : "Do'kon filiallarini ko'rish"
                              }
                              aria-expanded={isExpanded}
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform duration-200 ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => onOpenEdit(s)}
                              title="Tahrirlash"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            {s.id !== "store_default" && s.id !== "store_demo_zapzap" ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => onDeleteStore(s)}
                                title="O'chirish"
                              >
                                <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                              </Button>
                            ) : (
                              <span className="inline-block h-8 w-8" aria-hidden="true" />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow className="bg-muted/20 hover:bg-muted/20">
                          <TableCell colSpan={6} className="py-3 px-4">
                            <div className="ml-4 pl-4 border-l-2 border-primary/35 space-y-2">
                              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                <span className="font-medium text-foreground flex items-center gap-1.5">
                                  <GitBranch className="h-3.5 w-3.5 text-primary" />
                                  {s.name} — filiallar tuzilmasi ({branchItems.length} /{" "}
                                  {s.maxBranches ?? 3})
                                </span>
                                <span className="text-[11px]">
                                  Har bir filial bo&apos;yicha xodim va savdo ko&apos;rsatkichi
                                </span>
                              </div>
                              {branchItems.length === 0 ? (
                                <div className="text-xs text-muted-foreground py-1">
                                  Hozircha filiallar mavjud emas
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  {branchItems.map((br) => (
                                    <div
                                      key={br.name}
                                      className="relative flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/80 px-3 py-2 text-xs"
                                    >
                                      <span
                                        className="absolute -left-4 top-1/2 w-4 border-t-2 border-primary/35"
                                        aria-hidden="true"
                                      />
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="h-2 w-2 rounded-full bg-primary/70 shrink-0" />
                                        <span className="font-medium truncate">{br.name}</span>
                                        {br.name === "Asosiy ombor" && (
                                          <Badge
                                            variant="secondary"
                                            className="text-[10px] px-1.5 py-0"
                                          >
                                            Bosh
                                          </Badge>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-3 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                                        <span className="inline-flex items-center gap-1">
                                          <Users className="h-3 w-3" />
                                          {br.usersCount} xodim
                                        </span>
                                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                          {formatSom(br.totalSalesAmount)}
                                        </span>
                                        <span>({br.salesCount} chek)</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </>
  );
}
