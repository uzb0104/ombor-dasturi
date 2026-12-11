import { useEffect, useState } from "react";
import { LifeBuoy, Send, Clock, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiCreateStoreTicket, apiGetAuthPlans, apiGetStoreTickets } from "@/lib/api";
import { formatDateTime, formatSom } from "@/lib/constants";
import { formatApiError } from "@/lib/api-sync";
import type { SaasPlanConfig, SaasTicket, SaasTicketCategory } from "@/lib/types";

interface StoreSupportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StoreSupportDialog({ open, onOpenChange }: StoreSupportDialogProps) {
  const [tab, setTab] = useState<"new" | "history">("new");
  const [tickets, setTickets] = useState<SaasTicket[]>([]);
  const [plans, setPlans] = useState<SaasPlanConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [category, setCategory] = useState<SaasTicketCategory>("Savol");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [tList, pList] = await Promise.all([apiGetStoreTickets(), apiGetAuthPlans()]);
      setTickets(Array.isArray(tList) ? tList : []);
      setPlans(Array.isArray(pList) ? pList : []);
    } catch {
      // silent fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void loadData();
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim()) {
      toast.error("Mavzu va murojaat matnini kiriting");
      return;
    }
    setSubmitting(true);
    try {
      const created = await apiCreateStoreTicket({
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      setTickets((prev) => [created, ...prev]);
      toast.success("Murojaatingiz Super Adminga yuborildi");
      setSubject("");
      setMessage("");
      setTab("history");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoy className="h-5 w-5 text-primary" />
            Yordam va Murojaatlar (Super Admin)
          </DialogTitle>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "new" | "history")}
          className="space-y-3"
        >
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="new">Yangi murojaat</TabsTrigger>
            <TabsTrigger value="history">Murojaatlarim ({tickets.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="space-y-3.5">
            <div>
              <Label className="text-xs">Murojaat turi</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as SaasTicketCategory)}>
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Savol">Savol / Yordam kerak</SelectItem>
                  <SelectItem value="Xatolik">Texnik xatolik haqida xabar</SelectItem>
                  <SelectItem value="Tarifni oshirish">
                    Tarifni oshirish / O&apos;zgartirish
                  </SelectItem>
                  <SelectItem value="Taklif">Taklif va mulohaza</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {category === "Tarifni oshirish" && plans.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 dark:bg-background/40 p-3">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  Mavjud tariflar (tanlash uchun bosing):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {plans.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSubject(`Tarifni "${p.label}" rejasiga o'tkazish`);
                        if (!message.trim()) {
                          setMessage(
                            `Assalomu alaykum! Do'konimiz tarifini "${p.label}" (${formatSom(p.monthlyPrice)}/oy, ${p.maxUsers > 0 ? p.maxUsers + " xodim" : "cheksiz xodim"}) rejasiga o'zgartirishni so'raymiz.`,
                          );
                        }
                      }}
                      className="rounded-lg border border-border bg-background/70 p-2.5 text-left hover:border-primary/60 transition cursor-pointer"
                    >
                      <div className="font-semibold text-xs">{p.label}</div>
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                        {formatSom(p.monthlyPrice)}/oy
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        {p.maxUsers > 0 ? `Max ${p.maxUsers} xodim` : "Cheksiz xodim"}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Label className="text-xs">Mavzu *</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Qisqacha sarlavha..."
                className="mt-1 h-9 text-xs"
              />
            </div>

            <div>
              <Label className="text-xs">Batafsil matn *</Label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Muammo, savol yoki so'rovingizni batafsil yozing..."
                rows={4}
                className="mt-1 w-full rounded-md border border-input bg-transparent dark:bg-background/50 px-3 py-2 text-xs text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Yopish
              </Button>
              <Button onClick={() => void handleSubmit()} disabled={submitting} className="gap-1.5">
                <Send className="h-3.5 w-3.5" />
                {submitting ? "Yuborilmoqda..." : "Yuborish"}
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="history" className="space-y-2.5">
            {loading ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted-foreground gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Yuklanmoqda...
              </div>
            ) : tickets.length === 0 ? (
              <div className="text-center py-8 text-xs text-muted-foreground border border-border rounded-xl">
                Hozircha yuborilgan murojaatlar yo&apos;q
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                {tickets.map((tk) => (
                  <div
                    key={tk.id}
                    className="rounded-xl border border-border bg-muted/20 dark:bg-background/40 p-3 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {tk.category}
                        </Badge>
                        <span className="font-semibold text-foreground">{tk.subject}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          tk.status === "Hal qilindi"
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : tk.status === "Jarayonda"
                              ? "border-primary/40 bg-primary/15 text-primary"
                              : "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {tk.status === "Hal qilindi" ? (
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                        ) : (
                          <Clock className="h-3 w-3 mr-1" />
                        )}
                        {tk.status}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground whitespace-pre-wrap">{tk.message}</p>
                    <div className="text-[10px] text-muted-foreground">
                      Yuborildi: {formatDateTime(tk.createdAt)} · {tk.userName}
                    </div>
                    {tk.adminReply && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1">
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Super Admin javobi ({tk.repliedBy || "SuperAdmin"}):
                        </div>
                        <div className="text-xs text-foreground whitespace-pre-wrap">
                          {tk.adminReply}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
