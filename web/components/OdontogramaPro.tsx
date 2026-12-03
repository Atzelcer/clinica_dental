"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Eraser, Lock, Unlock, Trash2, CheckCircle2, AlertCircle, Box, Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Badge, Button } from "@/components/ui";
import { Odontograma2DArch } from "@/components/Odontograma2DArch";
import { cn } from "@/lib/utils";

const SingleTooth3D = dynamic(
  () => import("@/components/ToothViewer3D").then((m) => m.SingleTooth3D),
  { ssr: false }
);
const DentalArch3D = dynamic(
  () => import("@/components/ToothViewer3D").then((m) => m.DentalArch3D),
  { ssr: false }
);

export type ToothCondition =
  | "caries"
  | "restoration"
  | "crown"
  | "endo"
  | "implant"
  | "missing";

type Brush = ToothCondition | "erase";

export interface HallazgoFDI {
  pieza: string;
  superficie: "O" | "I" | "V" | "L" | "P" | "M" | "D";
  condicion: ToothCondition;
  hallazgo: string;
}

const CONDITION_META: Record<
  ToothCondition,
  { label: string; fill: string; outline: string }
> = {
  caries: { label: "Caries", fill: "#fecaca", outline: "#dc2626" },
  restoration: { label: "Restauración", fill: "#fde68a", outline: "#d97706" },
  crown: { label: "Corona", fill: "#ddd6fe", outline: "#7c3aed" },
  endo: { label: "Endodoncia", fill: "#fbcfe8", outline: "#db2777" },
  implant: { label: "Implante", fill: "#99f6e4", outline: "#0d9488" },
  missing: { label: "Ausente", fill: "#cbd5e1", outline: "#475569" },
};

const SUPERFICIES: { code: HallazgoFDI["superficie"]; label: string }[] = [
  { code: "O", label: "Oclusal (O)" },
  { code: "I", label: "Incisal (I)" },
  { code: "V", label: "Vestibular (V)" },
  { code: "L", label: "Lingual (L)" },
  { code: "P", label: "Palatina (P)" },
  { code: "M", label: "Mesial (M)" },
  { code: "D", label: "Distal (D)" },
];

const BRUSH_ORDER: ToothCondition[] = [
  "caries",
  "restoration",
  "crown",
  "endo",
  "implant",
  "missing",
];

export function OdontogramaPro({
  hallazgos,
  onChange,
  onGuardar,
  guardando = false,
  mensaje,
}: {
  hallazgos: HallazgoFDI[];
  onChange: (next: HallazgoFDI[]) => void;
  onGuardar?: () => void;
  guardando?: boolean;
  mensaje?: { ok: boolean; texto: string } | null;
}) {
  const [vista, setVista] = useState<"hibrido" | "arcada3d">("hibrido");
  const [filtroArcada, setFiltroArcada] = useState<"ambas" | "superior" | "inferior">("ambas");
  const [piezaActiva, setPiezaActiva] = useState<string>("16");
  const [brush, setBrush] = useState<Brush>("caries");
  const [superficie, setSuperficie] = useState<HallazgoFDI["superficie"]>("O");
  const [readOnly, setReadOnly] = useState(false);

  const counts = useMemo(() => {
    const out: Record<ToothCondition, number> = {
      caries: 0,
      restoration: 0,
      crown: 0,
      endo: 0,
      implant: 0,
      missing: 0,
    };
    for (const h of hallazgos) out[h.condicion]++;
    return out;
  }, [hallazgos]);

  function applyBrushToFdi(fdi: string) {
    setPiezaActiva(fdi);
    if (readOnly) return;
    const existing = hallazgos.find((h) => h.pieza === fdi);

    if (brush === "erase" || (existing && existing.condicion === brush)) {
      onChange(hallazgos.filter((h) => h.pieza !== fdi));
    } else {
      const rest = hallazgos.filter((h) => h.pieza !== fdi);
      onChange([
        ...rest,
        {
          pieza: fdi,
          superficie,
          condicion: brush,
          hallazgo: `${CONDITION_META[brush].label} (${superficie})`,
        },
      ]);
    }
  }

  const condicionPiezaActiva = hallazgos.find((h) => h.pieza === piezaActiva)?.condicion;

  return (
    <div className="grid min-h-0 flex-1 gap-3 overflow-hidden lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_380px]">
      <Card className="flex min-h-0 flex-col overflow-hidden">
        <CardHeader className="shrink-0 flex-wrap gap-2 py-2.5">
          <div className="flex items-center gap-2">
            <CardTitle>Odontograma Clínico</CardTitle>
            <Badge tone="teal">FDI · ISO 3950</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro de arcada (solo en vista 2D por partes) */}
            {vista === "hibrido" && (
              <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-50 p-0.5">
                {(
                  [
                    { id: "ambas", label: "Ambas" },
                    { id: "superior", label: "Superior" },
                    { id: "inferior", label: "Inferior" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFiltroArcada(opt.id)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all",
                      filtroArcada === opt.id
                        ? "bg-white text-[#0D7A72] shadow-2xs"
                        : "text-slate-500 hover:text-slate-900"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Pestañas 2D+Visor 3D vs Arcada 3D Completa */}
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setVista("hibrido")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all",
                  vista === "hibrido"
                    ? "bg-white text-[#0D7A72] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Layers className="h-3.5 w-3.5" />
                2D + Visor 3D
              </button>
              <button
                type="button"
                onClick={() => setVista("arcada3d")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all",
                  vista === "arcada3d"
                    ? "bg-[#0D7A72] text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Box className="h-3.5 w-3.5" />
                Arcada 3D (32)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReadOnly((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50"
            >
              {readOnly ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              {readOnly ? "Bloqueado" : "Editando"}
            </button>
          </div>
        </CardHeader>

        <CardContent className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3.5">
          {/* Pinceles + Superficies compactos */}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {BRUSH_ORDER.map((c) => {
              const meta = CONDITION_META[c];
              const active = brush === c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setBrush(c)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-all",
                    active ? "ring-2 ring-offset-1" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    readOnly && "cursor-not-allowed opacity-50"
                  )}
                  style={
                    active
                      ? {
                          borderColor: meta.outline,
                          backgroundColor: meta.fill,
                          color: meta.outline,
                        }
                      : undefined
                  }
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm border"
                    style={{ backgroundColor: meta.fill, borderColor: meta.outline }}
                  />
                  {meta.label}
                  {counts[c] > 0 && (
                    <span
                      className="rounded-full px-1.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: meta.outline }}
                    >
                      {counts[c]}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              disabled={readOnly}
              onClick={() => setBrush("erase")}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors",
                brush === "erase"
                  ? "border-slate-400 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                readOnly && "cursor-not-allowed opacity-50"
              )}
            >
              <Eraser className="h-3 w-3" />
              Borrar
            </button>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1 rounded-xl bg-slate-50 px-2 py-1">
            <span className="pr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Superficie:
            </span>
            {SUPERFICIES.map((s) => (
              <button
                key={s.code}
                type="button"
                disabled={readOnly}
                onClick={() => setSuperficie(s.code)}
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors",
                  superficie === s.code
                    ? "bg-[#0D7A72] text-white"
                    : "bg-white text-slate-600 hover:bg-teal-50 hover:text-teal-800"
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Vista 2D por partes (Superior / Inferior lado a lado) o Arcada 3D */}
          {vista === "hibrido" ? (
            <Odontograma2DArch
              filtroArcada={filtroArcada}
              hallazgos={hallazgos}
              piezaActiva={piezaActiva}
              readOnly={readOnly}
              onSelectTooth={applyBrushToFdi}
            />
          ) : (
            <div className="flex min-h-0 flex-1">
              <DentalArch3D
                hallazgos={hallazgos}
                onSelectTooth={applyBrushToFdi}
                readOnly={readOnly}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Columna derecha proporcional (sin desbordar el viewport) */}
      <div className="flex min-h-0 flex-col gap-3 overflow-hidden">
        <div className="min-h-0 flex-[48]">
          <SingleTooth3D fdi={piezaActiva} condicion={condicionPiezaActiva} />
        </div>

        <Card className="flex min-h-0 flex-[52] flex-col overflow-hidden">
          <CardHeader className="shrink-0 py-2.5">
            <CardTitle>Hallazgos FDI</CardTitle>
            <Badge tone="slate">{hallazgos.length} piezas</Badge>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3">
            {hallazgos.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-4 text-center">
                <p className="text-xs font-medium text-slate-600">Sin hallazgos aún</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Haz clic en cualquier pieza 2D o 3D para registrarla.
                </p>
              </div>
            ) : (
              <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                {hallazgos.map((h) => {
                  const meta = CONDITION_META[h.condicion];
                  const selected = piezaActiva === h.pieza;
                  return (
                    <li
                      key={`${h.pieza}-${h.superficie}`}
                      onClick={() => setPiezaActiva(h.pieza)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-colors",
                        selected
                          ? "border-[#0D7A72] bg-teal-50/70"
                          : "border-slate-100 bg-slate-50/70 hover:bg-slate-100/70"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[11px] font-bold tabular-nums"
                          style={{
                            backgroundColor: meta.fill,
                            borderColor: meta.outline,
                            color: meta.outline,
                          }}
                        >
                          {h.pieza}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-800">
                            {meta.label}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            Sup. {h.superficie} · FDI {h.pieza}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onChange(hallazgos.filter((x) => x.pieza !== h.pieza));
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Quitar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {mensaje && (
              <div
                className={cn(
                  "flex shrink-0 items-start gap-2 rounded-xl border p-2 text-[11px]",
                  mensaje.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                )}
              >
                {mensaje.ok ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>{mensaje.texto}</span>
              </div>
            )}

            {onGuardar && (
              <Button
                onClick={onGuardar}
                disabled={guardando || hallazgos.length === 0}
                className="w-full shrink-0"
              >
                {guardando ? "Guardando en Oracle..." : "Guardar Atención (RT02)"}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
