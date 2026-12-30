import { useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { ExternalLink, X } from "lucide-react";
import { apiGetPlatformContact } from "@/lib/api";
import {
  isPublicShowcasePath,
  sanitizePublicTickerLink,
  SPEED_OPTIONS,
  TONE_OPTIONS,
} from "@/lib/holiday-presets";
import { DEFAULT_HOLIDAY_CONFIG } from "@/lib/platform-contact";
import { useLocale } from "@/lib/i18n";
import type { PlatformHolidayConfig } from "@/lib/types";

interface MarqueeStripProps {
  config: PlatformHolidayConfig;
  text: string;
  onDismiss?: () => void;
  preview?: boolean;
}

export function FestiveTickerStrip({
  config,
  text,
  onDismiss,
  preview = false,
}: MarqueeStripProps) {
  const tone = TONE_OPTIONS.find((t) => t.value === config.tickerTone) ?? TONE_OPTIONS[0];
  const speed = SPEED_OPTIONS.find((s) => s.value === config.tickerSpeed) ?? SPEED_OPTIONS[1];
  const safeLink = sanitizePublicTickerLink(config.tickerLink);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!safeLink || preview) {
      if (preview) e.preventDefault();
      return;
    }
    if (safeLink.startsWith("#")) {
      const target = document.getElementById(safeLink.slice(1));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const segment = (
    <span className="inline-flex items-center gap-2.5 px-6 text-xs sm:text-[13px] font-medium whitespace-nowrap">
      {config.tickerBadge && (
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${tone.badgeClass}`}
        >
          {config.tickerSticker && <span>{config.tickerSticker}</span>}
          <span>{config.tickerBadge}</span>
        </span>
      )}
      {!config.tickerBadge && config.tickerSticker && (
        <span className="text-sm leading-none">{config.tickerSticker}</span>
      )}
      <span>{text}</span>
      {safeLink && <ExternalLink className="h-3 w-3 opacity-75 shrink-0" />}
      <span className="opacity-40 px-2">✦</span>
    </span>
  );

  return (
    <div
      className={`avto-marquee-root relative w-full overflow-hidden border-b select-none ${tone.barClass}`}
      style={{ "--avto-marquee-duration": `${speed.durationSec}s` } as CSSProperties}
    >
      <div className="relative flex items-center py-1.5 pr-8">
        {safeLink ? (
          <a
            href={safeLink}
            target={safeLink.startsWith("http") ? "_blank" : undefined}
            rel={safeLink.startsWith("http") ? "noopener noreferrer" : undefined}
            onClick={handleLinkClick}
            className="block w-full overflow-hidden hover:opacity-95 transition-opacity"
          >
            <div className="avto-marquee-track">
              <div className="flex items-center">
                {segment}
                {segment}
                {segment}
              </div>
              <div className="flex items-center" aria-hidden="true">
                {segment}
                {segment}
                {segment}
              </div>
            </div>
          </a>
        ) : (
          <div className="w-full overflow-hidden">
            <div className="avto-marquee-track">
              <div className="flex items-center">
                {segment}
                {segment}
                {segment}
              </div>
              <div className="flex items-center" aria-hidden="true">
                {segment}
                {segment}
                {segment}
              </div>
            </div>
          </div>
        )}

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Yopish"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 opacity-70 hover:opacity-100 transition cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Top platform announcement / Uzbek holiday marquee banner configured dynamically by SuperAdmin.
 */
export function FestiveTickerBanner() {
  const { isRu } = useLocale();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [dismissedSig, setDismissedSig] = useState<string>("");

  const { data } = useQuery({
    queryKey: ["platform-contact-public"],
    queryFn: apiGetPlatformContact,
    staleTime: 60_000,
    retry: 1,
  });

  const cfg: PlatformHolidayConfig = {
    ...DEFAULT_HOLIDAY_CONFIG,
    ...(data?.holidayConfig || {}),
  };

  if (!cfg.tickerEnabled) return null;
  if (cfg.scope === "public" && !isPublicShowcasePath(pathname)) return null;

  const text = (
    isRu ? cfg.tickerTextRu || cfg.tickerTextUz : cfg.tickerTextUz || cfg.tickerTextRu
  ).trim();
  if (!text) return null;

  const sig = `${cfg.tickerBadge}|${text}`;
  if (dismissedSig === sig) return null;

  return <FestiveTickerStrip config={cfg} text={text} onDismiss={() => setDismissedSig(sig)} />;
}
