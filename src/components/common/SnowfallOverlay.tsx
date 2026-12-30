import { useEffect, useRef } from "react";
import { useStore } from "@/lib/store";

interface SnowflakeParticle {
  x: number;
  y: number;
  r: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  crystal: boolean;
}

/**
 * Lightweight, non-interactive seasonal snowfall overlay rendered on a single canvas.
 * Pauses automatically on hidden tabs and respects prefers-reduced-motion.
 */
export function SnowfallOverlay() {
  const snowEnabled = useStore((s) => s.snowEnabled);
  const theme = useStore((s) => s.theme);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!snowEnabled || typeof window === "undefined") return;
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

    const makeParticles = (w: number, h: number): SnowflakeParticle[] => {
      const count = w < 640 ? 22 : 36;
      return Array.from({ length: count }, (_, idx) => {
        const large = idx % 5 === 0;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: large ? 2.4 + Math.random() * 1.4 : 1.1 + Math.random() * 1.4,
          speedY: 0.35 + Math.random() * 0.65,
          swayAmp: 0.25 + Math.random() * 0.45,
          swayFreq: 0.008 + Math.random() * 0.012,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.28 + Math.random() * 0.36,
          crystal: large,
        };
      });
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

    const drawCrystal = (x: number, y: number, r: number, strokeStyle: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = strokeStyle;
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

    const frameLoop = () => {
      if (!paused) {
        tick += 1;
        ctx.clearRect(0, 0, width, height);
        const isDark = theme === "dark" || document.documentElement.classList.contains("dark");

        for (const p of particles) {
          p.y += p.speedY;
          p.x += Math.sin(tick * p.swayFreq + p.phase) * p.swayAmp;

          if (p.y > height + 10) {
            p.y = -10;
            p.x = Math.random() * width;
          }
          if (p.x > width + 10) p.x = -10;
          if (p.x < -10) p.x = width + 10;

          const color = isDark
            ? `rgba(226, 240, 255, ${p.alpha})`
            : `rgba(59, 130, 246, ${p.alpha * 0.9})`;

          if (p.crystal) {
            drawCrystal(p.x, p.y, p.r * 1.45, color);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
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
  }, [snowEnabled, theme]);

  if (!snowEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 select-none"
    />
  );
}
