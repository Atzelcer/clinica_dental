"use client";
// components/Odontograma.tsx — portado desde OpenDentist (react-odontogram)
// Identificacion con notacion FDI ISO 3950 (RN07) y 5 superficies.
// Almacena en DETALLE_ODONTOGRAMA( pieza_fdi, superficie V/L/P/M/D/O/I, hallazgo )
import { Odontogram } from "react-odontogram";
import "react-odontogram/style.css";

export type Hallazgo = { pieza: string; superficie: string; hallazgo: string };

const pinceles = [
  { label: "Caries", teeth: ["36", "46", "26", "16"], fillColor: "#ef4444", outlineColor: "#991b1b" },
  { label: "Corona", teeth: ["11", "21"], fillColor: "#3b82f6", outlineColor: "#1e3a8a" },
  { label: "Obturado", teeth: ["25", "35"], fillColor: "#22c55e", outlineColor: "#166534" },
];

export function Odontograma({
  value,
  onChange,
}: {
  value: Hallazgo[];
  onChange: (h: Hallazgo[]) => void;
}) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="mb-2 text-sm font-medium">Odontograma FDI — hace clic en las piezas</p>
      <Odontogram
        notation="FDI"
        teethConditions={pinceles as never}
        showLabels
        onChange={(sel: { notations: { fdi: string } }[]) => {
          onChange(sel.map((s) => ({ pieza: s.notations.fdi, superficie: "O", hallazgo: "Hallazgo" })));
        }}
      />
      <ul className="mt-3 space-y-1 text-sm text-gray-600">
        {value.map((h, i) => (
          <li key={i}>Pieza {h.pieza} · Superficie {h.superficie} · {h.hallazgo}</li>
        ))}
      </ul>
    </div>
  );
}
