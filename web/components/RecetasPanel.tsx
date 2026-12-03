"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  FileCheck2,
  FileText,
  Pill,
  RefreshCw,
  Search,
  ShieldCheck,
  PackageCheck,
} from "lucide-react";
import { Badge, type BadgeTone, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton, StatCard } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { imagenProducto } from "@/lib/productoImg";
import { cn } from "@/lib/utils";

interface RecetaRow {
  ID_RECETA: number;
  NUMERO_RECETA: string;
  INDICACIONES?: string | null;
  ESTADO: string;
  FECHA_EMISION: string;
  FECHA_DISPENSACION?: string | null;
  NRO_EXPEDIENTE: string;
  CI_PACIENTE: string;
  PACIENTE: string;
  ODONTOLOGO: string;
  ITEMS: number;
}
interface DetalleItem {
  CODIGO: string;
  NOMBRE: string;
  CATEGORIA?: string | null;
  DOSIS: string;
  FRECUENCIA: string;
  DURACION?: string | null;
  STOCK_ACTUAL: number;
  VENCIMIENTO?: string | null;
  ESTADO_VENCIMIENTO: string;
  ESTADO_STOCK: string;
}

const ESTADO_TONO: Record<string, BadgeTone> = { EMITIDA: "amber", ENTREGADA: "emerald", ANULADA: "rose" };
const ESTADO_LABEL: Record<string, string> = { EMITIDA: "Emitida", ENTREGADA: "Entregada", ANULADA: "Anulada" };

export function RecetasPanel() {
  const [recetas, setRecetas] = useState<RecetaRow[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const [ver, setVer] = useState<RecetaRow | null>(null);
  const [items, setItems] = useState<DetalleItem[]>([]);
  const [cargandoVer, setCargandoVer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const r = await fetch("/api/recetas", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No se pudieron cargar las recetas.");
      setRecetas(j.recetas ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de carga.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const abrir = useCallback(async (r: RecetaRow) => {
    setVer(r);
    setOk(null);
    setCargandoVer(true);
    try {
      const j = await fetch(`/api/recetas?id=${r.ID_RECETA}`, { cache: "no-store" }).then((x) => x.json());
      if (j.error) throw new Error(j.error);
      setVer(j.receta);
      setItems(j.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la receta.");
    } finally {
      setCargandoVer(false);
    }
  }, []);

  async function accion(tipo: "entregar" | "anular") {
    if (!ver) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/recetas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: tipo, id_receta: ver.ID_RECETA }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No se pudo completar la acción.");
      setOk(tipo === "entregar" ? "Receta entregada. Stock descontado." : "Receta anulada.");
      await cargar();
      const j2 = await fetch(`/api/recetas?id=${ver.ID_RECETA}`, { cache: "no-store" }).then((x) => x.json());
      if (j2.receta) setVer(j2.receta);
      if (j2.items) setItems(j2.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
    } finally {
      setBusy(false);
    }
  }

  function verificar(e: React.FormEvent) {
    e.preventDefault();
    const t = q.trim().toUpperCase();
    if (!t) return;
    const r = recetas.find(
      (x) => x.NUMERO_RECETA.toUpperCase() === t || x.NUMERO_RECETA.toUpperCase().endsWith(t) || x.CI_PACIENTE === t
    );
    if (r) abrir(r);
    else setError(`No se encontró la receta ${t}.`);
  }

  const filtradas = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return recetas;
    return recetas.filter(
      (r) =>
        r.NUMERO_RECETA.toLowerCase().includes(t) ||
        r.PACIENTE?.toLowerCase().includes(t) ||
        r.CI_PACIENTE?.toLowerCase().includes(t) ||
        r.NRO_EXPEDIENTE?.toLowerCase().includes(t)
    );
  }, [recetas, q]);

  const emitidas = recetas.filter((r) => r.ESTADO === "EMITIDA").length;
  const entregadas = recetas.filter((r) => r.ESTADO === "ENTREGADA").length;
  const orden = (r: DetalleItem) =>
    r.ESTADO_VENCIMIENTO === "VENCIDO" ? 0 : r.ESTADO_STOCK === "STOCK_BAJO" ? 1 : 2;

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">{error}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Recetas emitidas" value={emitidas} helper="Esperando dispensa" icon={<FileCheck2 className="h-4 w-4" />} accent="amber" />
        <StatCard label="Entregadas" value={entregadas} helper="Medicamentos dispensados" icon={<PackageCheck className="h-4 w-4" />} accent="emerald" />
        <StatCard label="Total recetas" value={recetas.length} helper="Recetas electrónicas" icon={<FileText className="h-4 w-4" />} />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Comprobar receta electrónica</CardTitle>
          </div>
          <Badge tone="teal">Verifica origen, stock y caducidad</Badge>
        </CardHeader>
        <CardContent>
          <form onSubmit={verificar} className="flex flex-wrap items-end gap-2">
            <label className="min-w-56 flex-1 space-y-1">
              <span className="text-[11px] font-semibold text-slate-600">Número de receta, CI o expediente</span>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej. REC-000001" />
            </label>
            <Button type="submit" variant="secondary">
              <Search className="h-3.5 w-3.5" />
              Verificar
            </Button>
            <Button type="button" variant="outline" onClick={cargar} disabled={cargando}>
              <RefreshCw className={cn("h-3.5 w-3.5", cargando && "animate-spin")} />
              Actualizar
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Pill className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Recetas electrónicas</CardTitle>
          </div>
          <Badge tone="teal">{filtradas.length} recetas</Badge>
        </CardHeader>
        <CardContent className="p-0">
          {cargando && recetas.length === 0 ? (
            <div className="space-y-2 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtradas.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {q ? "Sin resultados con ese criterio." : "Todavía no hay recetas electrónicas. Se crean desde la atención clínica."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-center align-middle">#</th>
                    <th className="px-3 py-2.5 text-center align-middle">Receta</th>
                    <th className="px-3 py-2.5 text-center align-middle">Paciente</th>
                    <th className="px-3 py-2.5 text-center align-middle">Odontólogo</th>
                    <th className="px-3 py-2.5 text-center align-middle">Emitida</th>
                    <th className="px-3 py-2.5 text-center align-middle">Medicamentos</th>
                    <th className="px-3 py-2.5 text-center align-middle">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtradas.map((r, i) => (
                    <tr key={r.ID_RECETA} className="cursor-pointer align-middle hover:bg-slate-50/60" onClick={() => abrir(r)}>
                      <td className="px-3 py-2.5 text-center align-middle tabular-nums text-slate-400">{i + 1}</td>
                      <td className="px-3 py-2.5 text-center align-middle font-mono font-semibold text-slate-800">{r.NUMERO_RECETA}</td>
                      <td className="px-3 py-2.5 text-center align-middle">
                        <p className="font-semibold text-slate-900">{r.PACIENTE}</p>
                        <p className="font-mono text-[10px] text-slate-400">{r.NRO_EXPEDIENTE} · CI {r.CI_PACIENTE}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center align-middle text-slate-600">{r.ODONTOLOGO}</td>
                      <td className="px-3 py-2.5 text-center align-middle font-mono text-slate-500">{r.FECHA_EMISION}</td>
                      <td className="px-3 py-2.5 text-center align-middle tabular-nums text-slate-600">{r.ITEMS}</td>
                      <td className="px-3 py-2.5 text-center align-middle">
                        <Badge tone={ESTADO_TONO[r.ESTADO] ?? "slate"}>{ESTADO_LABEL[r.ESTADO] ?? r.ESTADO}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={!!ver}
        onClose={() => setVer(null)}
        title={ver ? `Receta ${ver.NUMERO_RECETA}` : ""}
        subtitle={ver ? `${ver.PACIENTE} · ${ver.ODONTOLOGO} · emitida ${ver.FECHA_EMISION}` : undefined}
        icon={<FileCheck2 className="h-4 w-4" />}
        size="xl"
      >
        {!ver || cargandoVer ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5">
              <Badge tone={ESTADO_TONO[ver.ESTADO] ?? "slate"}>{ESTADO_LABEL[ver.ESTADO] ?? ver.ESTADO}</Badge>
              {ver.FECHA_DISPENSACION && (
                <span className="text-xs text-slate-500">Entregada: {ver.FECHA_DISPENSACION}</span>
              )}
              {ver.INDICACIONES && <p className="w-full text-xs text-slate-600">Indicaciones: {ver.INDICACIONES}</p>}
            </div>

            <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {items.length === 0 ? (
                <p className="text-center text-xs text-slate-400">La receta no tiene medicamentos.</p>
              ) : (
                items
                  .slice()
                  .sort((a, b) => orden(b) - orden(a))
                  .map((it) => {
                    const vencido = it.ESTADO_VENCIMIENTO === "VENCIDO";
                    const pronto = it.ESTADO_VENCIMIENTO === "VENCE_PRONTO";
                    const bajo = it.ESTADO_STOCK === "STOCK_BAJO";
                    const listo = !vencido && Number(it.STOCK_ACTUAL) > 0;
                    return (
                      <div key={it.CODIGO} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
                        <img
                          src={imagenProducto(it.CODIGO)}
                          alt={it.NOMBRE}
                          className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-slate-200"
                        />
                        <div className="min-w-44 flex-1 text-left">
                          <p className="text-xs font-semibold text-slate-900">{it.NOMBRE}</p>
                          <p className="text-[11px] text-slate-500">
                            {it.DOSIS} · {it.FRECUENCIA}
                            {it.DURACION ? ` · ${it.DURACION}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={Number(it.STOCK_ACTUAL) > 0 ? "slate" : "rose"}>
                            Stock: {it.STOCK_ACTUAL}
                          </Badge>
                          {bajo && <Badge tone="amber">Stock bajo</Badge>}
                          {vencido && <Badge tone="rose">VENCIDO ({it.VENCIMIENTO})</Badge>}
                          {!vencido && pronto && <Badge tone="amber">Vence pronto ({it.VENCIMIENTO})</Badge>}
                          {!vencido && !pronto && <Badge tone="slate">Vence {it.VENCIMIENTO}</Badge>}
                        </div>
                        <span className="flex w-24 items-center justify-center gap-1 text-[11px] font-semibold">
                          {listo ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Listo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-600">
                              <Ban className="h-3.5 w-3.5" /> No entregable
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })
              )}
            </div>

            {items.some((it) => it.ESTADO_VENCIMIENTO === "VENCIDO" || Number(it.STOCK_ACTUAL) <= 0) && ver.ESTADO === "EMITIDA" && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                Hay medicamentos vencidos o sin stock: la entrega será rechazada por Oracle hasta regularizar el inventario.
              </p>
            )}
            {ok && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{ok}</p>
            )}

            {ver.ESTADO === "EMITIDA" && (
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" disabled={busy} onClick={() => accion("anular")}>
                  <Ban className="h-3.5 w-3.5 text-rose-600" />
                  Anular receta
                </Button>
                <Button disabled={busy} onClick={() => accion("entregar")}>
                  <PackageCheck className="h-3.5 w-3.5" />
                  {busy ? "Entregando…" : "Entregar medicamentos"}
                </Button>
              </div>
            )}
            <p className="text-center text-[10px] text-slate-400">La entrega descuenta 1 unidad por medicamento (RN13).</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
