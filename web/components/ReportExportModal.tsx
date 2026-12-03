"use client";

import { useState } from "react";
import {
  FileDown,
  FileSpreadsheet,
  FileText,
  FileType2,
  TrendingUp,
  CalendarDays,
  Pill,
  ReceiptText,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";
import {
  exportarReporte,
  type ReportDataset,
  type ReportFormat,
  type ReportId,
} from "@/lib/reportExport";

const REPORTES: { id: ReportId; label: string; desc: string; icon: typeof TrendingUp }[] = [
  { id: "financiero", label: "Resumen financiero", desc: "Ingresos, egresos y utilidad por mes", icon: TrendingUp },
  { id: "agenda", label: "Agenda de citas", desc: "Citas, odontólogos y estados", icon: CalendarDays },
  { id: "farmacia", label: "Inventario de farmacia", desc: "Stock, mínimos y caducidad", icon: Pill },
  { id: "facturacion", label: "Facturación", desc: "Comprobantes emitidos y anulados", icon: ReceiptText },
];

const FORMATOS: { id: ReportFormat; label: string; ext: string; icon: typeof FileText; tone: string }[] = [
  { id: "excel", label: "Excel", ext: ".xlsx", icon: FileSpreadsheet, tone: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  { id: "pdf", label: "PDF", ext: ".pdf", icon: FileText, tone: "text-rose-700 bg-rose-50 border-rose-200" },
  { id: "word", label: "Word", ext: ".docx", icon: FileType2, tone: "text-sky-700 bg-sky-50 border-sky-200" },
];

const bs = (n: unknown) => `Bs ${Number(n || 0).toFixed(2)}`;
const f10 = (v: unknown) => (v ? String(v).slice(0, 10) : "—");

async function construirDataset(id: ReportId): Promise<ReportDataset> {
  if (id === "financiero") {
    const data = await (await fetch("/api/reportes")).json();
    const rows: any[] = data.financiero ?? [];
    const ing = rows.reduce((a, r) => a + Number(r.INGRESOS || 0), 0);
    const egr = rows.reduce((a, r) => a + Number(r.EGRESOS || 0), 0);
    return {
      id,
      titulo: "Resumen financiero mensual",
      columnas: [
        { key: "periodo", label: "Periodo" },
        { key: "ingresos", label: "Ingresos (Bs)" },
        { key: "egresos", label: "Egresos (Bs)" },
        { key: "utilidad", label: "Utilidad neta (Bs)" },
      ],
      filas: rows.map((r) => ({
        periodo: String(r.MES).slice(0, 7),
        ingresos: Number(r.INGRESOS || 0).toFixed(2),
        egresos: Number(r.EGRESOS || 0).toFixed(2),
        utilidad: Number(r.UTILIDAD || 0).toFixed(2),
      })),
      resumen: [
        { label: "Total ingresos", value: bs(ing) },
        { label: "Total egresos", value: bs(egr) },
        { label: "Utilidad neta", value: bs(ing - egr) },
      ],
    };
  }

  if (id === "agenda") {
    const data = await (await fetch("/api/reportes")).json();
    const rows: any[] = data.agenda ?? [];
    return {
      id,
      titulo: "Agenda de citas",
      columnas: [
        { key: "n", label: "#" },
        { key: "fecha", label: "Fecha" },
        { key: "hora", label: "Hora" },
        { key: "paciente", label: "Paciente" },
        { key: "odontologo", label: "Odontólogo" },
        { key: "motivo", label: "Motivo" },
        { key: "estado", label: "Estado" },
      ],
      filas: rows.map((r, i) => ({
        n: i + 1,
        fecha: f10(r.FECHA_HORA_INICIO),
        hora: String(r.FECHA_HORA_INICIO || "").slice(11, 16),
        paciente: r.PACIENTE,
        odontologo: r.ODONTOLOGO,
        motivo: r.MOTIVO,
        estado: r.ESTADO,
      })),
      resumen: [{ label: "Total de citas", value: String(rows.length) }],
    };
  }

  if (id === "farmacia") {
    const data = await (await fetch("/api/farmacia")).json();
    const rows: any[] = data.stock ?? [];
    return {
      id,
      titulo: "Inventario de farmacia y caducidad",
      columnas: [
        { key: "n", label: "#" },
        { key: "codigo", label: "Código" },
        { key: "producto", label: "Producto" },
        { key: "stock", label: "Stock actual" },
        { key: "minimo", label: "Mínimo" },
        { key: "venc", label: "Vencimiento" },
        { key: "estStock", label: "Estado stock" },
        { key: "caducidad", label: "Caducidad" },
      ],
      filas: rows.map((r, i) => ({
        n: i + 1,
        codigo: r.CODIGO,
        producto: r.NOMBRE,
        stock: r.STOCK_ACTUAL,
        minimo: r.STOCK_MINIMO,
        venc: f10(r.FECHA_VENCIMIENTO),
        estStock: r.ESTADO_STOCK,
        caducidad: r.ESTADO_VENCIMIENTO,
      })),
      resumen: [
        { label: "Productos", value: String(rows.length) },
        {
          label: "Con alerta",
          value: String(rows.filter((r) => r.ESTADO_STOCK !== "OK" || r.ESTADO_VENCIMIENTO !== "OK").length),
        },
      ],
    };
  }

  const data = await (await fetch("/api/facturas")).json();
  const rows: any[] = data.facturas ?? [];
  const vigentes = rows.filter((r) => r.ESTADO === "VIGENTE");
  return {
    id,
    titulo: "Reporte de facturación",
    columnas: [
      { key: "n", label: "#" },
      { key: "nro", label: "Nro. factura" },
      { key: "fecha", label: "Fecha" },
      { key: "cliente", label: "Cliente" },
      { key: "nit", label: "NIT/CI" },
      { key: "pago", label: "Pago" },
      { key: "total", label: "Total (Bs)" },
      { key: "estado", label: "Estado" },
    ],
    filas: rows.map((r, i) => ({
      n: i + 1,
      nro: r.NRO_FACTURA,
      fecha: r.FECHA,
      cliente: r.RAZON_SOCIAL,
      nit: r.NIT_CI_CLIENTE,
      pago: r.METODO_PAGO,
      total: Number(r.TOTAL || 0).toFixed(2),
      estado: r.ESTADO,
    })),
    resumen: [
      { label: "Comprobantes", value: String(rows.length) },
      { label: "Total vigente", value: bs(vigentes.reduce((a, r) => a + Number(r.TOTAL || 0), 0)) },
    ],
  };
}

export function ReportExportButton() {
  const [open, setOpen] = useState(false);
  const [reporte, setReporte] = useState<ReportId>("financiero");
  const [formato, setFormato] = useState<ReportFormat>("excel");
  const [generando, setGenerando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);

  async function generar() {
    setGenerando(true);
    setMsg(null);
    try {
      const ds = await construirDataset(reporte);
      await exportarReporte(ds, formato);
      setMsg({ ok: true, texto: `Reporte generado con ${ds.filas.length} registros. La descarga ya comenzó.` });
    } catch (e) {
      setMsg({ ok: false, texto: e instanceof Error ? e.message : "No se pudo generar el reporte." });
    } finally {
      setGenerando(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => {
          setMsg(null);
          setOpen(true);
        }}
      >
        <FileDown className="h-3.5 w-3.5" />
        Sacar reporte
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Sacar reporte"
        subtitle="Elige el reporte y el formato de descarga"
        icon={<FileDown className="h-4 w-4" />}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              1 · Reporte
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {REPORTES.map((r) => {
                const Icon = r.icon;
                const active = reporte === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setReporte(r.id)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border p-3 text-left transition-colors",
                      active
                        ? "border-[#0D7A72] bg-teal-50/70"
                        : "border-slate-200 bg-white hover:border-teal-200 hover:bg-slate-50"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                        active ? "bg-[#0D7A72] text-white" : "bg-slate-100 text-slate-500"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-slate-900">{r.label}</span>
                      <span className="block text-[11px] text-slate-500">{r.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              2 · Formato
            </p>
            <div className="grid grid-cols-3 gap-2">
              {FORMATOS.map((f) => {
                const Icon = f.icon;
                const active = formato === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormato(f.id)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all",
                      active ? cn(f.tone, "ring-2 ring-offset-1 ring-[#0D7A72]/40") : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                    )}
                  >
                    <Icon className="h-6 w-6" />
                    <span className="text-xs font-bold">{f.label}</span>
                    <span className="text-[10px] opacity-70">{f.ext}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {msg && (
            <div
              className={cn(
                "flex items-start gap-2 rounded-xl border p-3 text-xs",
                msg.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              )}
            >
              {msg.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{msg.texto}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cerrar
            </Button>
            <Button type="button" onClick={generar} disabled={generando}>
              {generando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
              {generando ? "Generando..." : "Descargar reporte"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
