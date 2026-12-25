import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Instagram,
  Loader2,
  Phone,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatSom, PERMISSION_MODULES } from "@/lib/constants";
import { useT } from "@/lib/i18n";
import { apiSubmitDemoRequest } from "@/lib/api";
import { formatApiError } from "@/lib/api-sync";
import {
  formatTelegramDisplay,
  normalizeTelegramHref,
  normalizeTelHref,
} from "@/lib/platform-contact";
import type { PlatformContactSettings, SaasPlanConfig } from "@/lib/types";

interface LandingPricingAndDemoProps {
  plans: SaasPlanConfig[];
  contact: PlatformContactSettings | null;
}

export function LandingPricingAndDemo({ plans, contact }: LandingPricingAndDemoProps) {
  const t = useT();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [storeName, setStoreName] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("Pro");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const choosePlan = (planId: string) => {
    setSelectedPlan(planId);
    setSubmitted(false);
    document.getElementById("demo-form")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      toast.error("Ismingiz va telefon raqamingizni kiriting");
      return;
    }
    setSubmitting(true);
    try {
      await apiSubmitDemoRequest({
        name: name.trim(),
        phone: phone.trim(),
        storeName: storeName.trim(),
        branchesCount: 1,
        plan: selectedPlan,
        note: note.trim(),
      });
      setSubmitted(true);
      toast.success("Arizangiz qabul qilindi! Tez orada siz bilan bog'lanamiz.");
      setName("");
      setPhone("");
      setStoreName("");
      setNote("");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const telHref = normalizeTelHref(contact?.supportPhone);
  const tgHref = normalizeTelegramHref(contact?.supportTelegram);

  return (
    <>
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Shaffof va qulay tariflar
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Do&apos;koningiz hajmiga mos tarifni tanlang — kerak bo&apos;lganda istalgan vaqtda
            boshqasiga o&apos;tishingiz mumkin.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {plans.map((p) => {
            const isPopular = p.id === "Pro";
            const isFree = p.monthlyPrice === 0;
            const moduleLabels = PERMISSION_MODULES.filter((m) => p.modules.includes(m.path));
            const cardToneClass = isPopular
              ? "border-primary ring-1 ring-primary shadow-md"
              : isFree
                ? "border-emerald-500/40 bg-emerald-500/[0.03]"
                : "border-border/70";
            return (
              <Card
                key={p.id}
                className={`p-5 rounded-2xl flex flex-col justify-between gap-5 ${cardToneClass}`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold">{p.label}</h3>
                    {isPopular && (
                      <Badge className="bg-primary text-primary-foreground text-[10px] gap-1">
                        <Sparkles className="h-3 w-3" />
                        Ommabop
                      </Badge>
                    )}
                    {isFree && (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px]"
                      >
                        Sinov
                      </Badge>
                    )}
                  </div>

                  <div>
                    {isFree ? (
                      <>
                        <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                          Bepul
                        </span>
                        <span className="text-xs text-muted-foreground"> / 7 kun</span>
                      </>
                    ) : (
                      <>
                        <span className="text-2xl font-extrabold tabular-nums">
                          {formatSom(p.monthlyPrice)}
                        </span>
                        <span className="text-xs text-muted-foreground"> / oy</span>
                      </>
                    )}
                  </div>

                  {p.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed">{p.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <Badge variant="secondary">
                      {p.maxUsers > 0 ? `${p.maxUsers} ta xodim` : "Cheksiz xodim"}
                    </Badge>
                  </div>

                  <ul className="space-y-1.5 pt-2.5 border-t border-border/60 text-xs text-muted-foreground">
                    {moduleLabels.map((m) => (
                      <li key={m.path} className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{t(m.labelKey)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  type="button"
                  variant={isPopular ? "default" : "outline"}
                  onClick={() => choosePlan(p.id)}
                  className="w-full"
                >
                  {isFree ? "7 kun bepul sinash" : "Ushbu tarifni tanlash"}
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="demo-form" className="border-t border-border/60 bg-muted/20">
        <div className="mx-auto grid max-w-6xl gap-6 sm:gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-2 lg:items-center">
          <div className="space-y-4 min-w-0">
            <Badge variant="outline" className="border-primary/30 text-primary">
              O&apos;rnatib berish bepul · 7 kun sinov
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Do&apos;koningiz uchun AvtoStock ni ishga tushiramiz
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Telefon raqamingizni qoldiring — o&apos;zingizning telefon, kompyuter yoki POS
              uskunangizda 5 daqiqada ochib beramiz va tovarlarni kiritishda yordamlashamiz.
            </p>

            <Card className="p-4 rounded-xl space-y-2.5 border-border/70">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                To&apos;g&apos;ridan-to&apos;g&apos;ri bog&apos;lanish va sahifalarimiz
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {telHref && (
                  <a
                    href={telHref}
                    className="inline-flex items-center gap-2 font-semibold text-foreground hover:text-primary"
                  >
                    <Phone className="h-4 w-4 text-primary" />
                    {contact?.supportPhone}
                  </a>
                )}
                {tgHref && !tgHref.toLowerCase().includes("avtostock_uz") && (
                  <a
                    href={tgHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 font-semibold text-primary hover:underline"
                  >
                    <Send className="h-4 w-4" />
                    {formatTelegramDisplay(contact?.supportTelegram)}
                  </a>
                )}
                <a
                  href="https://t.me/avtostock_uz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-semibold text-primary hover:underline"
                >
                  <Send className="h-4 w-4" />
                  Telegram: @avtostock_uz
                </a>
                <a
                  href="https://www.instagram.com/avtostock.uz/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-semibold text-pink-600 dark:text-pink-400 hover:underline"
                >
                  <Instagram className="h-4 w-4" />
                  Instagram: @avtostock.uz
                </a>
              </div>
              {contact?.workingHours && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {contact.workingHours}
                </div>
              )}
            </Card>
          </div>

          <Card className="p-5 sm:p-6 rounded-2xl border-border/80 shadow-md min-w-0">
            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold">Arizangiz yuborildi!</h3>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto">
                  Ma&apos;lumotlaringiz administratorga yetkazildi. Tez orada siz bilan
                  bog&apos;lanamiz.
                </p>
                <Button variant="outline" size="sm" onClick={() => setSubmitted(false)}>
                  Yana ariza yuborish
                </Button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                <h3 className="font-bold text-base">Ariza qoldirish</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Ismingiz *</Label>
                    <Input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Omonov Abbosbek"
                      className="mt-1 h-9"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Telefon raqam *</Label>
                    <Input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+998 99 123 45 67"
                      className="mt-1 h-9"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs">Do&apos;kon nomi</Label>
                  <Input
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="Masalan: Sergeli Avto"
                    className="mt-1 h-9"
                  />
                </div>

                <div>
                  <Label className="text-xs">Qiziqtirgan tarif</Label>
                  <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                    <SelectTrigger className="mt-1 h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.label} (
                          {p.monthlyPrice === 0
                            ? "Bepul · 7 kun"
                            : `${formatSom(p.monthlyPrice)}/oy`}
                          )
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Izoh (ixtiyoriy)</Label>
                  <Input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Savollaringiz bo'lsa yozing..."
                    className="mt-1 h-9"
                  />
                </div>

                <Button type="submit" disabled={submitting} className="w-full h-10 gap-2">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {submitting ? "Yuborilmoqda..." : "Demo so'rash"}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </section>
    </>
  );
}
