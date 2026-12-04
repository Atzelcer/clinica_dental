// PDF de documentos clínicos (certificado y receta) con la marca Alba Dental.

export interface DocPaciente {
  nombre: string;
  ci?: string | null;
  expediente?: string | null;
}

export interface CertificadoPdf {
  numero: string;
  tipo: string;
  diasReposo?: number | null;
  fecha: string;
  contenido: string;
  paciente: DocPaciente;
  odontologo: string;
}

export interface RecetaPdf {
  numero: string;
  fecha: string;
  indicaciones?: string | null;
  paciente: DocPaciente;
  odontologo: string;
  items: { nombre: string; dosis: string; frecuencia: string; duracion?: string | null }[];
}

const CLINICA = {
  nombre: "Alba Dental",
  razon: "Clínica Odontológica Alba Dental S.R.L.",
  direccion: "Calle Audiencia N° 42 · Sucre, Bolivia · +591 728-00000",
};

// Separa en párrafos el texto del certificado (también los registros antiguos que venían en una sola línea).
export function formatearContenido(texto: string): string {
  return (texto || "")
    .replace(/\s+(Motivo de consulta:|Diagnóstico:|Hallazgos del odontograma:|Hallazgos:|Observaciones:)/g, "\n$1")
    // Registros antiguos: "pieza 21 (oclusal): Caries (O)" -> "pieza 21: caries (cara oclusal)"
    .replace(/pieza (\d+) \((\w+)\): ([^;.(]+?) \([A-Z]\)/g, (_m, p, cara, h) => `pieza ${p}: ${String(h).toLowerCase()} (cara ${cara})`)
    .trim();
}

export const TITULO_CERTIFICADO: Record<string, string> = {
  ASISTENCIA: "CERTIFICADO DE ASISTENCIA ODONTOLÓGICA",
  REPOSO: "CERTIFICADO DE REPOSO",
  SALUD_BUCAL: "CERTIFICADO DE SALUD BUCAL",
};

const TITULO_CERT: Record<string, string> = {
  ASISTENCIA: "CERTIFICADO DE ASISTENCIA ODONTOLÓGICA",
  REPOSO: "CERTIFICADO DE REPOSO",
  SALUD_BUCAL: "CERTIFICADO DE SALUD BUCAL",
};

async function cabecera(titulo: string, numero: string, fecha: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(13, 122, 114);
  doc.rect(0, 0, W, 4, "F");
  doc.setFillColor(20, 184, 166);
  doc.rect(0, 4, W, 1.2, "F");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(CLINICA.nombre, 14, 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(CLINICA.razon, 14, 23);
  doc.text(CLINICA.direccion, 14, 27.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(13, 122, 114);
  doc.text(numero, W - 14, 18, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text(fecha, W - 14, 23, { align: "right" });

  doc.setDrawColor(226, 232, 240);
  doc.line(14, 33, W - 14, 33);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(titulo, W / 2, 45, { align: "center" });
  return { doc, W };
}

function firma(doc: import("jspdf").jsPDF, W: number, odontologo: string, y: number) {
  doc.setDrawColor(100, 116, 139);
  doc.line(W / 2 - 35, y, W / 2 + 35, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(odontologo, W / 2, y + 5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Odontólogo tratante · Alba Dental", W / 2, y + 9.5, { align: "center" });
}

export async function descargarCertificadoPdf(c: CertificadoPdf) {
  const { doc, W } = await cabecera(TITULO_CERT[c.tipo] ?? "CERTIFICADO", c.numero, c.fecha);
  let y = 58;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  const lineas = doc.splitTextToSize(formatearContenido(c.contenido), W - 36) as string[];
  doc.text(lineas, 18, y, { lineHeightFactor: 1.6 });
  y += lineas.length * 6.4 + 6;
  if (c.tipo === "REPOSO" && c.diasReposo) {
    doc.setFont("helvetica", "bold");
    doc.text(`Se indica reposo por ${c.diasReposo} día(s).`, 18, y);
    y += 10;
  }
  firma(doc, W, c.odontologo, Math.max(y + 30, 200));
  doc.save(`${c.numero}.pdf`);
}

export async function descargarRecetaPdf(r: RecetaPdf) {
  const { doc, W } = await cabecera("RECETA MÉDICA ELECTRÓNICA", r.numero, r.fecha);
  let y = 56;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Paciente: ${r.paciente.nombre}${r.paciente.ci ? `   ·   C.I. ${r.paciente.ci}` : ""}${r.paciente.expediente ? `   ·   Exp. ${r.paciente.expediente}` : ""}`,
    18,
    y
  );
  y += 10;

  // Tabla de medicamentos
  doc.setFillColor(240, 253, 250);
  doc.rect(18, y - 5, W - 36, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(13, 122, 114);
  doc.text("Medicamento", 20, y);
  doc.text("Dosis", 92, y);
  doc.text("Frecuencia", 128, y);
  doc.text("Duración", 168, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 41, 59);
  for (const it of r.items) {
    doc.text(doc.splitTextToSize(it.nombre, 68) as string[], 20, y);
    doc.text(doc.splitTextToSize(it.dosis, 34) as string[], 92, y);
    doc.text(doc.splitTextToSize(it.frecuencia, 38) as string[], 128, y);
    doc.text(it.duracion || "-", 168, y);
    y += 9;
    doc.setDrawColor(241, 245, 249);
    doc.line(18, y - 5, W - 18, y - 5);
  }

  if (r.indicaciones) {
    y += 4;
    doc.setFont("helvetica", "bold");
    doc.text("Indicaciones:", 18, y);
    doc.setFont("helvetica", "normal");
    y += 6;
    const l = doc.splitTextToSize(r.indicaciones, W - 36) as string[];
    doc.text(l, 18, y, { lineHeightFactor: 1.5 });
    y += l.length * 5.5;
  }
  firma(doc, W, r.odontologo, Math.max(y + 35, 210));
  doc.save(`${r.numero}.pdf`);
}
