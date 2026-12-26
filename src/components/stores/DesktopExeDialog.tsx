import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Laptop,
  MonitorDown,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocale } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  "https://github.com/uzb0104/ombor-dasturi/releases/download/desktop-v1.0.0/AvtoStock-Setup-1.0.0.exe";
const DEFAULT_PORTABLE_URL =
  "https://github.com/uzb0104/ombor-dasturi/releases/download/desktop-v1.0.0/AvtoStock-Portable-1.0.0.exe";
const DEFAULT_APK_URL =
  "https://github.com/uzb0104/ombor-dasturi/releases/download/mobile-v1.0.0/AvtoStock-v1.0.0.apk";

const GITHUB_DESKTOP_WORKFLOW_URL =
  "https://github.com/uzb0104/ombor-dasturi/actions/workflows/desktop-win.yml";
const GITHUB_ANDROID_WORKFLOW_URL =
  "https://github.com/uzb0104/ombor-dasturi/actions/workflows/android-apk.yml";

const STORAGE_DESKTOP_URL_KEY = "avtostock-superadmin-exe-url";
const STORAGE_APK_URL_KEY = "avtostock-superadmin-apk-url";

const CLIENT_EXE_MESSAGE_UZ = `Assalomu alaykum! Kompyuteringiz (Windows) ga o'rnatish uchun AvtoStock dasturining rasmiy .exe faylini yuboryapman.

O'rnatish tartibi:
1. AvtoStock-Setup-1.0.0.exe faylini yuklab oling va ishga tushiring.
2. O'rnatilgach ish stolida "AvtoStock" belgisi paydo bo'ladi.
3. Kirganda to'g'ridan-to'g'ri sizga berilgan Login va Parolni yozib ishlayverasiz.

Savollar bo'lsa bemalol yozing!`;

const CLIENT_EXE_MESSAGE_RU = `Здравствуйте! Отправляю официальный .exe файл программы AvtoStock для установки на компьютер (Windows).

Порядок установки:
1. Скачайте файл AvtoStock-Setup-1.0.0.exe и запустите его.
2. После установки на рабочем столе появится ярлык «AvtoStock».
3. При входе введите выданный вам Логин и Пароль и начинайте работу.

Если будут вопросы — смело пишите!`;

const CLIENT_APK_MESSAGE_UZ = `Assalomu alaykum! Telefoningiz (Android) ga o'rnatish uchun AvtoStock mobil ilovasi (.apk) ni yuboryapman.

O'rnatish tartibi:
1. AvtoStock-v1.0.0.apk faylini yuklab oling va oching.
2. Agar telefon "Noma'lum manbadan o'rnatish" desa "Ruxsat berish / Davom etish" ni bosing.
3. Ilovani ochib, sizga berilgan Login va Parol bilan kirasiz (boshqa hech narsa so'ramaydi).

Savollar bo'lsa bemalol yozing!`;

const CLIENT_APK_MESSAGE_RU = `Здравствуйте! Отправляю мобильное приложение AvtoStock (.apk) для установки на ваш телефон (Android).

Порядок установки:
1. Скачайте файл AvtoStock-v1.0.0.apk и откройте его.
2. Если телефон попросит разрешение на «Установку из неизвестных источников», нажмите «Разрешить / Продолжить».
3. Откройте приложение и войдите по выданному вам Логину и Паролю (больше ничего вводить не нужно).

Если будут вопросы — смело пишите!`;

export function DesktopExeDialog({ open, onOpenChange }: DesktopExeDialogProps) {
  const { tr } = useLocale();
  const exeMessage = tr(CLIENT_EXE_MESSAGE_UZ, CLIENT_EXE_MESSAGE_RU);
  const apkMessage = tr(CLIENT_APK_MESSAGE_UZ, CLIENT_APK_MESSAGE_RU);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [customExeUrl, setCustomExeUrl] = useState(() => {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem(STORAGE_DESKTOP_URL_KEY) || "";
  });
  const [customApkUrl, setCustomApkUrl] = useState(() => {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem(STORAGE_APK_URL_KEY) || "";
  });

  const activeSetupUrl = customExeUrl.trim() || DEFAULT_SETUP_URL;
  const activeApkUrl = customApkUrl.trim() || DEFAULT_APK_URL;

  const copyText = (key: string, text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(tr(`${label} nusxalandi`, `${label}: скопировано`));
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCustomExeUrlChange = (val: string) => {
    setCustomExeUrl(val);
    if (typeof window !== "undefined") {
      if (val.trim()) window.localStorage.setItem(STORAGE_DESKTOP_URL_KEY, val.trim());
      else window.localStorage.removeItem(STORAGE_DESKTOP_URL_KEY);
    }
  };

  const handleCustomApkUrlChange = (val: string) => {
    setCustomApkUrl(val);
    if (typeof window !== "undefined") {
      if (val.trim()) window.localStorage.setItem(STORAGE_APK_URL_KEY, val.trim());
      else window.localStorage.removeItem(STORAGE_APK_URL_KEY);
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
              {tr("Faqat SuperAdmin uchun", "Только для Супер-админа")}
            </Badge>
          </div>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Laptop className="h-5 w-5 text-primary" />
            {tr("Ilovalar (.exe va .apk) yuklash", "Скачать приложения (.exe и .apk)")}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            {tr(
              "Bu bo'lim do'konlarga va bosh sahifaga ko'rinmaydi. Faqat so'ragan mijozlarga o'zingiz tashlab o'rnatib berasiz.",
              "Этот раздел скрыт от магазинов и главной страницы. Отправляйте файлы только клиентам по запросу.",
            )}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="android" className="space-y-3.5 py-1">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="android" className="gap-1.5 text-xs">
              <Smartphone className="h-3.5 w-3.5" />
              Android (.apk)
            </TabsTrigger>
            <TabsTrigger value="windows" className="gap-1.5 text-xs">
              <Laptop className="h-3.5 w-3.5" />
              Windows (.exe)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="android" className="space-y-3.5 text-xs mt-0">
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-2.5">
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <Download className="h-4 w-4 text-primary" />
                {tr(
                  "Android mobil ilovani yuklab olish (.apk)",
                  "Скачать мобильное приложение Android (.apk)",
                )}
              </div>
              <a
                href={activeApkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3 py-2.5 font-semibold hover:bg-primary/90 transition"
              >
                <Download className="h-4 w-4" />
                {tr("AvtoStock-v1.0.0.apk yuklash (~5 MB)", "Скачать AvtoStock-v1.0.0.apk (~5 МБ)")}
              </a>
              <div className="space-y-1 pt-1">
                <Label className="text-[11px] text-muted-foreground">
                  {tr(
                    "Shaxsiy APK havolasi (masalan Telegram / Drive, ixtiyoriy):",
                    "Своя ссылка на APK (например Telegram / Drive, необязательно):",
                  )}
                </Label>
                <Input
                  value={customApkUrl}
                  onChange={(e) => handleCustomApkUrlChange(e.target.value)}
                  placeholder={DEFAULT_APK_URL}
                  className="h-8 text-xs bg-background font-mono"
                />
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-1.5">
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <Smartphone className="h-4 w-4 text-emerald-500" />
                {tr("Telefon varianti xususiyatlari", "Особенности мобильной версии")}
              </div>
              <ul className="space-y-1 text-muted-foreground list-disc pl-4">
                <li>
                  {tr(
                    "Ochilganda bosh sahifasiz to'g'ridan-to'g'ri",
                    "При открытии без главной страницы сразу открывается",
                  )}{" "}
                  <span className="font-mono text-foreground">/login</span>{" "}
                  {tr(
                    "(yoki kirilgan bo'lsa Dashboard / Kassa) dan boshlanadi.",
                    "(или Панель / Касса, если вход уже выполнен).",
                  )}
                </li>
                <li>
                  {tr(
                    "Saytga qo'shilgan barcha yangilanishlar ilovada avtomatik ko'rinadi.",
                    "Все обновления на сайте автоматически появляются в приложении.",
                  )}
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {tr(
                    "Mijozga Telegramdan yuborish uchun matn (.apk):",
                    "Текст для отправки клиенту в Telegram (.apk):",
                  )}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs gap-1"
                  onClick={() =>
                    copyText("apk_msg", apkMessage, tr("Mijoz matni", "Текст клиенту"))
                  }
                >
                  {copiedKey === "apk_msg" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {tr("Nusxa olish", "Копировать")}
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground whitespace-pre-line rounded-lg bg-background border border-border/60 p-2.5 leading-relaxed">
                {apkMessage}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={GITHUB_ANDROID_WORKFLOW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                GitHub Actions (.apk build)
              </a>
              <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                {tr("Yopish", "Закрыть")}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="windows" className="space-y-3.5 text-xs mt-0">
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-2.5">
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <Download className="h-4 w-4 text-primary" />
                {tr("To'g'ridan-to'g'ri yuklab olish (.exe)", "Прямая загрузка (.exe)")}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href={activeSetupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3 py-2 font-semibold hover:bg-primary/90 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  {tr("Setup (.exe) yuklash", "Скачать Setup (.exe)")}
                </a>
                <a
                  href={DEFAULT_PORTABLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-foreground px-3 py-2 font-semibold hover:bg-muted transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  {tr("Portable (.exe) yuklash", "Скачать Portable (.exe)")}
                </a>
              </div>
              <div className="space-y-1 pt-1">
                <Label className="text-[11px] text-muted-foreground">
                  {tr(
                    "Shaxsiy Setup havolasi (ixtiyoriy):",
                    "Своя ссылка на Setup (необязательно):",
                  )}
                </Label>
                <Input
                  value={customExeUrl}
                  onChange={(e) => handleCustomExeUrlChange(e.target.value)}
                  placeholder={DEFAULT_SETUP_URL}
                  className="h-8 text-xs bg-background font-mono"
                />
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-1.5">
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <MonitorDown className="h-4 w-4 text-emerald-500" />
                {tr(
                  "Desktop xususiyatlari va lokal fayllar",
                  "Особенности Desktop и локальные файлы",
                )}
              </div>
              <ul className="space-y-1 text-muted-foreground list-disc pl-4">
                <li>
                  {tr(
                    "Bosh sahifasiz to'g'ridan-to'g'ri",
                    "Без главной страницы сразу открывается окно",
                  )}{" "}
                  <span className="font-mono text-foreground">/login</span>{" "}
                  {tr("oynasidan ochiladi.", ".")}
                </li>
                <li>
                  {tr(
                    "Yangilanishlar sayt bilan birga avtomatik keladi.",
                    "Обновления приходят автоматически вместе с сайтом.",
                  )}
                </li>
                <li className="flex items-start gap-1">
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" />
                  <span>
                    {tr("Lokal papka:", "Локальная папка:")}{" "}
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
                  {tr(
                    "Mijozga Telegramdan yuborish uchun matn (.exe):",
                    "Текст для отправки клиенту в Telegram (.exe):",
                  )}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs gap-1"
                  onClick={() =>
                    copyText("exe_msg", exeMessage, tr("Mijoz matni", "Текст клиенту"))
                  }
                >
                  {copiedKey === "exe_msg" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {tr("Nusxa olish", "Копировать")}
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground whitespace-pre-line rounded-lg bg-background border border-border/60 p-2.5 leading-relaxed">
                {exeMessage}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={GITHUB_DESKTOP_WORKFLOW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                GitHub Actions (.exe build)
              </a>
              <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                {tr("Yopish", "Закрыть")}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
