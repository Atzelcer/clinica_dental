export interface ToothMeta3D {
  fdi: string;
  nombre: string;
  arcada: "superior" | "inferior";
  lado: "derecho" | "izquierdo";
  modelUrl: string;
  mirrorX: boolean;
  // Posicion normalizada en la arcada 3D
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

const TIPO_NOMBRE: Record<number, string> = {
  1: "Incisivo central",
  2: "Incisivo lateral",
  3: "Canino",
  4: "Primer premolar",
  5: "Segundo premolar",
  6: "Primer molar",
  7: "Segundo molar",
  8: "Tercer molar",
};

// Angulos a lo largo de la curva en U de la arcada dental (1 = central -> 8 = tercer molar)
const ARCH_SLOTS: Record<
  number,
  { angleDeg: number; rx: number; rz: number; scale: number }
> = {
  1: { angleDeg: 9, rx: 3.1, rz: 3.6, scale: 0.92 },
  2: { angleDeg: 24, rx: 3.1, rz: 3.6, scale: 0.86 },
  3: { angleDeg: 39, rx: 3.15, rz: 3.55, scale: 0.96 },
  4: { angleDeg: 55, rx: 3.2, rz: 3.5, scale: 0.92 },
  5: { angleDeg: 71, rx: 3.25, rz: 3.45, scale: 0.94 },
  6: { angleDeg: 88, rx: 3.35, rz: 3.4, scale: 1.08 },
  7: { angleDeg: 105, rx: 3.45, rz: 3.35, scale: 1.02 },
  8: { angleDeg: 122, rx: 3.55, rz: 3.3, scale: 0.94 },
};

export function getToothMeta3D(fdi: string): ToothMeta3D {
  const q = Number(fdi[0]);
  const idx = Math.max(1, Math.min(8, Number(fdi[1]) || 1));
  const isUpper = q === 1 || q === 2;
  const isRight = q === 1 || q === 4; // Lado derecho del paciente = izquierda en pantalla (x < 0)

  const slot = ARCH_SLOTS[idx];
  const rad = (slot.angleDeg * Math.PI) / 180;
  const jawFactor = isUpper ? 1.0 : 0.93;
  const signX = isRight ? -1 : 1;

  // Curva en herradura: centrales adelante (+z), molares hacia atras (-z)
  const x = signX * Math.sin(rad) * slot.rx * jawFactor;
  const z = Math.cos(rad) * slot.rz * jawFactor - 0.8;
  const y = isUpper ? 1.05 : -1.05;
  const rotY = signX * rad * 0.85;

  return {
    fdi,
    nombre: `${TIPO_NOMBRE[idx]} ${isUpper ? "superior" : "inferior"} ${isRight ? "derecho" : "izquierdo"}`,
    arcada: isUpper ? "superior" : "inferior",
    lado: isRight ? "derecho" : "izquierdo",
    modelUrl: `/models/teeth/${isUpper ? "upper" : "lower"}-${idx}.glb`,
    mirrorX: isRight,
    x,
    y,
    z,
    rotY,
    scale: slot.scale * (isUpper ? 1 : 0.94),
  };
}

export const ALL_FDI_TEETH: ToothMeta3D[] = [
  "18", "17", "16", "15", "14", "13", "12", "11",
  "21", "22", "23", "24", "25", "26", "27", "28",
  "48", "47", "46", "45", "44", "43", "42", "41",
  "31", "32", "33", "34", "35", "36", "37", "38",
].map(getToothMeta3D);
