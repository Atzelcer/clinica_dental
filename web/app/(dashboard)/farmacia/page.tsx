"use client";

import { useEffect, useState } from "react";
import {
  Pill,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  CalendarClock,
  Package,
  Eye,
  FileCheck2,
} from "lucide-react";
import { Card, CardHeader, CardTitle, Badge, Button, Input, Skeleton } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { DateTimePicker } from "@/components/DateTimePicker";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";
import { imagenProducto } from "@/lib/productoImg";
import { RecetasPanel } from "@/components/RecetasPanel";

interface StockRow {
  ID_PRODUCTO: number;
  CODIGO: string;
  NOMBRE: string;
  STOCK_ACTUAL: number;
  STOCK_MINIMO: number;
  FECHA_VENCIMIENTO: string | null;
  ESTADO_VENCIMIENTO: string;
  ESTADO_STOCK: string;
}



export default function FarmaciaPage() {
  const [stock, setStock] = useState<StockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalModo, setModalModo] = useState<"ENTRADA" | "SALIDA" | null>(null);
  const [tab, setTab] = useState<"inventario" | "recetas">("inventario");

  const [idProducto, setIdProducto] = useState("1");
  const [cantidad, setCantidad] = useState("10");
  const [costo, setCosto] = useState("18.50");
  const [vencimiento, setVencimiento] = useState("2028-06-30");
  const [motivo, setMotivo] = useState("USO_CONSULTORIO");
  const [guardando, setGuardando] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [seleccionado, setSeleccionado] = useState<StockRow | null>(null);

  async function cargar() {
    setLoading(true);
    try {
      const res = await fetch("/api/farmacia");
      const data = await res.json();
      const rows: StockRow[] = data.stock ?? [];
      setStock(rows);
      if (rows.length > 0 && !idProducto) setIdProducto(String(rows[0].ID_PRODUCTO));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  async function ejecutarMovimiento(e: React.FormEvent) {
    e.preventDefault();
    if (!modalModo) return;
    setGuardando(true);
    setFeedback(null);
    try {
      const body =
        modalModo === "ENTRADA"
          ? {
              tipo: "ENTRADA",
              id_producto: Number(idProducto),
              id_proveedor: 1,
              cantidad: Number(cantidad),
              costo_unitario: Number(costo),
              fecha_vencimiento: vencimiento,
              id_usuario: 1,
            }
          : {
              tipo: "SALIDA",
              id_producto: Number(idProducto),
              cantidad: Number(cantidad),
              motivo,
              id_usuario: 1,
            };
      const res = await fetch("/api/farmacia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error || "Error en operación de inventario" });
      } else {
        setFeedback({
          ok: true,
          msg:
            modalModo === "ENTRADA"
              ? "Compra registrada y egreso contabilizado."
              : "Salida descontada correctamente.",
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
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
          Farmacia
        </h1>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => { setTab("inventario"); cargar(); }}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors",
              tab === "inventario" ? "bg-[#0D7A72] text-white" : "text-slate-600 hover:bg-slate-100"
            )}
          >
            <Package className="h-3.5 w-3.5" />
            Inventario
          </button>
          <button
            type="button"
            onClick={() => setTab("recetas")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors",
              tab === "recetas" ? "bg-[#0D7A72] text-white" : "text-slate-600 hover:bg-slate-100"
            )}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Recetas
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={cargar}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Refrescar
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => { setFeedback(null); setModalModo("SALIDA"); }}
          >
            <ArrowUpFromLine className="h-3.5 w-3.5" />
            Salida (RT05)
          </Button>
          <Button
            size="sm"
            onClick={() => { setFeedback(null); setModalModo("ENTRADA"); }}
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            Compra (RT04)
          </Button>
        </div>
      </div>

      {tab === "inventario" ? (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Pill className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Existencias y control de caducidad</CardTitle>
          </div>
          <Badge tone="teal">{stock.length} registros</Badge>
        </CardHeader>
        {loading ? (
          <div className="space-y-2.5 p-5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-3 text-center align-middle">#</th>
                  <th className="px-4 py-3 text-center align-middle">Imagen</th>
                  <th className="px-4 py-3 text-center align-middle">Código</th>
                  <th className="px-4 py-3 text-center align-middle">Producto</th>
                  <th className="px-4 py-3 text-center align-middle">Stock Actual</th>
                  <th className="px-4 py-3 text-center align-middle">Mínimo</th>
                  <th className="px-4 py-3 text-center align-middle">Vencimiento</th>
                  <th className="px-4 py-3 text-center align-middle">Estado Stock</th>
                  <th className="px-4 py-3 text-center align-middle">Caducidad</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stock.map((l, idx) => (
                  <tr
                    key={l.ID_PRODUCTO}
                    onClick={() => setSeleccionado(l)}
                    title={`Ver detalle de ${l.NOMBRE}`}
                    className="cursor-pointer align-middle transition-colors hover:bg-teal-50/70"
                  >
                    <td className="px-3 py-3.5 text-center align-middle font-semibold tabular-nums text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle">
                      <img
                        src={imagenProducto(l.CODIGO)}
                        alt={l.NOMBRE}
                        className="mx-auto h-11 w-11 rounded-xl object-cover ring-1 ring-teal-900/10"
                      />
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle font-mono font-semibold text-teal-800">
                      {l.CODIGO}
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle font-semibold text-slate-900">
                      <p>{l.NOMBRE}</p>
                      <p className="mt-0.5 inline-flex items-center justify-center gap-1 text-[10px] font-medium text-teal-700">
                        <Eye className="h-3 w-3" />
                        Ver detalle
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle font-display text-sm font-bold tabular-nums text-slate-900">
                      {l.STOCK_ACTUAL}
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle tabular-nums text-slate-500">
                      {l.STOCK_MINIMO}
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle tabular-nums text-slate-600">
                      {l.FECHA_VENCIMIENTO ? String(l.FECHA_VENCIMIENTO).slice(0, 10) : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle">
                      <Badge tone={l.ESTADO_STOCK === "OK" ? "emerald" : "amber"}>
                        {l.ESTADO_STOCK}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-center align-middle">
                      <Badge
                        tone={
                          l.ESTADO_VENCIMIENTO === "OK"
                            ? "emerald"
                            : l.ESTADO_VENCIMIENTO === "VENCIDO"
                              ? "rose"
                              : "amber"
                        }
                      >
                        {l.ESTADO_VENCIMIENTO}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      ) : (
        <RecetasPanel />
      )}

      {/* Modal de detalle del medicamento (clic en la fila) */}
      <Modal
        open={seleccionado !== null}
        onClose={() => setSeleccionado(null)}
        title={seleccionado ? seleccionado.NOMBRE : "Detalle del medicamento"}
        subtitle={seleccionado ? `Código ${seleccionado.CODIGO} · ID ${seleccionado.ID_PRODUCTO}` : undefined}
        icon={<Pill className="h-4 w-4" />}
        size="lg"
      >
        {seleccionado && (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <img
                src={imagenProducto(seleccionado.CODIGO)}
                alt={seleccionado.NOMBRE}
                className="h-28 w-28 shrink-0 rounded-2xl object-cover ring-1 ring-teal-900/10"
              />
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <h4 className="font-display text-lg font-bold text-slate-900">
                  {seleccionado.NOMBRE}
                </h4>
                <p className="mt-0.5 font-mono text-xs font-semibold text-teal-700">
                  {seleccionado.CODIGO}
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
                  <Badge tone={seleccionado.ESTADO_STOCK === "OK" ? "emerald" : "amber"}>
                    Stock: {seleccionado.ESTADO_STOCK}
                  </Badge>
                  <Badge
                    tone={
                      seleccionado.ESTADO_VENCIMIENTO === "OK"
                        ? "emerald"
                        : seleccionado.ESTADO_VENCIMIENTO === "VENCIDO"
                          ? "rose"
                          : "amber"
                    }
                  >
                    Caducidad: {seleccionado.ESTADO_VENCIMIENTO}
                  </Badge>
                </div>
              </div>
            </div>

            {seleccionado.ESTADO_VENCIMIENTO === "VENCIDO" && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Este medicamento está <strong>VENCIDO</strong>. No debe usarse en sillón dental
                  hasta revisar su disposición.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-center">
                <p className="flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                  <Package className="h-3 w-3" /> Stock actual
                </p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900">
                  {seleccionado.STOCK_ACTUAL}
                  <span className="text-xs font-semibold text-slate-400"> u.</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-center">
                <p className="flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                  <CalendarClock className="h-3 w-3" /> Vencimiento
                </p>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-900">
                  {seleccionado.FECHA_VENCIMIENTO
                    ? String(seleccionado.FECHA_VENCIMIENTO).slice(0, 10)
                    : "—"}
                </p>
                <p className="text-[11px] text-slate-500">
                  Mínimo seguro: {seleccionado.STOCK_MINIMO} u.
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-slate-500">
                <span>Stock actual: {seleccionado.STOCK_ACTUAL}</span>
                <span className="text-slate-300">·</span>
                <span>Stock mínimo: {seleccionado.STOCK_MINIMO}</span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    seleccionado.ESTADO_STOCK === "OK"
                      ? "bg-gradient-to-r from-[#0D7A72] to-[#14B8A6]"
                      : "bg-amber-400"
                  )}
                  style={{
                    width: `${Math.max(
                      6,
                      Math.min(
                        100,
                        (seleccionado.STOCK_ACTUAL /
                          Math.max(seleccionado.STOCK_MINIMO * 4, 1)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <Button variant="outline" onClick={() => setSeleccionado(null)}>
                Cerrar
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setIdProducto(String(seleccionado.ID_PRODUCTO));
                  setFeedback(null);
                  setSeleccionado(null);
                  setModalModo("SALIDA");
                }}
              >
                <ArrowUpFromLine className="h-3.5 w-3.5" />
                Registrar salida
              </Button>
              <Button
                onClick={() => {
                  setIdProducto(String(seleccionado.ID_PRODUCTO));
                  setFeedback(null);
                  setSeleccionado(null);
                  setModalModo("ENTRADA");
                }}
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                Registrar compra
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal unificado de Compra RT04 / Salida RT05 */}
      <Modal
        open={modalModo !== null}
        onClose={() => setModalModo(null)}
        title={modalModo === "ENTRADA" ? "Registrar Compra (RT04)" : "Registrar Salida de Stock (RT05)"}
        subtitle={
          modalModo === "ENTRADA"
            ? "Actualiza stock + genera egreso financiero en una sola transacción"
            : "Descuenta existencias verificando stock suficiente (RN11)"
        }
        icon={
          modalModo === "ENTRADA" ? (
            <ArrowDownToLine className="h-4 w-4" />
          ) : (
            <ArrowUpFromLine className="h-4 w-4" />
          )
        }
      >
        <form onSubmit={ejecutarMovimiento} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Producto</label>
            <DropdownSelect
              value={idProducto}
              onChange={setIdProducto}
              options={stock.map((s) => ({
                value: String(s.ID_PRODUCTO),
                label: `${s.CODIGO} · ${s.NOMBRE}`,
                description: `Disponible: ${s.STOCK_ACTUAL} u.`,
              }))}
            />
          </div>

          {modalModo === "ENTRADA" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Cantidad</label>
                  <Input type="number" min={1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Costo unit. (Bs)</label>
                  <Input type="number" step="0.01" value={costo} onChange={(e) => setCosto(e.target.value)} required />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Fecha de vencimiento</label>
                <DateTimePicker mode="date" value={vencimiento} onChange={setVencimiento} />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Cantidad a descontar</label>
                <Input type="number" min={1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Motivo de salida</label>
                <DropdownSelect
                  value={motivo}
                  onChange={setMotivo}
                  options={[
                    { value: "USO_CONSULTORIO", label: "Uso en consultorio" },
                    { value: "VENTA", label: "Venta" },
                    { value: "AJUSTE", label: "Ajuste de inventario" },
                    { value: "DEVOLUCION", label: "Devolución / merma" },
                    { value: "BAJA_VENCIMIENTO", label: "Baja por vencimiento" },
                  ]}
                />
              </div>
            </>
          )}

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
            <Button type="button" variant="outline" onClick={() => setModalModo(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? "Procesando..." : "Confirmar Movimiento"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
