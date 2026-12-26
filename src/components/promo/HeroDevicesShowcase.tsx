import { useState, type MouseEvent } from "react";
import { Cloud, Laptop, Printer, ScanBarcode, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/lib/i18n";

type DeviceId = "laptop" | "mobile" | "printer" | "scanner";

interface DeviceMeta {
  id: DeviceId;
  labelUz: string;
  labelRu: string;
  descUz: string;
  descRu: string;
  tone: "gold" | "blue";
  hotspot: { left: string; top: string; width: string; height: string };
  anchor: { x: number; y: number };
  path: string;
  tagPos: { left: string; top: string };
  icon: typeof Laptop;
}

const DEVICES: readonly DeviceMeta[] = [
  {
    id: "laptop",
    labelUz: "Kompyuter",
    labelRu: "Ноутбук",
    descUz: "Katta kassa & tahlil",
    descRu: "Касса и аналитика",
    tone: "gold",
    hotspot: { left: "6%", top: "27%", width: "42%", height: "49%" },
    anchor: { x: 245, y: 188 },
    path: "M 245 188 C 245 128, 330 112, 372 95",
    tagPos: { left: "26%", top: "25%" },
    icon: Laptop,
  },
  {
    id: "mobile",
    labelUz: "Telefon",
    labelRu: "Телефон",
    descUz: "24/7 mobil nazorat",
    descRu: "24/7 с телефона",
    tone: "blue",
    hotspot: { left: "48%", top: "42%", width: "16%", height: "35%" },
    anchor: { x: 452, y: 266 },
    path: "M 452 266 C 454 180, 428 135, 412 97",
    tagPos: { left: "56%", top: "38%" },
    icon: Smartphone,
  },
  {
    id: "printer",
    labelUz: "Xprinter",
    labelRu: "Xprinter",
    descUz: "80mm QR chek",
    descRu: "Чек 80мм с QR",
    tone: "gold",
    hotspot: { left: "64%", top: "40%", width: "23%", height: "32%" },
    anchor: { x: 604, y: 256 },
    path: "M 604 256 C 598 175, 510 120, 434 95",
    tagPos: { left: "75%", top: "36%" },
    icon: Printer,
  },
  {
    id: "scanner",
    labelUz: "Skaner",
    labelRu: "Сканер",
    descUz: "2 soniyada qidiruv",
    descRu: "Поиск за 2 сек",
    tone: "blue",
    hotspot: { left: "78%", top: "61%", width: "20%", height: "25%" },
    anchor: { x: 696, y: 376 },
    path: "M 696 376 C 722 250, 625 125, 446 92",
    tagPos: { left: "76%", top: "55%" },
    icon: ScanBarcode,
  },
] as const;

export function HeroDevicesShowcase() {
  const { tr } = useLocale();
  const [activeDevice, setActiveDevice] = useState<DeviceId | null>(null);
  const [cloudHovered, setCloudHovered] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0, glowX: 50, glowY: 35 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      x: Number(((0.5 - ny) * 7).toFixed(2)),
      y: Number(((nx - 0.5) * 8).toFixed(2)),
      glowX: Math.round(nx * 100),
      glowY: Math.round(ny * 100),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0, glowX: 50, glowY: 35 });
    setActiveDevice(null);
    setCloudHovered(false);
  };

  const isHighlighted = (id: DeviceId) => cloudHovered || activeDevice === id;

  return (
    <div
      className="min-w-0 [perspective:1200px]"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className="rounded-2xl border border-border/80 bg-slate-950 shadow-2xl overflow-hidden transition-transform duration-300 ease-out will-change-transform"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        <div className="relative select-none overflow-hidden aspect-[4/3] bg-slate-950">
          <img
            src="/hero-devices.jpg"
            alt={tr(
              "AvtoStock — noutbuk, telefon, Xprinter chek printeri va shtrix-kod skaner",
              "AvtoStock — ноутбук, телефон, принтер чеков Xprinter и сканер штрих-кодов",
            )}
            className="w-full h-full block object-cover"
            loading="eager"
            draggable={false}
          />

          {/* Subtle interactive 3D ambient sheen following cursor */}
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle 220px at ${tilt.glowX}% ${tilt.glowY}%, rgba(56, 189, 248, 0.14), transparent 72%)`,
            }}
          />

          {/* Animated SVG Yellow/Blue Cloud Connection Beams */}
          <svg
            viewBox="0 0 800 600"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <filter id="hero-glow-gold" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="hero-glow-blue" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {DEVICES.map((dev) => {
              const lit = isHighlighted(dev.id);
              const dimmed = Boolean(activeDevice && !lit);
              const isBlue = dev.tone === "blue";

              const outerGlowColor = !lit
                ? "rgba(250, 204, 21, 0.25)"
                : isBlue
                  ? "#1d4ed8"
                  : "#d97706";
              const coreColor = !lit ? "rgba(250, 204, 21, 0.72)" : isBlue ? "#38bdf8" : "#fde047";
              const dotColor = !lit ? "#fde047" : isBlue ? "#60a5fa" : "#facc15";

              return (
                <g
                  key={dev.id}
                  style={{
                    opacity: dimmed ? 0.28 : 1,
                    transition: "opacity 220ms ease",
                  }}
                >
                  {/* Soft deep base glow line */}
                  <path
                    d={dev.path}
                    fill="none"
                    stroke={outerGlowColor}
                    strokeWidth={lit ? 7 : 3}
                    strokeLinecap="round"
                    filter={
                      lit ? (isBlue ? "url(#hero-glow-blue)" : "url(#hero-glow-gold)") : undefined
                    }
                  />
                  {/* Flowing animated beam */}
                  <path
                    d={dev.path}
                    fill="none"
                    stroke={coreColor}
                    strokeWidth={lit ? 3.2 : 1.9}
                    strokeDasharray={lit ? "10 6" : "6 8"}
                    strokeLinecap="round"
                    className={lit ? "animate-cloud-flow-fast" : "animate-cloud-flow"}
                  />
                  {/* Animated energy packet traveling from device to cloud */}
                  <circle r={lit ? 4.5 : 2.6} fill={dotColor}>
                    <animateMotion
                      dur={lit ? "1.1s" : "2.6s"}
                      repeatCount="indefinite"
                      path={dev.path}
                    />
                  </circle>
                  {/* Device endpoint glowing node */}
                  <circle
                    cx={dev.anchor.x}
                    cy={dev.anchor.y}
                    r={lit ? 9 : 4.5}
                    fill={outerGlowColor}
                    opacity={lit ? 0.45 : 0.35}
                  />
                  <circle
                    cx={dev.anchor.x}
                    cy={dev.anchor.y}
                    r={lit ? 4.5 : 2.5}
                    fill={coreColor}
                  />
                </g>
              );
            })}
          </svg>

          {/* Top 3D Cloud Hub Badge: Bulutli tizim • 24/7 */}
          <button
            type="button"
            onMouseEnter={() => setCloudHovered(true)}
            onMouseLeave={() => setCloudHovered(false)}
            onClick={() => setCloudHovered((v) => !v)}
            style={{ left: "50%", top: "12.5%" }}
            className={`animate-cloud-float absolute z-20 inline-flex items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-xs font-bold backdrop-blur-md transition-all duration-200 cursor-pointer ${
              cloudHovered
                ? "border-amber-300 bg-slate-900/95 text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.55)] scale-105"
                : "border-amber-400/50 bg-slate-900/85 text-slate-100 shadow-[0_6px_24px_rgba(0,0,0,0.55)] hover:border-amber-300"
            }`}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400" />
            </span>
            <Cloud className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="whitespace-nowrap">
              {tr("Bulutli tizim • 24/7", "Облачная система • 24/7")}
            </span>
          </button>

          {/* Interactive Device Hotspots + Hover Floating Callout */}
          {DEVICES.map((dev) => {
            const lit = activeDevice === dev.id;
            const Icon = dev.icon;
            const isBlue = dev.tone === "blue";
            return (
              <div key={dev.id}>
                <button
                  type="button"
                  aria-label={tr(dev.labelUz, dev.labelRu)}
                  onMouseEnter={() => setActiveDevice(dev.id)}
                  onMouseLeave={() => setActiveDevice((cur) => (cur === dev.id ? null : cur))}
                  onFocus={() => setActiveDevice(dev.id)}
                  onBlur={() => setActiveDevice((cur) => (cur === dev.id ? null : cur))}
                  onClick={() => setActiveDevice((cur) => (cur === dev.id ? null : dev.id))}
                  style={dev.hotspot}
                  className="absolute z-10 rounded-xl cursor-pointer focus:outline-none"
                />
                <div
                  style={{
                    left: dev.tagPos.left,
                    top: dev.tagPos.top,
                    transform: `translate(-50%, -50%) translateY(${lit ? "-4px" : "2px"})`,
                  }}
                  className={`pointer-events-none absolute z-20 inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-1.5 py-0.5 sm:px-2 sm:py-1 text-[9px] sm:text-[10px] font-semibold backdrop-blur-md transition-all duration-200 ${
                    lit
                      ? isBlue
                        ? "opacity-100 scale-100 border-sky-400/70 bg-blue-950/90 text-sky-100 shadow-[0_0_16px_rgba(37,99,235,0.6)]"
                        : "opacity-100 scale-100 border-amber-400/70 bg-amber-950/90 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.55)]"
                      : "opacity-0 scale-95 border-transparent"
                  }`}
                >
                  <Icon
                    className={`h-3 w-3 shrink-0 ${isBlue ? "text-sky-300" : "text-amber-300"}`}
                  />
                  <span className="whitespace-nowrap">{tr(dev.descUz, dev.descRu)}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Interactive Device Chips */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 border-t border-white/10 bg-slate-900/95 px-2.5 sm:px-3 py-2.5 text-xs text-slate-200">
          <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1 sm:gap-1.5">
            {DEVICES.map((dev) => {
              const Icon = dev.icon;
              const lit = isHighlighted(dev.id);
              const isBlue = dev.tone === "blue";
              return (
                <button
                  key={dev.id}
                  type="button"
                  onMouseEnter={() => setActiveDevice(dev.id)}
                  onMouseLeave={() => setActiveDevice((cur) => (cur === dev.id ? null : cur))}
                  onClick={() => setActiveDevice((cur) => (cur === dev.id ? null : dev.id))}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 sm:px-2 sm:py-1 text-[10px] sm:text-[11px] font-medium transition cursor-pointer ${
                    lit
                      ? isBlue
                        ? "border-sky-400/70 bg-blue-600/25 text-sky-200"
                        : "border-amber-400/70 bg-amber-500/25 text-amber-200"
                      : "border-white/10 bg-white/5 text-slate-300 hover:border-amber-400/40"
                  }`}
                >
                  <Icon
                    className={`h-3 w-3 shrink-0 ${
                      lit ? (isBlue ? "text-sky-300" : "text-amber-300") : "text-amber-400/80"
                    }`}
                  />
                  <span className="truncate">{tr(dev.labelUz, dev.labelRu)}</span>
                </button>
              );
            })}
          </div>
          <Badge className="self-center sm:self-auto bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] sm:text-[11px] shrink-0">
            {tr("24/7 Jonli sinxron", "24/7 Онлайн")}
          </Badge>
        </div>
      </div>
    </div>
  );
}
