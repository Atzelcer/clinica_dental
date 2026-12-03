"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// Secuencia: entreCarga -> foto -> entreCarga -> foto ... (intermediario siempre entreCarga)
const SECUENCIA = [
  { src: "/login-bg/entreCarga.jpg", alt: "Alba Dental" },
  { src: "/login-bg/foto-1.jpg", alt: "Odontóloga atendiendo a una paciente" },
  { src: "/login-bg/entreCarga.jpg", alt: "Alba Dental" },
  { src: "/login-bg/foto-2.jpg", alt: "Equipo odontológico de Alba Dental" },
  { src: "/login-bg/entreCarga.jpg", alt: "Alba Dental" },
  { src: "/login-bg/foto-3.jpg", alt: "Odontólogo atendiendo a una paciente" },
];

// Partículas flotantes (puntos teal/turquesa que suben y brillan).
function ParticleCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = (canvas.width = canvas.offsetWidth);
    let h = (canvas.height = canvas.offsetHeight);

    type P = {
      x: number;
      y: number;
      r: number;
      vy: number;
      vx: number;
      a: number;
      tw: number;
      c: string;
    };
    const colores = ["#0D7A72", "#14B8A6", "#5EEAD4", "#ffffff", "#99F6E4"];
    const parts: P[] = Array.from({ length: 80 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1 + Math.random() * 3.2,
      vy: 0.15 + Math.random() * 0.5,
      vx: (Math.random() - 0.5) * 0.25,
      a: 0.25 + Math.random() * 0.55,
      tw: 0.5 + Math.random() * 1.5,
      c: colores[Math.floor(Math.random() * colores.length)],
    }));

    const onResize = () => {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
    };
    window.addEventListener("resize", onResize);

    const tick = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t / 1600 + p.tw * 4) * 0.15;
        if (p.y < -8) {
          p.y = h + 8;
          p.x = Math.random() * w;
        }
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;
        const brillo = p.a * (0.7 + 0.3 * Math.sin(t / 500 + p.tw * 9));
        ctx.globalAlpha = brillo;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        // Brillo en cruz (destello) para las más grandes
        if (p.r > 2.6) {
          ctx.globalAlpha = brillo * 0.55;
          ctx.strokeStyle = p.c;
          ctx.lineWidth = 1;
          const s = p.r * 3;
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y);
          ctx.lineTo(p.x + s, p.y);
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x, p.y + s);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
      aria-hidden
    />
  );
}

// Fondo a pantalla completa con desvanecimiento entre imágenes (sin filtros ni velos).
export function LoginBackground({ className }: { className?: string }) {
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndice((i) => (i + 1) % SECUENCIA.length);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={cn("fixed inset-0 overflow-hidden bg-[#E6FAF6]", className)}>
      {SECUENCIA.map((img, i) => (
        <img
          key={`${img.src}-${i}`}
          src={img.src}
          alt={img.alt}
          decoding="async"
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-[1600ms] ease-in-out",
            i === indice ? "opacity-100" : "opacity-0"
          )}
        />
      ))}

      {/* Partículas flotantes sobre las imágenes */}
      <ParticleCanvas />

      {/* Indicadores de la secuencia */}
      <div className="absolute bottom-5 left-1/2 z-[2] flex -translate-x-1/2 items-center gap-2">
        {SECUENCIA.map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 rounded-full transition-all duration-700",
              i === indice
                ? "w-8 bg-[#0D7A72]"
                : "w-2 bg-white/80 ring-1 ring-[#0D7A72]/30"
            )}
          />
        ))}
      </div>
    </div>
  );
}
