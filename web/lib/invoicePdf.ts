export interface InvoicePdfItem {
  CONCEPTO?: string;
  CANTIDAD?: number;
  PRECIO_UNITARIO?: number;
  SUBTOTAL?: number;
  TIPO_ITEM?: string;
}

export interface InvoicePdfData {
  NRO_FACTURA: string;
  RAZON_SOCIAL: string;
  NIT_CI_CLIENTE: string;
  PACIENTE?: string | null;
  PACIENTE_CI?: string | null;
  PACIENTE_TELEFONO?: string | null;
  NRO_EXPEDIENTE?: string | null;
  METODO_PAGO: string;
  TOTAL: number;
  ESTADO: string;
  FECHA: string;
  CUF?: string | null;
  MOTIVO_ANULACION?: string | null;
  FECHA_ANULACION?: string | null;
  ITEMS?: InvoicePdfItem[];
}

const CLINICA = {
  nombre: "Alba Dental",
  razon: "Clínica Odontológica Alba Dental S.R.L.",
  direccion: "Calle Audiencia N° 42",
  ciudad: "Sucre, Bolivia",
  telefono: "+591 728-00000",
  correo: "contacto@albadental.bo",
  nit: "4512890015",
};

function fmtBs(value: number | undefined | null) {
  return `Bs ${Number(value || 0).toFixed(2)}`;
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const img = new Image();
    img.src = "/logo-clinica.webp";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("No se pudo cargar el logotipo"));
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

export async function downloadInvoicePdf(invoice: InvoicePdfData) {
  const { jsPDF } = await import("jspdf");
  const logo = await loadLogoDataUrl();

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const anulada = invoice.ESTADO === "ANULADA";

  // Fondo y franja superior de marca Alba Dental
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), "F");
  doc.setFillColor(13, 122, 114);
  doc.rect(0, 0, pageWidth, 4, "F");
  doc.setFillColor(20, 184, 166);
  doc.rect(0, 4, pageWidth, 1.2, "F");

  let y = 13;

  // Logotipo y datos de la clínica
  if (logo) {
    doc.addImage(logo, "PNG", margin, y, 17, 17);
  } else {
    doc.setFillColor(13, 122, 114);
    doc.roundedRect(margin, y, 17, 17, 4, 4, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("AD", margin + 8.5, y + 10.5, { align: "center" });
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(CLINICA.nombre, margin + 21, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(CLINICA.razon, margin + 21, y + 11);
  doc.text(`${CLINICA.direccion} · ${CLINICA.ciudad} · ${CLINICA.telefono}`, margin + 21, y + 15.2);
  doc.text(`${CLINICA.correo} · NIT ${CLINICA.nit}`, margin + 21, y + 19.4);

  // Bloque de comprobante
  const boxX = pageWidth - margin - 52;
  const boxW = 52;
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(204, 251, 241);
  doc.roundedRect(boxX, y, boxW, 26, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(13, 122, 114);
  doc.text("FACTURA", boxX + boxW / 2, y + 7, { align: "center" });

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(String(invoice.NRO_FACTURA || "BORRADOR"), boxX + boxW / 2, y + 13, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Emitida: ${invoice.FECHA || "—"}`, boxX + boxW / 2, y + 18, { align: "center" });

  // Estado del comprobante
  const statusY = y + 29;
  if (anulada) {
    doc.setFillColor(255, 241, 242);
    doc.setDrawColor(254, 205, 211);
    doc.setTextColor(190, 18, 60);
  } else {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.setTextColor(4, 120, 87);
  }
  doc.roundedRect(boxX, statusY, boxW, 8, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(String(invoice.ESTADO || "VIGENTE"), boxX + boxW / 2, statusY + 5.5, { align: "center" });

  y = statusY + 15;

  // Marca de agua para comprobantes anulados
  if (anulada) {
    doc.saveGraphicsState();
    doc.setTextColor(254, 205, 211);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(54);
    doc.text("ANULADA", pageWidth / 2, 150, {
      align: "center",
      angle: -28,
    });
    doc.restoreGraphicsState();
  }

  // Indicadores del cliente
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.text("Datos del cliente", margin, y);
  y += 5;

  const indicators: Array<[string, string]> = [
    ["Cliente / Razón social", invoice.RAZON_SOCIAL || "—"],
    ["NIT / CI", invoice.NIT_CI_CLIENTE || "—"],
    ["Paciente", invoice.PACIENTE || invoice.RAZON_SOCIAL || "—"],
    ["Expediente", invoice.NRO_EXPEDIENTE || "—"],
    ["CI paciente", invoice.PACIENTE_CI || "—"],
    ["Teléfono", invoice.PACIENTE_TELEFONO || "—"],
    ["Método de pago", invoice.METODO_PAGO || "—"],
    ["CUF", invoice.CUF || "Pendiente de asignación"],
  ];

  const colW = contentWidth / 2;
  const rowH = 8;
  const rows = Math.ceil(indicators.length / 2);
  const cardH = rows * rowH + 4;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, cardH, 3, 3, "FD");

  indicators.forEach(([label, value], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = margin + 4 + col * colW;
    const yy = y + 5 + row * rowH;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(label.toUpperCase(), x, yy);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    const shortValue = String(value).length > 34 ? `${String(value).slice(0, 33)}…` : String(value);
    doc.text(shortValue, x, yy + 3.6);
  });

  y += cardH + 9;

  // Tabla de ítems
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Detalle del servicio", margin, y);
  y += 4;

  const items: InvoicePdfItem[] =
    invoice.ITEMS && invoice.ITEMS.length > 0
      ? invoice.ITEMS
      : [
          {
            CONCEPTO: "Servicio odontológico",
            CANTIDAD: 1,
            PRECIO_UNITARIO: Number(invoice.TOTAL || 0),
            SUBTOTAL: Number(invoice.TOTAL || 0),
          },
        ];

  const colX = [margin, margin + 10, margin + 112, margin + 136, margin + 164];
  const colWTable = [10, 102, 24, 28, contentWidth - 164];

  doc.setFillColor(13, 122, 114);
  doc.roundedRect(margin, y, contentWidth, 8, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  ["#", "Concepto", "Cant.", "P. unit. (Bs)", "Subtotal (Bs)"].forEach((h, i) => {
    const align = i >= 2 ? "right" : "left";
    const x = colX[i] + (align === "right" ? colWTable[i] - 2 : 2);
    doc.text(h, x, y + 5.3, { align });
  });
  y += 8;

  items.forEach((item, idx) => {
    const concepto = String(item.CONCEPTO || "Servicio odontológico");
    const lines = doc.splitTextToSize(concepto, colWTable[1] - 4);
    const lineH = 4.2;
    const h = Math.max(8, lines.length * lineH + 3);

    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.rect(margin, y, contentWidth, h, "F");
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + h, margin + contentWidth, y + h);

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(String(idx + 1), colX[1] + 2, y + 5.5);

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.text(lines, colX[1] + 2, y + 5.5);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(String(Number(item.CANTIDAD || 0)), colX[2] + colWTable[2] - 2, y + 5.5, { align: "right" });
    doc.text(Number(item.PRECIO_UNITARIO || 0).toFixed(2), colX[3] + colWTable[3] - 2, y + 5.5, { align: "right" });

    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(Number(item.SUBTOTAL ?? Number(item.CANTIDAD || 0) * Number(item.PRECIO_UNITARIO || 0)).toFixed(2), colX[4] + colWTable[4] - 2, y + 5.5, { align: "right" });

    y += h;
  });

  // Totales
  y += 4;
  const totalsX = margin + contentWidth - 66;
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(204, 251, 241);
  doc.roundedRect(totalsX, y, 66, 16, 3, 3, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("Subtotal", totalsX + 4, y + 6);
  doc.setTextColor(15, 23, 42);
  doc.text(fmtBs(invoice.TOTAL), totalsX + 62, y + 6, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(13, 122, 114);
  doc.text("TOTAL A PAGAR", totalsX + 4, y + 12);
  doc.text(fmtBs(invoice.TOTAL), totalsX + 62, y + 12, { align: "right" });

  y += 24;

  // Motivo de anulación
  if (anulada && invoice.MOTIVO_ANULACION) {
    doc.setFillColor(255, 241, 242);
    doc.setDrawColor(254, 205, 211);
    doc.roundedRect(margin, y, contentWidth, 13, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(190, 18, 60);
    doc.text("Motivo de anulación", margin + 4, y + 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(136, 19, 55);
    doc.text(String(invoice.MOTIVO_ANULACION), margin + 4, y + 9.5);
    y += 19;
  }

  // Firmas
  const sigY = y + 12;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, sigY, margin + 62, sigY);
  doc.line(margin + contentWidth - 62, sigY, margin + contentWidth, sigY);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Odontólogo tratante", margin + 31, sigY + 5, { align: "center" });
  doc.text("Firma del cliente / paciente", margin + contentWidth - 31, sigY + 5, { align: "center" });

  // Pie de página
  const footerY = doc.internal.pageSize.getHeight() - 12;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, footerY - 4, margin + contentWidth, footerY - 4);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "Gracias por confiar su sonrisa a Alba Dental · Sucre, Bolivia",
    pageWidth / 2,
    footerY,
    { align: "center" }
  );
  doc.text(
    `Documento generado por ${CLINICA.nombre} · ${invoice.FECHA || ""}`,
    pageWidth / 2,
    footerY + 4,
    { align: "center" }
  );

  const safeNumber = String(invoice.NRO_FACTURA || "documento").replace(/[^\w\-]+/g, "-");
  doc.save(`AlbaDental-Factura-${safeNumber}.pdf`);
}
