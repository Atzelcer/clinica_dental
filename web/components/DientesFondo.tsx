// Fondo decorativo de dientes y destellos para tarjetas con degradado verde.
const DIENTE =
  "M50 14C40 6 18 6 14 28C11 44 22 56 26 76C29 92 31 112 40 112C47 112 46 88 50 88C54 88 53 112 60 112C69 112 71 92 74 76C78 56 89 44 86 28C82 6 60 6 50 14Z";

interface Item {
  left?: string;
  right?: string;
  top?: string;
  bottom?: string;
  size: number;
  rot: number;
  op: number;
  relleno?: boolean;
  delay?: number;
}

const DIENTES: Item[] = [
  // grandes, parcialmente recortados
  { right: "9%", top: "-34%", size: 190, rot: 14, op: 0.13, relleno: true },
  { right: "-3%", bottom: "-58%", size: 170, rot: -20, op: 0.1, relleno: true, delay: 1.2 },
  { left: "36%", bottom: "-46%", size: 120, rot: 24, op: 0.08, relleno: true, delay: 0.6 },
  // pequeños con contorno
  { right: "30%", top: "14%", size: 26, rot: -14, op: 0.3, delay: 0.3 },
  { right: "46%", bottom: "12%", size: 20, rot: 18, op: 0.26, delay: 1.5 },
  { left: "45%", top: "10%", size: 16, rot: 8, op: 0.22, delay: 0.9 },
  { right: "21%", bottom: "10%", size: 18, rot: -26, op: 0.28, delay: 2 },
  { left: "27%", top: "58%", size: 14, rot: 20, op: 0.2, delay: 1.1 },
];

const DESTELLOS = [
  { right: "36%", top: "26%", s: 10, d: 0 },
  { right: "14%", top: "18%", s: 8, d: 0.8 },
  { left: "40%", bottom: "20%", s: 9, d: 1.4 },
  { right: "52%", top: "12%", s: 6, d: 2 },
  { right: "6%", bottom: "26%", s: 7, d: 0.4 },
];

export function DientesFondo() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* brillo suave */}
      <div className="absolute -right-10 -top-16 h-52 w-72 rounded-full bg-white/10 blur-3xl" />
      <div className="absolute -bottom-20 left-1/3 h-44 w-64 rounded-full bg-emerald-300/20 blur-3xl" />

      {DIENTES.map((d, i) => (
        <svg
          key={i}
          viewBox="0 0 100 120"
          width={d.size}
          height={d.size * 1.2}
          className="diente-flota absolute"
          style={
            {
              left: d.left,
              right: d.right,
              top: d.top,
              bottom: d.bottom,
              opacity: d.op,
              "--r": `${d.rot}deg`,
              animationDelay: `${d.delay ?? 0}s`,
            } as React.CSSProperties
          }
        >
          <path
            d={DIENTE}
            fill={d.relleno ? "white" : "none"}
            stroke="white"
            strokeWidth={d.relleno ? 0 : 5}
            strokeLinejoin="round"
          />
        </svg>
      ))}

      {DESTELLOS.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width={s.s * 1.6}
          height={s.s * 1.6}
          className="destello absolute text-white"
          style={{ left: s.left, right: s.right, top: s.top, bottom: s.bottom, animationDelay: `${s.d}s` }}
        >
          <path d="M12 0C12.8 7.2 16.8 11.2 24 12C16.8 12.8 12.8 16.8 12 24C11.2 16.8 7.2 12.8 0 12C7.2 11.2 11.2 7.2 12 0Z" fill="currentColor" />
        </svg>
      ))}
    </div>
  );
}
