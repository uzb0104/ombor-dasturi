import { Languages } from "lucide-react";
import { useLang, LANG_LABELS, UI_LANGS, type Lang } from "@/lib/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

export function LangSwitcher() {
  const { lang, setLang } = useLang();
  const current = lang === "uz_cyr" ? "uz" : lang;

  return (
    <Select value={current} onValueChange={(v) => setLang(v as Lang)}>
      <SelectTrigger className="h-8 sm:h-9 w-auto gap-1 px-2 shrink-0" aria-label="Til">
        <Languages className="h-4 w-4 shrink-0" />
        <em className="not-italic hidden sm:inline text-xs">
          {LANG_LABELS[current as keyof typeof LANG_LABELS]}
        </em>
      </SelectTrigger>
      <SelectContent align="end">
        {UI_LANGS.map((l) => (
          <SelectItem key={l} value={l}>
            {LANG_LABELS[l]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
