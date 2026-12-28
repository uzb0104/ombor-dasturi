import { useId } from "react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

/**
 * AvtoStock vector emblem (logotip rasmi): electric-blue rounded badge with lightning mark.
 */
export function BrandMark({ className }: BrandMarkProps) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("h-9 w-9 shrink-0 drop-shadow-xs", className)}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill={`url(#${gradId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="42.5"
        height="42.5"
        rx="11.25"
        stroke="#FFFFFF"
        strokeOpacity="0.2"
        strokeWidth="1.5"
      />
      <path
        d="M27.5 10.5L15 25.5H23.2L20.5 37.5L33 22.5H24.8L27.5 10.5Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 16.5H17.5M30.5 31.5H36.5"
        stroke="#93C5FD"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface BrandLogoProps {
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  subtitleClassName?: string;
}

const SIZE_STYLES = {
  sm: { mark: "h-8 w-8 sm:h-9 sm:w-9", title: "text-[15px] sm:text-base", sub: "text-[10px]" },
  md: { mark: "h-10 w-10", title: "text-lg", sub: "text-[11px]" },
  lg: { mark: "h-11 w-11", title: "text-xl", sub: "text-xs" },
} as const;

export function BrandLogo({ subtitle, size = "sm", className, subtitleClassName }: BrandLogoProps) {
  const s = SIZE_STYLES[size];
  return (
    <div className={cn("flex items-center gap-2 sm:gap-2.5 min-w-0 max-w-full", className)}>
      <BrandMark className={s.mark} />
      <div className="min-w-0">
        <div className={cn("font-bold tracking-tight leading-tight truncate", s.title)}>
          Avto<span className="text-primary">Stock</span>
        </div>
        {subtitle && (
          <div
            className={cn("uppercase tracking-wider opacity-70 truncate", s.sub, subtitleClassName)}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
