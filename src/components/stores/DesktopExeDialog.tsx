import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Laptop,
  MonitorDown,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DesktopExeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DEFAULT_SETUP_URL =
  "https://github.com/uzb0104/ombor-dasturi/releases/latest/download/AvtoStock-Setup-1.0.0.exe";
const DEFAULT_PORTABLE_URL =
  "https://github.com/uzb0104/ombor-dasturi/releases/latest/download/AvtoStock-Portable-1.0.0.exe";
const GITHUB_WORKFLOW_URL =
  "https://github.com/uzb0104/ombor-dasturi/actions/workflows/desktop-win.yml";
const STORAGE_URL_KEY = "avtostock-superadmin-exe-url";

const CLIENT_MESSAGE_TEMPLATE = `Assalomu alaykum! Kompyuteringiz (Windows) ga o'rnatish uchun AvtoStock dasturining rasmiy .exe faylini yuboryapman.

O'rnatish tartibi:
1. AvtoStock-Setup-1.0.0.exe faylini yuklab oling va ishga tushiring.
2. O'rnatilgach ish stolida "AvtoStock" belgisi paydo bo'ladi.
3. Kirganda to'g'ridan-to'g'ri sizga berilgan Login va Parolni yozib ishlayverasiz.

Savollar bo'lsa bemalol yozing!`;

export function DesktopExeDialog({ open, onOpenChange }: DesktopExeDialogProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [customUrl, setCustomUrl] = useState(() => {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem(STORAGE_URL_KEY) || "";
  });

  const activeSetupUrl = customUrl.trim() || DEFAULT_SETUP_URL;

  const copyText = (key: string, text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`${label} nusxalandi`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCustomUrlChange = (val: string) => {
    setCustomUrl(val);
    if (typeof window !== "undefined") {
      if (val.trim()) window.localStorage.setItem(STORAGE_URL_KEY, val.trim());
      else window.localStorage.removeItem(STORAGE_URL_KEY);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-card border rounded-2xl shadow-elevated p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <Badge
              variant="secondary"
              className="gap-1 bg-primary/10 text-primary border border-primary/20 text-[11px]"
            >
              <ShieldCheck className="h-3 w-3" />
              Faqat SuperAdmin uchun
            </Badge>
          </div>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Laptop className="h-5 w-5 text-primary" />
            Windows Desktop (.exe) yuklash va tarqatish
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Bu bo&apos;lim do&apos;konlarga va bosh sahifaga ko&apos;rinmaydi. Faqat so&apos;ragan
            mijozlarga o&apos;zingiz tashlab o&apos;rnatib berasiz.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5 py-2 text-xs">
          {/* Direct Download Buttons */}
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-2.5">
            <div className="font-semibold text-foreground flex items-center gap-1.5">
              <Download className="h-4 w-4 text-primary" />
              To&apos;g&apos;ridan-to&apos;g&apos;ri yuklab olish (.exe)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={activeSetupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3 py-2 font-semibold hover:bg-primary/90 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Setup (.exe) yuklash
              </a>
              <a
                href={DEFAULT_PORTABLE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-foreground px-3 py-2 font-semibold hover:bg-muted transition"
              >
                <Download className="h-3.5 w-3.5" />
                Portable (.exe) yuklash
              </a>
            </div>
            <div className="space-y-1 pt-1">
              <Label className="text-[11px] text-muted-foreground">
                Shaxsiy yuklash havolasi (masalan Google Drive / Telegram link, ixtiyoriy):
              </Label>
              <Input
                value={customUrl}
                onChange={(e) => handleCustomUrlChange(e.target.value)}
                placeholder={DEFAULT_SETUP_URL}
                className="h-8 text-xs bg-background font-mono"
              />
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-1.5">
            <div className="font-semibold text-foreground flex items-center gap-1.5">
              <MonitorDown className="h-4 w-4 text-emerald-500" />
              Ilova xususiyatlari va lokal fayllar
            </div>
            <ul className="space-y-1 text-muted-foreground list-disc pl-4">
              <li>
                Dastur ochilganda bosh sahifani ko&apos;rsatmaydi —
                to&apos;g&apos;ridan-to&apos;g&apos;ri{" "}
                <span className="font-mono text-foreground">/login</span> oynasidan ochiladi.
              </li>
              <li>
                Yangilanishlar sayt bilan birga avtomatik keladi, qayta{" "}
                <span className="font-mono text-foreground">.exe</span> o&apos;rnatish shart emas.
              </li>
              <li className="flex items-start gap-1">
                <FolderOpen className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" />
                <span>
                  Lokal kompyuterdagi tayyor papka:{" "}
                  <span className="font-mono text-foreground select-all">
                    C:\Users\mediapark\Desktop\ombor-dasturi\desktop\dist
                  </span>
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">
                Mijozga Telegramdan yuborish uchun tayyor matn:
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => copyText("msg", CLIENT_MESSAGE_TEMPLATE, "Mijoz matni")}
              >
                {copiedKey === "msg" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Nusxa olish
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground whitespace-pre-line rounded-lg bg-background border border-border/60 p-2.5 leading-relaxed">
              {CLIENT_MESSAGE_TEMPLATE}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <a
              href={GITHUB_WORKFLOW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              GitHub Actions orqali qayta yig&apos;ish
            </a>
            <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
              Yopish
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
