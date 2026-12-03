"use client";

import { useMemo, useState } from "react";
import { Odontogram, type ToothConditionGroup, type ToothDetail } from "react-odontogram";
import "react-odontogram/style.css";
import type { HallazgoFDI, ToothCondition } from "@/components/OdontogramaPro";
import { cn } from "@/lib/utils";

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

const BRUSH_ORDER: ToothCondition[] = [
  "caries",
  "restoration",
  "crown",
  "endo",
  "implant",
  "missing",
];

function HalfArchCard({
  title,
  subtitle,
  leftQuad,
  rightQuad,
  half,
  teethConditions,
  readOnly,
  tick,
  onToothClick,
}: {
  title: string;
  subtitle: string;
  leftQuad: string;
  rightQuad: string;
  half: "upper" | "lower";
  teethConditions: ToothConditionGroup[];
  readOnly: boolean;
  tick: number;
  onToothClick: (selected: ToothDetail[]) => void;
}) {
  const isUpper = half === "upper";
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50/70 to-white p-3">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full",
              isUpper ? "bg-[#0D7A72]" : "bg-sky-500"
            )}
          />
          <h4 className="font-display text-xs font-bold tracking-tight text-slate-900">
            {title}
          </h4>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          {subtitle}
        </span>
      </div>

      <div className="mt-1.5 flex shrink-0 items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <span>{leftQuad}</span>
        <span>{rightQuad}</span>
      </div>

      <div className="odontogram-host flex min-h-0 flex-1 items-center justify-center overflow-hidden py-1">
        <Odontogram
          key={`${half}-${tick}-${readOnly ? "ro" : "rw"}`}
          showHalf={half}
          singleSelect
          readOnly={readOnly}
          notation="FDI"
          showLabels
          showTooltip
          teethConditions={teethConditions}
          onChange={onToothClick}
        />
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-slate-100 pt-1.5 text-[10px] text-slate-400">
        <span>Derecha paciente</span>
        <span className="font-medium text-teal-700">Notación FDI</span>
        <span>Izquierda paciente</span>
      </div>
    </div>
  );
}

export function Odontograma2DArch({
  filtroArcada,
  hallazgos,
  readOnly = false,
  onSelectTooth,
}: {
  filtroArcada: "ambas" | "superior" | "inferior";
  hallazgos: HallazgoFDI[];
  piezaActiva?: string;
  readOnly?: boolean;
  onSelectTooth: (fdi: string) => void;
}) {
  const [tick, setTick] = useState(0);

  const teethConditions: ToothConditionGroup[] = useMemo(() => {
    return BRUSH_ORDER.map((c) => ({
      label: CONDITION_META[c].label,
      fillColor: CONDITION_META[c].fill,
      outlineColor: CONDITION_META[c].outline,
      teeth: hallazgos
        .filter((h) => h.condicion === c)
        .map((h) => `teeth-${h.pieza}`),
    })).filter((g) => g.teeth.length > 0);
  }, [hallazgos]);

  function handleToothClick(selected: ToothDetail[]) {
    if (!selected.length) return;
    onSelectTooth(selected[0].notations.fdi);
    setTick((t) => t + 1);
  }

  return (
    <div
      className={cn(
        "grid min-h-0 flex-1 gap-3",
        filtroArcada === "ambas" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
      )}
    >
      {(filtroArcada === "ambas" || filtroArcada === "superior") && (
        <HalfArchCard
          title="Arcada Superior (Maxilar)"
          subtitle="Piezas 18–11 · 21–28"
          leftQuad="Q1 · Sup. Derecho"
          rightQuad="Q2 · Sup. Izquierdo"
          half="upper"
          teethConditions={teethConditions}
          readOnly={readOnly}
          tick={tick}
          onToothClick={handleToothClick}
        />
      )}

      {(filtroArcada === "ambas" || filtroArcada === "inferior") && (
        <HalfArchCard
          title="Arcada Inferior (Mandibular)"
          subtitle="Piezas 48–41 · 31–38"
          leftQuad="Q4 · Inf. Derecho"
          rightQuad="Q3 · Inf. Izquierdo"
          half="lower"
          teethConditions={teethConditions}
          readOnly={readOnly}
          tick={tick}
          onToothClick={handleToothClick}
        />
      )}
    </div>
  );
}
