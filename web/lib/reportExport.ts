export type ReportId = "financiero" | "agenda" | "farmacia" | "facturacion";
export type ReportFormat = "excel" | "pdf" | "word";

export interface ReportColumn {
  key: string;
  label: string;
  align?: "left" | "center" | "right";
}

export interface ReportDataset {
  id: ReportId;
  titulo: string;
  columnas: ReportColumn[];
  filas: Record<string, string | number>[];
  resumen: { label: string; value: string }[];
}

const CLINICA = {
  nombre: "Alba Dental",
  razon: "Clínica Odontológica Alba Dental S.R.L.",
  direccion: "Calle Audiencia N° 42, Sucre, Bolivia",
  contacto: "+591 728-00000 · contacto@albadental.bo",
  nit: "4512890015",
};

function fechaEmision() {
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date());
}

function nombreArchivo(ds: ReportDataset, ext: string) {
  const f = new Date().toISOString().slice(0, 10);
  return `AlbaDental-Reporte-${ds.id}-${f}.${ext}`;
}

function descargar(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function logoDataUrl(): Promise<string | null> {
  try {
    const img = new Image();
    img.src = "/logo-clinica.webp";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("logo"));
    });
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

/* ============================ EXCEL ============================ */
export async function exportarExcel(ds: ReportDataset) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = CLINICA.nombre;
  wb.created = new Date();
  const ws = wb.addWorksheet(ds.titulo.slice(0, 28), {
    views: [{ state: "frozen", ySplit: 6 }],
  });

  const nCols = Math.max(ds.columnas.length, 2);
  const lastCol = String.fromCharCode(64 + nCols);

  ws.mergeCells(`A1:${lastCol}1`);
  ws.getCell("A1").value = CLINICA.razon;
  ws.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF0D7A72" } };

  ws.mergeCells(`A2:${lastCol}2`);
  ws.getCell("A2").value = `${CLINICA.direccion} · NIT ${CLINICA.nit}`;
  ws.getCell("A2").font = { size: 9, color: { argb: "FF64748B" } };

  ws.mergeCells(`A3:${lastCol}3`);
  ws.getCell("A3").value = ds.titulo;
  ws.getCell("A3").font = { bold: true, size: 13 };

  ws.mergeCells(`A4:${lastCol}4`);
  ws.getCell("A4").value = `Emitido: ${fechaEmision()}`;
  ws.getCell("A4").font = { size: 9, color: { argb: "FF64748B" } };

  const header = ws.getRow(6);
  ds.columnas.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.label;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0D7A72" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = { bottom: { style: "thin", color: { argb: "FF095E58" } } };
  });
  header.height = 22;

  ds.filas.forEach((fila, r) => {
    const row = ws.getRow(7 + r);
    ds.columnas.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      cell.value = fila[c.key] as string | number;
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = { bottom: { style: "hair", color: { argb: "FFCBD5E1" } } };
      if (r % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } };
      }
    });
  });

  ds.columnas.forEach((c, i) => {
    const maxLen = Math.max(
      c.label.length,
      ...ds.filas.map((f) => String(f[c.key] ?? "").length)
    );
    ws.getColumn(i + 1).width = Math.min(Math.max(maxLen + 4, 12), 42);
  });

  let rowIdx = 7 + ds.filas.length + 1;
  ds.resumen.forEach((s) => {
    ws.getCell(`A${rowIdx}`).value = s.label;
    ws.getCell(`A${rowIdx}`).font = { bold: true };
    ws.getCell(`B${rowIdx}`).value = s.value;
    ws.getCell(`B${rowIdx}`).font = { bold: true, color: { argb: "FF0D7A72" } };
    rowIdx++;
  });

  const buffer = await wb.xlsx.writeBuffer();
  descargar(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    nombreArchivo(ds, "xlsx")
  );
}

/* ============================== PDF ============================== */
export async function exportarPdf(ds: ReportDataset) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: ds.columnas.length > 6 ? "landscape" : "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const teal: [number, number, number] = [13, 122, 114];

  const logo = await logoDataUrl();
  if (logo) doc.addImage(logo, "PNG", margin, 10, 18, 18);

  doc.setTextColor(...teal);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(CLINICA.razon, margin + 22, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(CLINICA.direccion, margin + 22, 21);
  doc.text(`${CLINICA.contacto} · NIT ${CLINICA.nit}`, margin + 22, 25.5);

  doc.setDrawColor(...teal);
  doc.setLineWidth(0.6);
  doc.line(margin, 32, pageW - margin, 32);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(ds.titulo, margin, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Emitido: ${fechaEmision()}`, pageW - margin, 40, { align: "right" });

  const usable = pageW - margin * 2;
  const colW = usable / ds.columnas.length;
  let y = 48;

  const dibujarCabecera = () => {
    doc.setFillColor(...teal);
    doc.rect(margin, y - 5, usable, 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    ds.columnas.forEach((c, i) => {
      doc.text(c.label.toUpperCase(), margin + colW * i + colW / 2, y, { align: "center", maxWidth: colW - 2 });
    });
    y += 7;
  };

  dibujarCabecera();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);

  ds.filas.forEach((fila, r) => {
    if (y > pageH - 28) {
      doc.addPage();
      y = 20;
      dibujarCabecera();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
    }
    if (r % 2 === 1) {
      doc.setFillColor(240, 253, 250);
      doc.rect(margin, y - 4.5, usable, 7, "F");
    }
    doc.setTextColor(30, 41, 59);
    ds.columnas.forEach((c, i) => {
      const txt = String(fila[c.key] ?? "—");
      doc.text(txt, margin + colW * i + colW / 2, y, { align: "center", maxWidth: colW - 2 });
    });
    y += 7;
  });

  if (ds.filas.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.text("No hay registros para este reporte.", pageW / 2, y + 4, { align: "center" });
    y += 12;
  }

  y += 4;
  ds.resumen.forEach((s) => {
    if (y > pageH - 20) {
      doc.addPage();
      y = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(`${s.label}:`, margin, y);
    doc.setTextColor(...teal);
    doc.text(s.value, margin + 55, y);
    y += 6;
  });

  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`${CLINICA.nombre} · Reporte generado automáticamente`, margin, pageH - 8);
    doc.text(`Página ${p} de ${total}`, pageW - margin, pageH - 8, { align: "right" });
  }

  doc.save(nombreArchivo(ds, "pdf"));
}

/* ============================== WORD ============================== */
export async function exportarWord(ds: ReportDataset) {
  const {
    Document,
    Packer,
    Paragraph,
    Table,
    TableRow,
    TableCell,
    TextRun,
    WidthType,
    AlignmentType,
    ShadingType,
    BorderStyle,
    PageOrientation,
  } = await import("docx");

  const TEAL = "0D7A72";
  const apaisado = ds.columnas.length > 6;

  const celda = (texto: string, opts: { header?: boolean; zebra?: boolean } = {}) =>
    new TableCell({
      width: { size: 100 / ds.columnas.length, type: WidthType.PERCENTAGE },
      shading: opts.header
        ? { type: ShadingType.CLEAR, color: "auto", fill: TEAL }
        : opts.zebra
          ? { type: ShadingType.CLEAR, color: "auto", fill: "F0FDFA" }
          : undefined,
      margins: { top: 70, bottom: 70, left: 80, right: 80 },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: texto,
              bold: !!opts.header,
              color: opts.header ? "FFFFFF" : "1E293B",
              size: opts.header ? 17 : 18,
              font: "Calibri",
            }),
          ],
        }),
      ],
    });

  const tabla = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "E2E8F0" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: ds.columnas.map((c) => celda(c.label.toUpperCase(), { header: true })),
      }),
      ...ds.filas.map(
        (f, r) =>
          new TableRow({
            children: ds.columnas.map((c) => celda(String(f[c.key] ?? "—"), { zebra: r % 2 === 1 })),
          })
      ),
    ],
  });

  const doc = new Document({
    creator: CLINICA.nombre,
    title: ds.titulo,
    sections: [
      {
        properties: {
          page: {
            size: apaisado ? { orientation: PageOrientation.LANDSCAPE } : undefined,
            margin: { top: 900, bottom: 900, left: 900, right: 900 },
          },
        },
        children: [
          new Paragraph({
            children: [new TextRun({ text: CLINICA.razon, bold: true, size: 30, color: TEAL, font: "Calibri" })],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `${CLINICA.direccion} · ${CLINICA.contacto} · NIT ${CLINICA.nit}`,
                size: 17,
                color: "64748B",
                font: "Calibri",
              }),
            ],
            border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: TEAL, space: 6 } },
            spacing: { after: 240 },
          }),
          new Paragraph({
            children: [new TextRun({ text: ds.titulo, bold: true, size: 28, font: "Calibri" })],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Emitido: ${fechaEmision()}`, size: 17, color: "64748B", font: "Calibri" }),
            ],
            spacing: { after: 220 },
          }),
          tabla,
          new Paragraph({ text: "", spacing: { after: 160 } }),
          ...ds.resumen.map(
            (s) =>
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({ text: `${s.label}: `, bold: true, size: 20, font: "Calibri" }),
                  new TextRun({ text: s.value, bold: true, size: 20, color: TEAL, font: "Calibri" }),
                ],
              })
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  descargar(blob, nombreArchivo(ds, "docx"));
}

export async function exportarReporte(ds: ReportDataset, formato: ReportFormat) {
  if (formato === "excel") return exportarExcel(ds);
  if (formato === "pdf") return exportarPdf(ds);
  return exportarWord(ds);
}
