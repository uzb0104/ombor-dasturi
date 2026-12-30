import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { apiGetPlatformContact } from "@/lib/api";
import { isPublicShowcasePath } from "@/lib/holiday-presets";
import { DEFAULT_HOLIDAY_CONFIG } from "@/lib/platform-contact";
import { useStore } from "@/lib/store";
import type { FestiveEffectType } from "@/lib/types";

interface Particle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
  colorIdx: number;
  variant: boolean;
}

const CONFETTI_COLORS = ["#F59E0B", "#10B981", "#38BDF8", "#F43F5E", "#A855F7"];
const PETAL_COLORS_DARK = ["rgba(251, 207, 232, ", "rgba(249, 168, 212, ", "rgba(255, 241, 242, "];
const PETAL_COLORS_LIGHT = ["rgba(244, 114, 182, ", "rgba(236, 72, 153, ", "rgba(251, 113, 133, "];

/**
 * Lightweight, non-interactive seasonal particle overlay (snow, spring petals, confetti, stars, hearts)
 * driven dynamically by SuperAdmin holiday settings and user toggle.
 */
export function SnowfallOverlay() {
  const snowEnabled = useStore((s) => s.snowEnabled);
  const theme = useStore((s) => s.theme);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { data } = useQuery({
    queryKey: ["platform-contact-public"],
    queryFn: apiGetPlatformContact,
    staleTime: 60_000,
    retry: 1,
  });

  const holiday = {
    ...DEFAULT_HOLIDAY_CONFIG,
    ...(data?.holidayConfig || {}),
  };

  const isPublic = isPublicShowcasePath(pathname);
  const allowedOnRoute = holiday.scope === "all" || isPublic;
  const effect: FestiveEffectType = holiday.effect || "snow";
  const shouldRender = effect !== "none" && allowedOnRoute && (isPublic || snowEnabled);

  useEffect(() => {
    if (!shouldRender || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animId = 0;
    let paused = document.hidden;

    const makeParticles = (w: number, h: number): Particle[] => {
      const baseCount = w < 640 ? 20 : 34;
      const count = holiday.effectDensity === "medium" ? Math.round(baseCount * 1.45) : baseCount;
      return Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        size: idx % 4 === 0 ? 3.2 + Math.random() * 1.6 : 1.5 + Math.random() * 1.6,
        speedY: 0.35 + Math.random() * 0.65,
        swayAmp: 0.25 + Math.random() * 0.5,
        swayFreq: 0.008 + Math.random() * 0.012,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.03,
        alpha: 0.3 + Math.random() * 0.38,
        colorIdx: idx % CONFETTI_COLORS.length,
        variant: idx % 4 === 0,
      }));
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    let particles = makeParticles(width, height);
    let tick = 0;

    const drawSnowCrystal = (x: number, y: number, r: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const angle = (Math.PI / 3) * i;
        const dx = Math.cos(angle) * r;
        const dy = Math.sin(angle) * r;
        ctx.beginPath();
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawPetal = (p: Particle, isDark: boolean) => {
      const palette = isDark ? PETAL_COLORS_DARK : PETAL_COLORS_LIGHT;
      const fill = `${palette[p.colorIdx % palette.length]}${p.alpha})`;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawConfetti = (p: Particle) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha * 0.9;
      ctx.fillStyle = CONFETTI_COLORS[p.colorIdx];
      const flutter = 0.45 + 0.55 * Math.abs(Math.sin(p.rot * 2));
      ctx.fillRect(-p.size * 1.1, -p.size * 0.5 * flutter, p.size * 2.2, p.size * flutter);
      ctx.restore();
    };

    const drawSparkleStar = (p: Particle, isDark: boolean) => {
      const twinkle = p.alpha * (0.6 + 0.4 * Math.sin(tick * 0.06 + p.phase));
      const color = isDark ? `rgba(253, 224, 71, ${twinkle})` : `rgba(217, 119, 6, ${twinkle})`;
      const arm = p.size * 1.65;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * 0.35);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -arm);
      ctx.quadraticCurveTo(0, 0, arm, 0);
      ctx.quadraticCurveTo(0, 0, 0, arm);
      ctx.quadraticCurveTo(0, 0, -arm, 0);
      ctx.quadraticCurveTo(0, 0, 0, -arm);
      ctx.fill();
      ctx.restore();
    };

    const drawHeart = (p: Particle, isDark: boolean) => {
      const color = isDark
        ? `rgba(251, 113, 133, ${p.alpha})`
        : `rgba(225, 29, 72, ${p.alpha * 0.85})`;
      const s = p.size * 1.2;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * 0.25);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(-s, -s * 0.45, -s * 1.35, s * 0.65, 0, s * 1.45);
      ctx.bezierCurveTo(s * 1.35, s * 0.65, s, -s * 0.45, 0, s * 0.35);
      ctx.fill();
      ctx.restore();
    };

    const frameLoop = () => {
      if (!paused) {
        tick += 1;
        ctx.clearRect(0, 0, width, height);
        const isDark = theme === "dark" || document.documentElement.classList.contains("dark");

        for (const p of particles) {
          p.y += p.speedY;
          p.x += Math.sin(tick * p.swayFreq + p.phase) * p.swayAmp;
          p.rot += p.rotSpeed;

          if (p.y > height + 14) {
            p.y = -14;
            p.x = Math.random() * width;
          }
          if (p.x > width + 14) p.x = -14;
          if (p.x < -14) p.x = width + 14;

          if (effect === "petals") {
            drawPetal(p, isDark);
          } else if (effect === "confetti") {
            drawConfetti(p);
          } else if (effect === "stars") {
            drawSparkleStar(p, isDark);
          } else if (effect === "hearts") {
            drawHeart(p, isDark);
          } else {
            const color = isDark
              ? `rgba(226, 240, 255, ${p.alpha})`
              : `rgba(59, 130, 246, ${p.alpha * 0.9})`;
            if (p.variant) {
              drawSnowCrystal(p.x, p.y, p.size * 1.35, color);
            } else {
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * 0.72, 0, Math.PI * 2);
              ctx.fillStyle = color;
              ctx.fill();
            }
          }
        }
      }
      animId = window.requestAnimationFrame(frameLoop);
    };

    const handleResize = () => {
      const prevW = width;
      resize();
      if (Math.abs(width - prevW) > 120) {
        particles = makeParticles(width, height);
      }
    };

    const handleVisibility = () => {
      paused = document.hidden;
    };

    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVisibility);
    animId = window.requestAnimationFrame(frameLoop);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [shouldRender, effect, holiday.effectDensity, theme]);

  if (!shouldRender) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 select-none"
    />
  );
}
