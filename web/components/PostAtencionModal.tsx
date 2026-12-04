"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  Pill,
  FileDown,
  ClipboardCheck,
  Ban,
  FolderOpen,
  BedDouble,
} from "lucide-react";
import { Modal } from "@/components/Modal";
import { Badge, Button, Input } from "@/components/ui";
import { cn } from "@/lib/utils";
import { descargarCertificadoPdf, descargarRecetaPdf } from "@/lib/documentosPdf";

export interface ResultadoAtencion {
  id_atencion: number;
  paciente: { id: number; nombre: string; ci: string; expediente: string; alergias: string | null };
  odontologo: string;
  fecha: string;
  certificado: { id: number; numero: string; tipo: string; contenido: string };
}

interface Medicamento {
  ID_PRODUCTO: number;
  CODIGO: string;
  NOMBRE: string;
  CATEGORIA: string;
  STOCK_ACTUAL: number;
  VENCIMIENTO: string;
  VENCIDO: number;
}

type Decision = "recetar" | "nodar";
interface Seleccion {
  decision: Decision;
  dosis: string;
  frecuencia: string;
  duracion: string;
}

const POSOLOGIA: Record<string, { dosis: string; frecuencia: string; duracion: string }> = {
  Antibioticos: { dosis: "1 cápsula/tableta", frecuencia: "Cada 8 horas", duracion: "7 días" },
  "Analgésicos": { dosis: "1 tableta", frecuencia: "Cada 8 horas", duracion: "3 días" },
  "Antialérgicos": { dosis: "1 tableta", frecuencia: "Cada 24 horas", duracion: "3 días" },
  "Antisépticos": { dosis: "Enjuague de 15 ml", frecuencia: "Cada 12 horas", duracion: "7 días" },
};

// Palabras que, si aparecen en las alergias del paciente, desaconsejan el medicamento.
const CLAVES_ALERGIA: Record<string, string[]> = {
  "MED-AMOX": ["penicilina", "amoxicilina", "betalact", "beta-lact"],
  "MED-IBUPRO": ["ibuprofeno", "aine", "antiinflamatorio", "antiinflamatorios"],
  "MED-DICLO": ["diclofenaco", "aine", "antiinflamatorio", "antiinflamatorios"],
  "MED-PARA": ["paracetamol"],
  "MED-CETI": ["cetirizina"],
  "MED-CLOR": ["clorhexidina"],
};

function contraindicado(m: Medicamento, alergias: string | null): string | null {
  const a = (alergias ?? "").toLowerCase();
  if (!a || a.includes("ninguna")) return null;
  const claves = [...(CLAVES_ALERGIA[m.CODIGO] ?? []), m.NOMBRE.split(" ")[0].toLowerCase()];
  const hit = claves.find((k) => a.includes(k));
  return hit ? `Alergia registrada: ${alergias}` : null;
}

export function PostAtencionModal({
  resultado,
  onClose,
}: {
  resultado: ResultadoAtencion | null;
  onClose: () => void;
}) {
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [meds, setMeds] = useState<Medicamento[]>([]);
  const [sel, setSel] = useState<Record<number, Seleccion>>({});
  const [indicaciones, setIndicaciones] = useState("");
  const [dias, setDias] = useState("");
  const [reposo, setReposo] = useState<{ numero: string; dias: number; contenido: string } | null>(null);
  const [receta, setReceta] = useState<{
    numero: string;
    items: { nombre: string; dosis: string; frecuencia: string; duracion: string }[];
    indicaciones: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  // Cada vez que llega un resultado nuevo se reinicia el asistente.
  useEffect(() => {
    if (!resultado) return;
    setPaso(1);
    setSel({});
    setIndicaciones("");
    setDias("");
    setReposo(null);
    setReceta(null);
    setError(null);
    fetch("/api/recetas/emitir")
      .then((r) => r.json())
      .then((d) => setMeds(d.medicamentos ?? []))
      .catch(() => setMeds([]));
  }, [resultado]);

  const grupos = useMemo(() => {
    const out: Record<string, Medicamento[]> = {};
    for (const m of meds) (out[m.CATEGORIA] ??= []).push(m);
    return out;
  }, [meds]);

  if (!resultado) return null;
  const r = resultado;
  const aRecetar = Object.entries(sel).filter(([, s]) => s.decision === "recetar");
  const aNoDar = Object.entries(sel).filter(([, s]) => s.decision === "nodar");

  function decidir(m: Medicamento, d: Decision) {
    setSel((prev) => {
      if (prev[m.ID_PRODUCTO]?.decision === d) {
        const { [m.ID_PRODUCTO]: _quitar, ...resto } = prev;
        void _quitar;
        return resto;
      }
      const base = POSOLOGIA[m.CATEGORIA] ?? { dosis: "1 unidad", frecuencia: "Cada 8 horas", duracion: "3 días" };
      return { ...prev, [m.ID_PRODUCTO]: { ...(prev[m.ID_PRODUCTO] ?? base), decision: d } };
    });
  }

  function editar(id: number, campo: "dosis" | "frecuencia" | "duracion", valor: string) {
    setSel((prev) => ({ ...prev, [id]: { ...prev[id], [campo]: valor } }));
  }

  async function emitirReposo() {
    const n = Number(dias);
    if (!n || n < 1) {
      setError("Indica los días de reposo (mínimo 1).");
      return;
    }
    setTrabajando(true);
    setError(null);
    try {
      const contenido = `Se certifica que el/la paciente ${r.paciente.nombre} (C.I. ${r.paciente.ci}) requiere reposo por ${n} día(s) a partir del ${r.fecha.slice(0, 10)} por la atención odontológica recibida en Alba Dental.`;
      const res = await fetch("/api/certificados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_atencion: r.id_atencion, tipo: "REPOSO", dias: n, contenido }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "No se pudo emitir el reposo.");
      setReposo({ numero: `CERT-${String(d.id_certificado).padStart(6, "0")}`, dias: n, contenido });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setTrabajando(false);
    }
  }

  async function guardarReceta() {
    setTrabajando(true);
    setError(null);
    try {
      const items = aRecetar.map(([id, s]) => ({
        id_producto: Number(id),
        dosis: s.dosis,
        frecuencia: s.frecuencia,
        duracion: s.duracion,
      }));
      const nombre = (id: string) => meds.find((m) => m.ID_PRODUCTO === Number(id))?.NOMBRE ?? id;
      const res = await fetch("/api/recetas/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_atencion: r.id_atencion,
          indicaciones,
          items,
          no_dar: aNoDar.map(([id]) => nombre(id)),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "No se pudo guardar la receta.");
      setReceta({
        numero: d.numero,
        indicaciones:
          indicaciones +
          (aNoDar.length ? `${indicaciones ? "\n" : ""}NO ADMINISTRAR: ${aNoDar.map(([id]) => nombre(id)).join(", ")}.` : ""),
        items: aRecetar.map(([id, s]) => ({
          nombre: nombre(id),
          dosis: s.dosis,
          frecuencia: s.frecuencia,
          duracion: s.duracion,
        })),
      });
      setPaso(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setTrabajando(false);
    }
  }

  const docPaciente = { nombre: r.paciente.nombre, ci: r.paciente.ci, expediente: r.paciente.expediente };
  const pasos = [
    { n: 1, label: "Certificado" },
    { n: 2, label: "Medicamentos" },
    { n: 3, label: "Resumen" },
  ] as const;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Atención #${r.id_atencion} guardada`}
      subtitle={`${r.paciente.nombre} · Exp. ${r.paciente.expediente}`}
      icon={<ClipboardCheck className="h-4 w-4" />}
      size="xl"
    >
      {/* Indicador de pasos */}
      <div className="mb-4 flex items-center gap-2">
        {pasos.map((p, i) => (
          <div key={p.n} className="flex flex-1 items-center gap-2">
            <div
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                paso >= p.n ? "bg-[#0D7A72] text-white" : "bg-slate-100 text-slate-400"
              )}
            >
              {paso > p.n ? <CheckCircle2 className="h-3.5 w-3.5" /> : p.n}
            </div>
            <span className={cn("text-[11px] font-semibold", paso >= p.n ? "text-slate-800" : "text-slate-400")}>
              {p.label}
            </span>
            {i < pasos.length - 1 && <div className="h-px flex-1 bg-slate-200" />}
          </div>
        ))}
      </div>

      <div className="max-h-[62vh] overflow-y-auto pr-1">
        {/* PASO 1: certificado */}
        {paso === 1 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <Award className="h-4 w-4" />
                  Certificado de asistencia generado y registrado
                </p>
                <Badge tone="emerald">{r.certificado.numero}</Badge>
              </div>
              <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">{r.certificado.contenido}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() =>
                  descargarCertificadoPdf({
                    numero: r.certificado.numero,
                    tipo: "ASISTENCIA",
                    fecha: r.fecha,
                    contenido: r.certificado.contenido,
                    paciente: docPaciente,
                    odontologo: r.odontologo,
                  })
                }
              >
                <FileDown className="h-3.5 w-3.5" />
                Descargar PDF
              </Button>
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <BedDouble className="h-4 w-4 text-[#0D7A72]" />
                ¿Indicar reposo? (opcional)
              </p>
              {reposo ? (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-teal-50 p-2 text-xs text-teal-800">
                  <span>
                    Reposo de {reposo.dias} día(s) registrado · <b>{reposo.numero}</b>
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      descargarCertificadoPdf({
                        numero: reposo.numero,
                        tipo: "REPOSO",
                        diasReposo: reposo.dias,
                        fecha: r.fecha,
                        contenido: reposo.contenido,
                        paciente: docPaciente,
                        odontologo: r.odontologo,
                      })
                    }
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </Button>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    placeholder="Días de reposo"
                    value={dias}
                    onChange={(e) => setDias(e.target.value)}
                    className="max-w-[160px]"
                  />
                  <Button variant="secondary" size="sm" onClick={emitirReposo} disabled={trabajando}>
                    Guardar certificado de reposo
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PASO 2: medicamentos */}
        {paso === 2 && (
          <div className="space-y-3">
            {r.paciente.alergias && !/ninguna/i.test(r.paciente.alergias) && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <b>Alergias del paciente:</b> {r.paciente.alergias}. Los medicamentos relacionados aparecen marcados.
                </span>
              </div>
            )}
            <p className="text-[11px] text-slate-500">
              Marca cada medicamento como <b className="text-emerald-700">Recetar</b> o{" "}
              <b className="text-rose-700">No dar</b>. Los marcados como &quot;No dar&quot; quedan escritos en la receta
              como no administrar.
            </p>

            {Object.entries(grupos).map(([cat, lista]) => (
              <div key={cat}>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">{cat}</p>
                <div className="space-y-1.5">
                  {lista.map((m) => {
                    const s = sel[m.ID_PRODUCTO];
                    const alerta = contraindicado(m, r.paciente.alergias);
                    const sinStock = m.STOCK_ACTUAL <= 0 || m.VENCIDO === 1;
                    return (
                      <div
                        key={m.ID_PRODUCTO}
                        className={cn(
                          "rounded-xl border p-2.5 transition-colors",
                          s?.decision === "recetar" && "border-emerald-300 bg-emerald-50/50",
                          s?.decision === "nodar" && "border-rose-300 bg-rose-50/50",
                          !s && "border-slate-200 bg-white"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900">{m.NOMBRE}</p>
                            <p className="text-[10px] text-slate-500">
                              Stock {m.STOCK_ACTUAL} · Vence {m.VENCIMIENTO}
                              {sinStock && (
                                <span className="ml-1 font-semibold text-rose-600">
                                  · {m.VENCIDO === 1 ? "Vencido" : "Sin stock"}
                                </span>
                              )}
                            </p>
                            {alerta && (
                              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                                <AlertTriangle className="h-3 w-3" />
                                {alerta}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => decidir(m, "recetar")}
                              disabled={sinStock}
                              className={cn(
                                "flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                                s?.decision === "recetar"
                                  ? "bg-emerald-600 text-white ring-emerald-600"
                                  : "bg-white text-emerald-700 ring-emerald-300 hover:bg-emerald-50"
                              )}
                            >
                              <Pill className="h-3 w-3" />
                              Recetar
                            </button>
                            <button
                              type="button"
                              onClick={() => decidir(m, "nodar")}
                              className={cn(
                                "flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors",
                                s?.decision === "nodar"
                                  ? "bg-rose-600 text-white ring-rose-600"
                                  : "bg-white text-rose-700 ring-rose-300 hover:bg-rose-50"
                              )}
                            >
                              <Ban className="h-3 w-3" />
                              No dar
                            </button>
                          </div>
                        </div>
                        {s?.decision === "recetar" && (
                          <div className="mt-2 grid gap-2 sm:grid-cols-3">
                            <Input value={s.dosis} onChange={(e) => editar(m.ID_PRODUCTO, "dosis", e.target.value)} placeholder="Dosis" />
                            <Input
                              value={s.frecuencia}
                              onChange={(e) => editar(m.ID_PRODUCTO, "frecuencia", e.target.value)}
                              placeholder="Frecuencia"
                            />
                            <Input
                              value={s.duracion}
                              onChange={(e) => editar(m.ID_PRODUCTO, "duracion", e.target.value)}
                              placeholder="Duración"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Indicaciones generales (opcional)</label>
              <textarea
                value={indicaciones}
                onChange={(e) => setIndicaciones(e.target.value)}
                rows={2}
                placeholder="Ej.: evitar alimentos duros por 24 horas, mantener higiene bucal…"
                className="w-full resize-none rounded-xl border border-slate-200 p-2.5 text-xs focus:border-[#0D7A72] focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>
        )}

        {/* PASO 3: resumen */}
        {paso === 3 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4" />
                Todo quedó registrado en el historial clínico de {r.paciente.nombre}
              </p>
              <ul className="mt-2 space-y-1">
                <li>
                  Atención <b>#{r.id_atencion}</b> con odontograma FDI
                </li>
                <li>
                  Certificado de asistencia <b>{r.certificado.numero}</b>
                </li>
                {reposo && (
                  <li>
                    Certificado de reposo <b>{reposo.numero}</b> ({reposo.dias} día/s)
                  </li>
                )}
                <li>{receta ? <>Receta <b>{receta.numero}</b> con {receta.items.length} medicamento(s)</> : "Sin receta de medicamentos"}</li>
              </ul>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  descargarCertificadoPdf({
                    numero: r.certificado.numero,
                    tipo: "ASISTENCIA",
                    fecha: r.fecha,
                    contenido: r.certificado.contenido,
                    paciente: docPaciente,
                    odontologo: r.odontologo,
                  })
                }
              >
                <FileDown className="h-3.5 w-3.5" />
                Certificado PDF
              </Button>
              {receta && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    descargarRecetaPdf({
                      numero: receta.numero,
                      fecha: r.fecha,
                      indicaciones: receta.indicaciones,
                      paciente: docPaciente,
                      odontologo: r.odontologo,
                      items: receta.items,
                    })
                  }
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Receta PDF
                </Button>
              )}
              <Link
                href={`/mis-pacientes?id=${r.paciente.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Ver carpeta del paciente
              </Link>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">{error}</p>
      )}

      {/* Botones de acción */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        {paso === 1 && (
          <>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cerrar sin receta
            </Button>
            <Button size="sm" onClick={() => setPaso(2)}>
              Continuar: medicamentos
            </Button>
          </>
        )}
        {paso === 2 && (
          <>
            <Button variant="ghost" size="sm" onClick={() => setPaso(1)}>
              Atrás
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPaso(3)}>
                No recetar nada
              </Button>
              <Button size="sm" onClick={guardarReceta} disabled={trabajando || aRecetar.length === 0}>
                {trabajando ? "Guardando…" : `Guardar receta (${aRecetar.length})`}
              </Button>
            </div>
          </>
        )}
        {paso === 3 && (
          <>
            <span />
            <Button size="sm" onClick={onClose}>
              Finalizar
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}
