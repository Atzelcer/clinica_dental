"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Ban,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  Download,
  Landmark,
  Minus,
  Plus,
  QrCode,
  ReceiptText,
  TrendingDown,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { Badge, Button, Input, Skeleton } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { imagenProducto } from "@/lib/productoImg";
import { Modal } from "@/components/Modal";
import { DateTimePicker } from "@/components/DateTimePicker";
import { downloadInvoicePdf } from "@/lib/invoicePdf";
import { cn } from "@/lib/utils";

export interface ClienteRow {
  ID_PACIENTE: number;
  NRO_EXPEDIENTE: string;
  CI: string;
  NOMBRE: string;
  TELEFONO?: string | null;
  PENDIENTE: number;
  PAGADO: number;
  FACTURAS: number;
}
export interface OdontologoRow {
  ID: number;
  NOMBRE: string;
  ESPECIALIDAD?: string | null;
}
export interface ProductoRow {
  ID_PRODUCTO: number;
  CODIGO: string;
  NOMBRE: string;
  PRECIO: number;
  STOCK_ACTUAL: number;
}

interface Pendiente {
  ID_ATENCION: number;
  NRO_LINEA: number;
  TRATAMIENTO: string;
  PIEZA_FDI?: number | null;
  PRECIO: number;
  FECHA: string;
}
interface FacturaFicha {
  ID_FACTURA: number;
  NRO_FACTURA: string;
  NIT_CI_CLIENTE: string;
  RAZON_SOCIAL: string;
  METODO_PAGO: string;
  TOTAL: number;
  ESTADO: string;
  FECHA: string;
  PACIENTE: string;
  [k: string]: unknown;
}
interface Ficha {
  paciente: { ID_PACIENTE: number; NRO_EXPEDIENTE: string; CI: string; NOMBRE: string; TELEFONO?: string; ALERGIAS?: string };
  pendientes: Pendiente[];
  facturas: FacturaFicha[];
  citas: { ID_CITA: number; ODONTOLOGO: string; MOTIVO: string; ESTADO: string; FECHA: string }[];
}

export const bs = (n: number) =>
  `Bs ${Number(n || 0).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const METODOS: { clave: string; label: string; icono: LucideIcon }[] = [
  { clave: "EFECTIVO", label: "Efectivo", icono: Banknote },
  { clave: "TARJETA", label: "Tarjeta", icono: CreditCard },
  { clave: "TRANSFERENCIA", label: "Transferencia", icono: Landmark },
  { clave: "QR", label: "QR", icono: QrCode },
];

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

function Aviso({ msg }: { msg: string | null }) {
  return msg ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{msg}</p> : null;
}

async function pedirFicha(id: number): Promise<Ficha> {
  const r = await fetch(`/api/caja/cliente?id_paciente=${id}`, { cache: "no-store" });
  const j = await r.json();
  if (!r.ok) throw new (globalThis.Error)(j.error || "No se pudo cargar al cliente.");
  return j;
}

/* ───────────────────────── Nuevo cobro ───────────────────────── */
export function CobroModal({
  open,
  onClose,
  clientes,
  productos,
  idInicial,
  onHecho,
}: {
  open: boolean;
  onClose: () => void;
  clientes: ClienteRow[];
  productos: ProductoRow[];
  idInicial: number | null;
  onHecho: () => void;
}) {
  const [idPac, setIdPac] = useState("");
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [cargandoFicha, setCargandoFicha] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [carrito, setCarrito] = useState<{ id: number; cantidad: number }[]>([]);
  const [metodo, setMetodo] = useState("EFECTIVO");
  const [nit, setNit] = useState("");
  const [razon, setRazon] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecha, setHecha] = useState<FacturaFicha | null>(null);

  useEffect(() => {
    if (!open) return;
    setIdPac(idInicial ? String(idInicial) : "");
    setFicha(null);
    setSel(new Set());
    setCarrito([]);
    setMetodo("EFECTIVO");
    setNit("");
    setRazon("");
    setError(null);
    setHecha(null);
  }, [open, idInicial]);

  useEffect(() => {
    if (!open || !idPac) return;
    let vivo = true;
    setCargandoFicha(true);
    pedirFicha(Number(idPac))
      .then((f) => {
        if (!vivo) return;
        setFicha(f);
        setSel(new Set(f.pendientes.map((p) => `${p.ID_ATENCION}-${p.NRO_LINEA}`)));
        setNit(f.paciente.CI ?? "");
        setRazon(f.paciente.NOMBRE ?? "");
      })
      .catch((e) => vivo && setError(e.message))
      .finally(() => vivo && setCargandoFicha(false));
    return () => {
      vivo = false;
    };
  }, [open, idPac]);

  const total = useMemo(() => {
    const t = (ficha?.pendientes ?? [])
      .filter((p) => sel.has(`${p.ID_ATENCION}-${p.NRO_LINEA}`))
      .reduce((a, p) => a + Number(p.PRECIO), 0);
    const pr = carrito.reduce((a, c) => {
      const prod = productos.find((x) => x.ID_PRODUCTO === c.id);
      return a + (prod ? Number(prod.PRECIO) * c.cantidad : 0);
    }, 0);
    return t + pr;
  }, [ficha, sel, carrito, productos]);

  function cambiarCantidad(id: number, delta: number) {
    const prod = productos.find((p) => p.ID_PRODUCTO === id);
    setCarrito((c) =>
      c.map((x) =>
        x.id === id ? { ...x, cantidad: Math.min(Number(prod?.STOCK_ACTUAL ?? 99), Math.max(1, x.cantidad + delta)) } : x
      )
    );
  }

  async function cobrar(e: React.FormEvent) {
    e.preventDefault();
    if (!idPac) {
      setError("Selecciona al cliente.");
      return;
    }
    if (!ficha) return;
    setGuardando(true);
    setError(null);
    try {
      const r = await fetch("/api/caja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accion: "cobrar",
          id_paciente: Number(idPac),
          nit_ci_cliente: nit,
          razon_social: razon,
          metodo_pago: metodo,
          tratamientos: ficha.pendientes
            .filter((p) => sel.has(`${p.ID_ATENCION}-${p.NRO_LINEA}`))
            .map((p) => ({ id_atencion: p.ID_ATENCION, nro_linea: p.NRO_LINEA })),
          productos: carrito.map((c) => ({ id_producto: c.id, cantidad: c.cantidad })),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new (globalThis.Error)(j.error || "No se pudo registrar el cobro.");
      const nueva = await pedirFicha(Number(idPac));
      setHecha(nueva.facturas.find((f) => f.ID_FACTURA === j.id_factura) ?? nueva.facturas[0] ?? null);
      onHecho();
    } catch (err) {
      setError(err instanceof (globalThis.Error) ? err.message : "Error al cobrar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={hecha ? "Cobro registrado" : "Nuevo cobro"}
      subtitle={hecha ? undefined : "Cobra tratamientos pendientes o productos y emite la factura"}
      icon={<ReceiptText className="h-4 w-4" />}
      size="xl"
    >
      {hecha ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <div>
            <p className="font-display text-lg font-bold text-slate-900">{bs(hecha.TOTAL)}</p>
            <p className="text-xs text-slate-500">
              Factura <span className="font-mono font-semibold">{hecha.NRO_FACTURA}</span> · {hecha.METODO_PAGO} · {hecha.RAZON_SOCIAL}
            </p>
          </div>
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Cerrar
            </Button>
            <Button onClick={() => downloadInvoicePdf(hecha as never)}>
              <Download className="h-3.5 w-3.5" />
              Descargar factura PDF
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={cobrar} className="space-y-4">
          <Campo label="Cliente (paciente)">
            <DropdownSelect
              value={idPac}
              onChange={setIdPac}
              placeholder="Seleccionar cliente..."
              options={clientes.map((c) => ({
                value: String(c.ID_PACIENTE),
                label: c.NOMBRE ?? "",
                description: `${c.NRO_EXPEDIENTE}${Number(c.PENDIENTE) > 0 ? ` · debe ${bs(c.PENDIENTE)}` : ""}`,
              }))}
            />
          </Campo>

          {cargandoFicha && <Skeleton className="h-20 w-full" />}

          {ficha && (
            <>
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Tratamientos pendientes de cobro</p>
                {ficha.pendientes.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-400">
                    Este cliente no tiene tratamientos por cobrar. Puedes cobrar productos de farmacia.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {ficha.pendientes.map((p) => {
                      const k = `${p.ID_ATENCION}-${p.NRO_LINEA}`;
                      return (
                        <label key={k} className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#0D7A72]"
                            checked={sel.has(k)}
                            onChange={() =>
                              setSel((s) => {
                                const n = new Set(s);
                                if (n.has(k)) n.delete(k);
                                else n.add(k);
                                return n;
                              })
                            }
                          />
                          <span className="flex-1 text-xs">
                            <span className="font-semibold text-slate-900">{p.TRATAMIENTO}</span>
                            {p.PIEZA_FDI ? <span className="text-slate-500"> · pieza {p.PIEZA_FDI}</span> : null}
                            <span className="block text-[10px] text-slate-400">Atención del {p.FECHA}</span>
                          </span>
                          <span className="font-display text-xs font-bold tabular-nums text-slate-900">{bs(p.PRECIO)}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Productos de farmacia (opcional)</p>
                {productos.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-400">Sin productos con stock.</p>
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 p-1.5">
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {productos.map((p) => {
                        const en = carrito.some((c) => c.id === p.ID_PRODUCTO);
                        return (
                          <button
                            key={p.ID_PRODUCTO}
                            type="button"
                            disabled={en}
                            onClick={() => {
                              setCarrito((c) => (c.some((x) => x.id === p.ID_PRODUCTO) ? c : [...c, { id: p.ID_PRODUCTO, cantidad: 1 }]));
                            }}
                            className={cn(
                              "flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors",
                              en
                                ? "cursor-default border-teal-200 bg-teal-50/70"
                                : "border-slate-200 hover:border-[#0D7A72] hover:bg-teal-50/60"
                            )}
                          >
                            <img src={imagenProducto(p.CODIGO)} alt={p.NOMBRE} className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-slate-200" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold text-slate-900">{p.NOMBRE}</span>
                              <span className="block text-[10px] text-slate-500">
                                {bs(p.PRECIO)} · stock {p.STOCK_ACTUAL}
                              </span>
                            </span>
                            {en ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <Plus className="h-4 w-4 shrink-0 text-[#0D7A72]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {carrito.length > 0 && (
                  <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {carrito.map((c) => {
                      const p = productos.find((x) => x.ID_PRODUCTO === c.id);
                      if (!p) return null;
                      return (
                        <div key={c.id} className="flex items-center gap-3 px-3 py-2">
                          <img src={imagenProducto(p.CODIGO)} alt={p.NOMBRE} className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-slate-200" />
                          <span className="flex-1 text-xs font-semibold text-slate-900">{p.NOMBRE}</span>
                          <div className="flex items-center gap-1">
                            <Button type="button" size="sm" variant="outline" onClick={() => cambiarCantidad(c.id, -1)}>
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-7 text-center text-xs font-semibold tabular-nums">{c.cantidad}</span>
                            <Button type="button" size="sm" variant="outline" onClick={() => cambiarCantidad(c.id, 1)}>
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <span className="w-20 text-right font-display text-xs font-bold tabular-nums">{bs(Number(p.PRECIO) * c.cantidad)}</span>
                          <button type="button" onClick={() => setCarrito((x) => x.filter((i) => i.id !== c.id))} className="text-slate-400 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Campo label="NIT / CI de facturación">
                  <Input required value={nit} onChange={(e) => setNit(e.target.value)} />
                </Campo>
                <Campo label="Razón social">
                  <Input required value={razon} onChange={(e) => setRazon(e.target.value)} />
                </Campo>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Método de pago</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {METODOS.map((m) => {
                    const Icono = m.icono;
                    return (
                      <button
                        key={m.clave}
                        type="button"
                        onClick={() => setMetodo(m.clave)}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors",
                          metodo === m.clave
                            ? "border-[#0D7A72] bg-teal-50 text-[#0D7A72]"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <Icono className="h-4 w-4" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Aviso msg={error} />

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div>
                  <p className="text-[11px] text-slate-500">Total a cobrar</p>
                  <p className="font-display text-xl font-bold tabular-nums text-[#0D7A72]">{bs(total)}</p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={onClose}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={guardando || total <= 0}>
                    <Banknote className="h-3.5 w-3.5" />
                    {guardando ? "Registrando…" : "Cobrar y emitir factura"}
                  </Button>
                </div>
              </div>
            </>
          )}
          {!ficha && <Aviso msg={error} />}
        </form>
      )}
    </Modal>
  );
}

/* ───────────────────────── Nueva cita ───────────────────────── */
function fechaHoraInicial() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T10:00`;
}

export function CitaModal({
  open,
  onClose,
  clientes,
  odontologos,
  idInicial,
  onHecho,
}: {
  open: boolean;
  onClose: () => void;
  clientes: ClienteRow[];
  odontologos: OdontologoRow[];
  idInicial: number | null;
  onHecho: () => void;
}) {
  const [idPac, setIdPac] = useState("");
  const [idOdo, setIdOdo] = useState("");
  const [fechaHora, setFechaHora] = useState(fechaHoraInicial());
  const [duracion, setDuracion] = useState("30");
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setIdPac(idInicial ? String(idInicial) : "");
    setIdOdo(odontologos[0] ? String(odontologos[0].ID) : "");
    setFechaHora(fechaHoraInicial());
    setDuracion("30");
    setMotivo("");
    setError(null);
    setOk(null);
  }, [open, idInicial, odontologos]);

  async function programar(e: React.FormEvent) {
    e.preventDefault();
    if (!idPac) {
      setError("Selecciona al cliente.");
      return;
    }
    if (!idOdo) {
      setError("Selecciona al odontólogo.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      const r = await fetch("/api/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_paciente: Number(idPac),
          id_odontologo: Number(idOdo),
          inicio: fechaHora,
          duracion: Number(duracion),
          motivo,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new (globalThis.Error)(String(j.error || "No se pudo programar la cita.").replace(/^ORA-\d+:\s*/, "").split("\n")[0]);
      setOk(`Cita #${j.id_cita} programada correctamente.`);
      onHecho();
    } catch (err) {
      setError(err instanceof (globalThis.Error) ? err.message : "Error al programar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nueva cita" subtitle="Programa la cita del cliente sin solapamientos" icon={<CalendarPlus className="h-4 w-4" />} size="lg">
      {ok ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <p className="text-sm font-semibold text-slate-900">{ok}</p>
          <Button onClick={onClose}>Listo</Button>
        </div>
      ) : (
        <form onSubmit={programar} className="space-y-3">
          <Campo label="Cliente (paciente)">
            <DropdownSelect
              value={idPac}
              onChange={setIdPac}
              placeholder="Seleccionar cliente..."
              options={clientes.map((c) => ({
                value: String(c.ID_PACIENTE),
                label: c.NOMBRE ?? "",
                description: c.NRO_EXPEDIENTE ?? "",
              }))}
            />
          </Campo>
          <Campo label="Odontólogo">
            <DropdownSelect
              value={idOdo}
              onChange={setIdOdo}
              placeholder="Seleccionar odontólogo..."
              options={odontologos.map((o) => ({
                value: String(o.ID),
                label: o.NOMBRE ?? "",
                description: o.ESPECIALIDAD ?? undefined,
              }))}
            />
          </Campo>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Fecha y hora">
              <DateTimePicker mode="datetime" value={fechaHora} onChange={setFechaHora} />
            </Campo>
            <Campo label="Duración">
              <DropdownSelect
                value={duracion}
                onChange={setDuracion}
                options={[
                  { value: "30", label: "30 minutos" },
                  { value: "45", label: "45 minutos" },
                  { value: "60", label: "60 minutos" },
                  { value: "90", label: "90 minutos" },
                ]}
              />
            </Campo>
          </div>
          <Campo label="Motivo de consulta">
            <Input required value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. Control, limpieza, dolor de muela…" />
          </Campo>
          <Aviso msg={error} />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              <CalendarPlus className="h-3.5 w-3.5" />
              {guardando ? "Programando…" : "Programar cita"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/* ───────────────────────── Egreso ───────────────────────── */
export function EgresoModal({ open, onClose, onHecho }: { open: boolean; onClose: () => void; onHecho: () => void }) {
  const [categoria, setCategoria] = useState("INSUMOS");
  const [monto, setMonto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCategoria("INSUMOS");
      setMonto("");
      setDescripcion("");
      setError(null);
    }
  }, [open]);

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const r = await fetch("/api/caja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "egreso", categoria, monto: Number(monto), descripcion }),
      });
      const j = await r.json();
      if (!r.ok) throw new (globalThis.Error)(j.error || "No se pudo registrar el egreso.");
      onHecho();
      onClose();
    } catch (err) {
      setError(err instanceof (globalThis.Error) ? err.message : "Error.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Registrar egreso" subtitle="Salida de dinero de la caja" icon={<TrendingDown className="h-4 w-4" />} size="md">
      <form onSubmit={registrar} className="space-y-3">
        <Campo label="Categoría">
          <DropdownSelect
            value={categoria}
            onChange={setCategoria}
            options={["INSUMOS", "SERVICIOS BÁSICOS", "SUELDOS", "ALQUILER", "LABORATORIO", "MANTENIMIENTO", "OTROS"].map((c) => ({
              value: c,
              label: c.charAt(0) + c.slice(1).toLowerCase(),
            }))}
          />
        </Campo>
        <Campo label="Monto (Bs)">
          <Input required type="number" min="0.01" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} />
        </Campo>
        <Campo label="Descripción">
          <Input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Detalle del gasto" />
        </Campo>
        <Aviso msg={error} />
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            Registrar egreso
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ───────────────────────── Ficha del cliente ───────────────────────── */
export function ClienteModal({
  cliente,
  onClose,
  onCobrar,
  onCita,
  onAnulada,
}: {
  cliente: ClienteRow | null;
  onClose: () => void;
  onCobrar: (id: number) => void;
  onCita: (id: number) => void;
  onAnulada: () => void;
}) {
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [anulando, setAnulando] = useState<FacturaFicha | null>(null);
  const [motivo, setMotivo] = useState("");
  const [trabajando, setTrabajando] = useState(false);

  const id = cliente?.ID_PACIENTE;
  useEffect(() => {
    if (!id) return;
    setFicha(null);
    setError(null);
    setAnulando(null);
    pedirFicha(id)
      .then(setFicha)
      .catch((e) => setError(e.message));
  }, [id]);

  async function anular() {
    if (!anulando || !id) return;
    setTrabajando(true);
    try {
      const r = await fetch("/api/facturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "ANULAR", id_factura: anulando.ID_FACTURA, motivo_anulacion: motivo }),
      });
      const j = await r.json();
      if (!r.ok) throw new (globalThis.Error)(String(j.error || "No se pudo anular.").replace(/^ORA-\d+:\s*/, "").split("\n")[0]);
      setAnulando(null);
      setMotivo("");
      setFicha(await pedirFicha(id));
      onAnulada();
    } catch (e) {
      setError(e instanceof (globalThis.Error) ? e.message : "Error.");
    } finally {
      setTrabajando(false);
    }
  }

  const pendiente = ficha?.pendientes.reduce((a, p) => a + Number(p.PRECIO), 0) ?? 0;

  return (
    <Modal
      open={!!cliente}
      onClose={onClose}
      title={cliente?.NOMBRE ?? "Cliente"}
      subtitle={cliente ? `${cliente.NRO_EXPEDIENTE} · CI ${cliente.CI}${cliente.TELEFONO ? ` · ${cliente.TELEFONO}` : ""}` : undefined}
      icon={<ReceiptText className="h-4 w-4" />}
      size="xl"
    >
      {!ficha && !error && <Skeleton className="h-32 w-full" />}
      <Aviso msg={error} />
      {ficha && cliente && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-2 py-2">
              <p className="text-[10px] text-amber-700">Por cobrar</p>
              <p className="font-display text-sm font-bold tabular-nums text-amber-800">{bs(pendiente)}</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-2">
              <p className="text-[10px] text-emerald-700">Pagado</p>
              <p className="font-display text-sm font-bold tabular-nums text-emerald-800">{bs(cliente.PAGADO)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2">
              <p className="text-[10px] text-slate-500">Facturas</p>
              <p className="font-display text-sm font-bold tabular-nums text-slate-800">{cliente.FACTURAS}</p>
            </div>
          </div>
          {ficha.paciente.ALERGIAS && <Badge tone="rose">Alergias: {ficha.paciente.ALERGIAS}</Badge>}

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => onCobrar(cliente.ID_PACIENTE)}>
              <Banknote className="h-3.5 w-3.5" />
              Cobrar
            </Button>
            <Button variant="secondary" onClick={() => onCita(cliente.ID_PACIENTE)}>
              <CalendarPlus className="h-3.5 w-3.5" />
              Registrar cita
            </Button>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Historial de pagos</p>
            {ficha.facturas.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-400">Sin facturas todavía.</p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {ficha.facturas.map((f) => (
                  <div key={f.ID_FACTURA} className="flex flex-wrap items-center gap-3 px-3 py-2 text-xs">
                    <span className="font-mono font-semibold text-slate-800">{f.NRO_FACTURA}</span>
                    <span className="text-slate-500">{f.FECHA}</span>
                    <span className="text-slate-500">{f.METODO_PAGO}</span>
                    <span className="ml-auto font-display font-bold tabular-nums">{bs(f.TOTAL)}</span>
                    <Badge tone={f.ESTADO === "VIGENTE" ? "emerald" : "rose"}>{f.ESTADO === "VIGENTE" ? "Vigente" : "Anulada"}</Badge>
                    <Button size="sm" variant="outline" title="Descargar PDF" onClick={() => downloadInvoicePdf(f as never)}>
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                    {f.ESTADO === "VIGENTE" && (
                      <Button size="sm" variant="outline" title="Anular factura" onClick={() => { setAnulando(f); setMotivo(""); }}>
                        <Ban className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {anulando && (
            <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
              <p className="text-xs font-semibold text-rose-800">Anular factura {anulando.NRO_FACTURA}</p>
              <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo de anulación (obligatorio)" />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setAnulando(null)}>
                  Cancelar
                </Button>
                <Button size="sm" variant="danger" disabled={trabajando || !motivo.trim()} onClick={anular}>
                  Confirmar anulación
                </Button>
              </div>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Últimas citas</p>
            {ficha.citas.length === 0 ? (
              <p className="text-xs text-slate-400">Sin citas registradas.</p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {ficha.citas.map((c) => (
                  <div key={c.ID_CITA} className="flex flex-wrap items-center gap-3 px-3 py-2 text-xs">
                    <span className="font-mono text-slate-700">{c.FECHA}</span>
                    <span className="text-slate-600">{c.ODONTOLOGO}</span>
                    <span className="flex-1 text-slate-500">{c.MOTIVO}</span>
                    <Badge tone="slate">{c.ESTADO}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
