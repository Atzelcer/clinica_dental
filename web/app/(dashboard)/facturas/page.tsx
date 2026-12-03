"use client";

import { useEffect, useState } from "react";
import {
  ReceiptText,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Ban,
  Plus,
  RefreshCw,
  Eye,
  Download,
  Search,
  BadgeDollarSign,
  CircleDollarSign,
} from "lucide-react";
import { Card, CardHeader, CardTitle, Badge, Button, Input, Skeleton, StatCard } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { Modal } from "@/components/Modal";
import { downloadInvoicePdf } from "@/lib/invoicePdf";
import { cn } from "@/lib/utils";

interface FacturaItem {
  NRO_LINEA?: number;
  TIPO_ITEM?: string;
  CONCEPTO?: string;
  CANTIDAD?: number;
  PRECIO_UNITARIO?: number;
  SUBTOTAL?: number;
}

interface FacturaRow {
  ID_FACTURA: number;
  NRO_FACTURA: string;
  NIT_CI_CLIENTE: string;
  RAZON_SOCIAL: string;
  METODO_PAGO: string;
  TOTAL: number;
  ESTADO: string;
  FECHA: string;
  PACIENTE: string;
  CUF?: string | null;
  MOTIVO_ANULACION?: string | null;
  FECHA_ANULACION?: string | null;
  PACIENTE_CI?: string | null;
  PACIENTE_TELEFONO?: string | null;
  NRO_EXPEDIENTE?: string | null;
  ITEMS?: FacturaItem[];
}

interface PacienteOpt {
  ID_PACIENTE: number;
  NOMBRE_COMPLETO: string;
  NRO_EXPEDIENTE: string;
}

export default function FacturasPage() {
  const [facturas, setFacturas] = useState<FacturaRow[]>([]);
  const [pacientes, setPacientes] = useState<PacienteOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState("");
  const [pdfId, setPdfId] = useState<number | null>(null);

  const [modalEmitir, setModalEmitir] = useState(false);
  const [modalAnular, setModalAnular] = useState<FacturaRow | null>(null);
  const [modalPreview, setModalPreview] = useState<FacturaRow | null>(null);

  const [idPaciente, setIdPaciente] = useState("1");
  const [nitCliente, setNitCliente] = useState("4512389012");
  const [razonSocial, setRazonSocial] = useState("María Condori Quispe");
  const [metodoPago, setMetodoPago] = useState("QR");
  const [concepto, setConcepto] = useState("Profilaxis y Destartraje");
  const [cantidad, setCantidad] = useState("1");
  const [precio, setPrecio] = useState("180");
  const [motivoAnular, setMotivoAnular] = useState("Error en razón social del cliente");

  const [guardando, setGuardando] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  async function cargar() {
    setLoading(true);
    try {
      const [rf, rp] = await Promise.all([fetch("/api/facturas"), fetch("/api/pacientes")]);
      const df = await rf.json();
      const dp = await rp.json();
      setFacturas(df.facturas ?? []);
      setPacientes(dp.pacientes ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const subtotal = Number(cantidad || 0) * Number(precio || 0);

  const vigentes = facturas.filter((f) => f.ESTADO === "VIGENTE");
  const totalVigente = vigentes.reduce((acc, f) => acc + Number(f.TOTAL || 0), 0);
  const anuladasCount = facturas.filter((f) => f.ESTADO === "ANULADA").length;
  const ticketPromedio = vigentes.length > 0 ? totalVigente / vigentes.length : 0;

  const filtradas = facturas.filter((f) => {
    const q = filtro.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      f.NRO_FACTURA,
      f.RAZON_SOCIAL,
      f.NIT_CI_CLIENTE,
      f.PACIENTE,
      f.METODO_PAGO,
      f.ESTADO,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  async function descargarPdf(f: FacturaRow) {
    setPdfId(f.ID_FACTURA);
    try {
      await downloadInvoicePdf(f);
      setFeedback({
        ok: true,
        msg: `PDF de la factura ${f.NRO_FACTURA} generado correctamente.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: `No se pudo generar el PDF: ${String(err)}`,
      });
    } finally {
      setPdfId(null);
    }
  }

  async function emitirFactura(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/facturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accion: "EMITIR",
          id_paciente: Number(idPaciente),
          nit_ci_cliente: nitCliente,
          razon_social: razonSocial,
          metodo_pago: metodoPago,
          concepto,
          cantidad: Number(cantidad),
          precio_unitario: Number(precio),
          id_usuario: 3,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error || "Error al emitir factura" });
      } else {
        setFeedback({
          ok: true,
          msg: `Factura #${data.id_factura} emitida en Oracle (RT06 · Arco XOR verificado).`,
        });
        await cargar();
      }
    } catch (err) {
      setFeedback({ ok: false, msg: String(err) });
    } finally {
      setGuardando(false);
    }
  }

  async function anularFactura(e: React.FormEvent) {
    e.preventDefault();
    if (!modalAnular) return;
    setGuardando(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/facturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accion: "ANULAR",
          id_factura: modalAnular.ID_FACTURA,
          motivo_anulacion: motivoAnular,
          id_usuario: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error || "Error al anular factura" });
      } else {
        setFeedback({
          ok: true,
          msg: `Factura #${modalAnular.ID_FACTURA} anulada correctamente vía RT07 (RN12).`,
        });
        await cargar();
      }
    } catch (err) {
      setFeedback({ ok: false, msg: String(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Facturación</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={cargar}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Actualizar
          </Button>
          <Button size="sm" onClick={() => { setFeedback(null); setModalEmitir(true); }}>
            <Plus className="h-3.5 w-3.5" />
            Emitir Factura (RT06)
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            "flex items-start gap-2 rounded-xl border p-3 text-xs",
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          )}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{feedback.msg}</span>
        </div>
      )}

      {/* Indicadores de facturación */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Comprobantes totales"
          value={facturas.length}
          helper="Registrados en el sistema"
          icon={<ReceiptText className="h-4 w-4" />}
        />
        <StatCard
          label="Total vigente"
          value={`Bs ${totalVigente.toFixed(2)}`}
          helper={`${vigentes.length} facturas vigentes`}
          icon={<BadgeDollarSign className="h-4 w-4" />}
          accent="emerald"
        />
        <StatCard
          label="Anuladas"
          value={anuladasCount}
          helper="Comprobantes inmutables"
          icon={<Ban className="h-4 w-4" />}
          accent="rose"
        />
        <StatCard
          label="Ticket promedio"
          value={`Bs ${ticketPromedio.toFixed(2)}`}
          helper="Promedio por factura vigente"
          icon={<CircleDollarSign className="h-4 w-4" />}
          accent="sky"
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ReceiptText className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Comprobantes emitidos</CardTitle>
          </div>
          <Badge tone="slate">{filtradas.length} de {facturas.length} registros</Badge>
        </CardHeader>

        <div className="border-b border-slate-100 px-5 py-3">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Buscar por N° factura, cliente, NIT o paciente..."
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        {loading ? (
          <div className="space-y-2.5 p-5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : filtradas.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-600">
              {facturas.length === 0
                ? "No hay facturas emitidas aún."
                : "Sin resultados para el filtro actual."}
            </p>
            {facturas.length === 0 && (
              <p className="mt-1 text-xs text-slate-400">
                Emite tu primer comprobante para comenzar.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-center align-middle">Nro. Factura</th>
                  <th className="px-4 py-3 text-center align-middle">Cliente / NIT</th>
                  <th className="px-4 py-3 text-center align-middle">Pago</th>
                  <th className="px-4 py-3 text-center align-middle">Total (Bs)</th>
                  <th className="px-4 py-3 text-center align-middle">Estado</th>
                  <th className="px-4 py-3 text-center align-middle">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtradas.map((f) => (
                  <tr key={f.ID_FACTURA} className="align-middle transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center align-middle">
                      <p className="font-mono font-semibold text-teal-800">{f.NRO_FACTURA}</p>
                      <p className="text-[10px] text-slate-400">{f.FECHA}</p>
                      {f.CUF && (
                        <p className="font-mono text-[10px] text-slate-400">CUF {f.CUF}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center align-middle">
                      <div className="flex flex-col items-center">
                        <span className="mb-1 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#0D7A72] to-[#14B8A6] font-display text-xs font-bold text-white ring-2 ring-teal-50">
                          {(f.RAZON_SOCIAL || "?").trim().split(" ").slice(0, 2).map((s) => s[0]).join("").toUpperCase()}
                        </span>
                        <p className="font-semibold text-slate-900">{f.RAZON_SOCIAL}</p>
                        <p className="text-[11px] text-slate-500">Paciente: {f.PACIENTE || "—"}</p>
                        <p className="font-mono text-[10px] text-slate-500">NIT {f.NIT_CI_CLIENTE}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center align-middle">
                      <Badge tone="slate">{f.METODO_PAGO}</Badge>
                    </td>
                    <td className="px-4 py-3 text-center align-middle font-display text-sm font-bold tabular-nums text-slate-900">
                      Bs {Number(f.TOTAL || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-center align-middle">
                      <Badge tone={f.ESTADO === "VIGENTE" ? "emerald" : "rose"}>
                        {f.ESTADO}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center align-middle">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModalPreview(f)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Ver
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pdfId === f.ID_FACTURA}
                          onClick={() => descargarPdf(f)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          {pdfId === f.ID_FACTURA ? "PDF..." : "PDF"}
                        </Button>
                        {f.ESTADO === "VIGENTE" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => {
                              setFeedback(null);
                              setModalAnular(f);
                            }}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Anular
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal Emitir RT06 */}
      <Modal
        open={modalEmitir}
        onClose={() => setModalEmitir(false)}
        title="Emitir Nueva Factura (RT06)"
        subtitle="PKG_FACTURACION_FINANZAS.prc_emitir_factura · Arco exclusivo XOR"
        icon={<ReceiptText className="h-4 w-4" />}
        size="lg"
      >
        <form onSubmit={emitirFactura} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Paciente</label>
              <DropdownSelect
                value={idPaciente}
                onChange={setIdPaciente}
                options={pacientes.map((p) => ({
                  value: String(p.ID_PACIENTE),
                  label: p.NOMBRE_COMPLETO,
                  description: p.NRO_EXPEDIENTE,
                }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Método de pago</label>
              <DropdownSelect
                value={metodoPago}
                onChange={setMetodoPago}
                options={[
                  { value: "QR", label: "QR Simple Bolivia" },
                  { value: "EFECTIVO", label: "Efectivo (Bs)" },
                  { value: "TARJETA", label: "Tarjeta Débito/Crédito" },
                  { value: "TRANSFERENCIA", label: "Transferencia Bancaria" },
                ]}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">NIT / CI Cliente</label>
              <Input value={nitCliente} onChange={(e) => setNitCliente(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Razón Social</label>
              <Input value={razonSocial} onChange={(e) => setRazonSocial(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">Tratamiento / Concepto</label>
              <Input value={concepto} onChange={(e) => setConcepto(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Cant.</label>
              <Input type="number" min={1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Precio (Bs)</label>
              <Input type="number" min={1} value={precio} onChange={(e) => setPrecio(e.target.value)} required />
            </div>
          </div>

          {feedback && (
            <div
              className={cn(
                "flex items-start gap-2 rounded-xl border p-3 text-xs",
                feedback.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              )}
            >
              {feedback.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="font-display text-sm font-bold text-[#0D7A72]">
              Total: Bs {subtotal.toFixed(2)}
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setModalEmitir(false)}>
                Cerrar
              </Button>
              <Button type="submit" disabled={guardando}>
                {guardando ? "Emitiendo..." : "Emitir en Oracle"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal Anular RT07 */}
      <Modal
        open={modalAnular !== null}
        onClose={() => setModalAnular(null)}
        title={`Anular Factura ${modalAnular?.NRO_FACTURA ?? ""}`}
        subtitle="Transacción RT07 · Una vez anulada es inmutable (RN12)"
        icon={<Ban className="h-4 w-4" />}
      >
        <form onSubmit={anularFactura} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Motivo oficial de anulación
            </label>
            <Input
              value={motivoAnular}
              onChange={(e) => setMotivoAnular(e.target.value)}
              required
            />
          </div>
          {feedback && (
            <div
              className={cn(
                "flex items-start gap-2 rounded-xl border p-3 text-xs",
                feedback.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              )}
            >
              {feedback.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalAnular(null)}>
              Cancelar
            </Button>
            <Button type="submit" variant="danger" disabled={guardando}>
              {guardando ? "Anulando..." : "Confirmar Anulación"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Vista previa del comprobante */}
      <Modal
        open={modalPreview !== null}
        onClose={() => setModalPreview(null)}
        title={`Comprobante ${modalPreview?.NRO_FACTURA ?? ""}`}
        icon={<ReceiptText className="h-4 w-4" />}
        size="xl"
      >
        {modalPreview && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-3">
                  <img src="/logo-clinica.webp" alt="Alba Dental" className="h-10 w-10 rounded-xl" />
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">Alba Dental</p>
                    <p className="text-[11px] text-slate-500">Clínica Odontológica Alba Dental S.R.L.</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-bold text-[#0D7A72]">{modalPreview.NRO_FACTURA}</p>
                  <Badge tone={modalPreview.ESTADO === "VIGENTE" ? "emerald" : "rose"}>
                    {modalPreview.ESTADO}
                  </Badge>
                </div>
              </div>
              <div className="mt-4 grid gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Cliente", modalPreview.RAZON_SOCIAL],
                  ["NIT / CI", modalPreview.NIT_CI_CLIENTE],
                  ["Paciente", modalPreview.PACIENTE || "—"],
                  ["Expediente", modalPreview.NRO_EXPEDIENTE || "—"],
                  ["CI paciente", modalPreview.PACIENTE_CI || "—"],
                  ["Teléfono", modalPreview.PACIENTE_TELEFONO || "—"],
                  ["Método de pago", modalPreview.METODO_PAGO],
                  ["CUF", modalPreview.CUF || "Pendiente de asignación"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {label}
                    </p>
                    <p className="mt-0.5 break-words text-xs font-semibold text-slate-900">
                      {value || "—"}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-center text-xs">
                  <thead className="bg-[#0D7A72] text-[11px] uppercase tracking-wider text-white">
                    <tr>
                      <th className="px-3.5 py-2.5 text-center align-middle">Concepto</th>
                      <th className="px-3.5 py-2.5 text-center align-middle">Cant.</th>
                      <th className="px-3.5 py-2.5 text-center align-middle">P. unit. (Bs)</th>
                      <th className="px-3.5 py-2.5 text-center align-middle">Subtotal (Bs)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(modalPreview.ITEMS && modalPreview.ITEMS.length > 0
                      ? modalPreview.ITEMS
                      : [
                          {
                            CONCEPTO: "Servicio odontológico",
                            CANTIDAD: 1,
                            PRECIO_UNITARIO: Number(modalPreview.TOTAL || 0),
                            SUBTOTAL: Number(modalPreview.TOTAL || 0),
                          },
                        ]
                    ).map((item, idx) => (
                      <tr key={idx} className={`align-middle ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/70"}`}>
                        <td className="px-3.5 py-2.5 text-center align-middle font-medium text-slate-800">
                          {item.CONCEPTO || "Servicio odontológico"}
                        </td>
                        <td className="px-3.5 py-2.5 text-center align-middle tabular-nums text-slate-600">
                          {Number(item.CANTIDAD || 0)}
                        </td>
                        <td className="px-3.5 py-2.5 text-center align-middle tabular-nums text-slate-600">
                          {Number(item.PRECIO_UNITARIO || 0).toFixed(2)}
                        </td>
                        <td className="px-3.5 py-2.5 text-center align-middle font-semibold tabular-nums text-slate-900">
                          {Number(item.SUBTOTAL ?? Number(item.CANTIDAD || 0) * Number(item.PRECIO_UNITARIO || 0)).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {modalPreview.ESTADO === "ANULADA" && modalPreview.MOTIVO_ANULACION && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <p className="font-semibold">Motivo de anulación</p>
                  <p className="mt-0.5">{modalPreview.MOTIVO_ANULACION}</p>
                </div>
              )}
              <div className="mt-4 flex items-center justify-between rounded-xl bg-teal-50/70 px-4 py-3 text-sm font-bold text-slate-900">
                <span>TOTAL PAGADO</span>
                <span className="font-display text-[#0D7A72]">
                  Bs {Number(modalPreview.TOTAL || 0).toFixed(2)}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => setModalPreview(null)}>Cerrar</Button>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Imprimir
              </Button>
              <Button disabled={pdfId === modalPreview.ID_FACTURA} onClick={() => descargarPdf(modalPreview)}>
                <Download className="h-3.5 w-3.5" />
                {pdfId === modalPreview.ID_FACTURA ? "Generando PDF..." : "Descargar PDF"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
