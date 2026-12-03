"use client";

import { useEffect, useRef } from "react";

interface Particula {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  a: number;
  fase: number;
  color: string;
  burbuja: boolean;
}

const COLORES = ["13,122,114", "20,184,166", "16,185,129", "45,212,191"];

// Partículas verdes suaves que flotan hacia arriba y se conectan entre sí.
export function SidebarParticles() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let particulas: Particula[] = [];
    let raf = 0;

    const crear = (i = 0): Particula => {
      const burbuja = i % 9 === 0;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: burbuja ? 7 + Math.random() * 9 : 1 + Math.random() * 2.6,
        vx: (Math.random() - 0.5) * 0.14,
        vy: burbuja ? -(0.06 + Math.random() * 0.12) : -(0.12 + Math.random() * 0.32),
        a: burbuja ? 0.35 : 0.25 + Math.random() * 0.45,
        fase: Math.random() * Math.PI * 2,
        color: COLORES[Math.floor(Math.random() * COLORES.length)],
        burbuja,
      };
    };

    const ajustar = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cantidad = Math.max(24, Math.round((w * h) / 9000));
      particulas = Array.from({ length: cantidad }, (_, i) => crear(i));
    };

    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(canvas);

    const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const dibujar = (t: number) => {
      ctx.clearRect(0, 0, w, h);

      // Líneas tenues entre partículas cercanas
      for (let i = 0; i < particulas.length; i++) {
        for (let j = i + 1; j < particulas.length; j++) {
          const dx = particulas[i].x - particulas[j].x;
          const dy = particulas[i].y - particulas[j].y;
          const d = Math.hypot(dx, dy);
          if (d < 70) {
            ctx.strokeStyle = `rgba(13,122,114,${(1 - d / 70) * 0.14})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(particulas[i].x, particulas[i].y);
            ctx.lineTo(particulas[j].x, particulas[j].y);
            ctx.stroke();
          }
        }
      }

      for (const p of particulas) {
        if (!reducir) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -20) {
            p.y = h + 20;
            p.x = Math.random() * w;
          }
          if (p.x < -6) p.x = w + 6;
          if (p.x > w + 6) p.x = -6;
        }
        const brillo = 0.65 + 0.35 * Math.sin(t / 900 + p.fase);
        const alpha = p.a * brillo;
        if (p.burbuja) {
          // burbuja translúcida con borde y reflejo
          ctx.fillStyle = `rgba(${p.color},${alpha * 0.14})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(${p.color},${alpha * 0.45})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = `rgba(255,255,255,${alpha * 0.8})`;
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        // halo suave
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        g.addColorStop(0, `rgba(${p.color},${alpha * 0.55})`);
        g.addColorStop(1, `rgba(${p.color},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
        ctx.fill();
        // núcleo
        ctx.fillStyle = `rgba(${p.color},${Math.min(alpha + 0.2, 0.9)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(dibujar);
    };
    raf = requestAnimationFrame(dibujar);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
