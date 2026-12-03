"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Clock,
  Plus,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Stethoscope,
  User,
  FileText,
} from "lucide-react";
import { Button, Card, Input, Badge, Skeleton } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { DateTimePicker } from "@/components/DateTimePicker";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";

export interface CitaRow {
  ID_CITA: number;
  ID_PACIENTE: number;
  ID_ODONTOLOGO: number;
  FECHA_HORA_INICIO: string;
  DURACION_MINUTOS: number;
  MOTIVO: string;
  ESTADO: string;
  PACIENTE: string;
  ODONTOLOGO: string;
  NRO_EXPEDIENTE: string;
}

interface PacienteOpt {
  ID_PACIENTE: number;
  NOMBRE_COMPLETO: string;
  NRO_EXPEDIENTE: string;
}

const ODONTOLOGOS = [
  { id: 1, nombre: "Dra. Valeria Rojas", especialidad: "Ortodoncia", dot: "bg-teal-500", ring: "ring-teal-500/20" },
  { id: 2, nombre: "Dr. Diego Torres", especialidad: "Endodoncia", dot: "bg-sky-500", ring: "ring-sky-500/20" },
  { id: 3, nombre: "Dra. Ana Paredes", especialidad: "Odontopediatría", dot: "bg-violet-500", ring: "ring-violet-500/20" },
  { id: 4, nombre: "Dr. Miguel Flores", especialidad: "Cirugía Bucal", dot: "bg-amber-500", ring: "ring-amber-500/20" },
];

const ESTADO_STYLE: Record<
  string,
  { bg: string; text: string; border: string; accent: string; badge: "sky" | "teal" | "amber" | "emerald" | "rose" | "slate"; label: string }
> = {
  PROGRAMADA: {
    bg: "bg-sky-50/95 hover:bg-sky-100/90",
    text: "text-sky-950",
    border: "border-sky-200/80",
    accent: "border-l-sky-500",
    badge: "sky",
    label: "Programada",
  },
  CONFIRMADA: {
    bg: "bg-teal-50/95 hover:bg-teal-100/90",
    text: "text-teal-950",
    border: "border-teal-200/80",
    accent: "border-l-[#0D7A72]",
    badge: "teal",
    label: "Confirmada",
  },
  EN_ATENCION: {
    bg: "bg-amber-50/95 hover:bg-amber-100/90",
    text: "text-amber-950",
    border: "border-amber-200/80",
    accent: "border-l-amber-500",
    badge: "amber",
    label: "En atención",
  },
  ATENDIDA: {
    bg: "bg-emerald-50/95 hover:bg-emerald-100/90",
    text: "text-emerald-950",
    border: "border-emerald-200/80",
    accent: "border-l-emerald-500",
    badge: "emerald",
    label: "Atendida",
  },
  CANCELADA: {
    bg: "bg-rose-50/95 hover:bg-rose-100/90",
    text: "text-rose-900 line-through",
    border: "border-rose-200/80",
    accent: "border-l-rose-500",
    badge: "rose",
    label: "Cancelada",
  },
  NO_ASISTIO: {
    bg: "bg-slate-100/95 hover:bg-slate-200/80",
    text: "text-slate-700",
    border: "border-slate-200",
    accent: "border-l-slate-400",
    badge: "slate",
    label: "No asistió",
  },
};

const START_HOUR = 8;
const END_HOUR = 19; // 11 horas (08:00 - 19:00)
const TOTAL_MINS = (END_HOUR - START_HOUR) * 60; // 660 min
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

function hourLabel(h: number) {
  return `${String(h).padStart(2, "0")}:00`;
}

/**
 * Minutos desde medianoche según la hora guardada en Oracle.
 * `FECHA_HORA_INICIO` llega como ISO UTC ("2026-12-03T09:00:00.000Z") o sin
 * zona: se lee la hora tal como viene, sin pasar por la zona del navegador o
 * del servidor (que desplazaba la cita varias horas).
 */
function startMinutes(iso: string) {
  const m = /T(\d{2}):(\d{2})/.exec(iso ?? "");
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

function formatTimeRange(iso: string, dur: number) {
  const startMin = startMinutes(iso);
  const endMin = startMin + (dur || 40);
  const fmt = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return `${fmt(startMin)} – ${fmt(endMin)}`;
}

export function AgendaBoard() {
  const [citas, setCitas] = useState<CitaRow[]>([]);
  const [pacientes, setPacientes] = useState<PacienteOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [citaDetalle, setCitaDetalle] = useState<CitaRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [idPaciente, setIdPaciente] = useState("1");
  const [idOdontologo, setIdOdontologo] = useState("2");
  const [fechaHora, setFechaHora] = useState("2026-12-03T11:00");
  const [duracion, setDuracion] = useState("45");
  const [motivo, setMotivo] = useState("Control de endodoncia");

  async function cargarTodo() {
    setLoading(true);
    try {
      const [resCitas, resPac] = await Promise.all([
        fetch("/api/citas"),
        fetch("/api/pacientes"),
      ]);
      const dataCitas = await resCitas.json();
      const dataPac = await resPac.json();
      setCitas(dataCitas.citas ?? []);
      const pacList: PacienteOpt[] = dataPac.pacientes ?? [];
      setPacientes(pacList);
      if (pacList.length > 0 && !idPaciente) {
        setIdPaciente(String(pacList[0].ID_PACIENTE));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarTodo();
  }, []);

  function abrirSlot(odontologoId: number, hora: number) {
    setIdOdontologo(String(odontologoId));
    setFechaHora(`2026-12-03T${String(hora).padStart(2, "0")}:00`);
    setFeedback(null);
    setModalOpen(true);
  }

  async function programarCita(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_paciente: Number(idPaciente),
          id_odontologo: Number(idOdontologo),
          inicio: fechaHora,
          duracion: Number(duracion),
          motivo,
          id_usuario: 3,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error || "Error al programar cita" });
      } else {
        setFeedback({ ok: true, msg: `Cita #${data.id_cita} creada en Oracle vía RT01.` });
        await cargarTodo();
      }
    } catch (err) {
      setFeedback({ ok: false, msg: String(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    // Altura definida por viewport (no h-full): el envoltorio del AppShell es
    // `min-h-full` dentro de un <main> con scroll, así que h-full colapsaba y
    // la grilla quedaba comprimida en ~200 px. 100dvh - 5rem = header h-14 (56px)
    // + padding vertical del <main> py-3 (24px).
    <div className="flex h-[calc(100dvh-5rem)] min-h-[540px] w-full flex-col gap-3 overflow-hidden">
      {/* Cabecera + leyenda de estados */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Agenda</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-[11px] xl:flex">
            <span className="h-2 w-2 rounded-full bg-sky-500" />
            <span className="text-slate-600 mr-2">Programada</span>
            <span className="h-2 w-2 rounded-full bg-[#0D7A72]" />
            <span className="text-slate-600 mr-2">Confirmada</span>
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-slate-600 mr-2">En atención</span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-slate-600">Atendida</span>
          </div>

          <Button variant="outline" size="sm" onClick={cargarTodo}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Actualizar
          </Button>
          <Button size="sm" onClick={() => { setFeedback(null); setModalOpen(true); }}>
            <Plus className="h-3.5 w-3.5" />
            Nueva Cita (RT01)
          </Button>
        </div>
      </div>

      {/* Calendario full-height ocupando todo el body */}
      {loading ? (
        <Card className="flex-1 p-5 space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-[calc(100%-60px)] w-full" />
        </Card>
      ) : (
        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1 overflow-x-auto">
            <div className="flex min-w-[880px] flex-1 flex-col">
              {/* Cabecera fija de odontólogos */}
              <div className="flex shrink-0 border-b border-slate-200/80 bg-slate-50/80">
                <div className="flex h-14 w-16 shrink-0 items-center justify-center border-r border-slate-200/70 text-slate-400">
                  <Clock className="h-4 w-4" />
                </div>
                {ODONTOLOGOS.map((odo, idx) => {
                  const count = citas.filter((c) => c.ID_ODONTOLOGO === odo.id).length;
                  return (
                    <div
                      key={odo.id}
                      className={cn(
                        "flex h-14 flex-1 items-center justify-between px-4",
                        idx > 0 && "border-l border-slate-200/70"
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full ring-4", odo.dot, odo.ring)} />
                          <span className="font-display truncate text-xs font-bold text-slate-900">
                            {odo.nombre}
                          </span>
                        </div>
                        <p className="pl-[18px] text-[11px] text-slate-500">{odo.especialidad}</p>
                      </div>
                      <Badge tone={count > 0 ? "teal" : "slate"}>{count}</Badge>
                    </div>
                  );
                })}
              </div>

              {/* Cuerpo horario proporcional a toda la altura disponible */}
              <div className="flex min-h-0 flex-1">
                {/* Eje horario */}
                <div className="relative flex w-16 shrink-0 flex-col border-r border-slate-200/70 bg-white">
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="flex flex-1 items-start justify-end border-t border-slate-100 pr-2.5 pt-1.5 text-[11px] font-semibold tabular-nums text-slate-400 first:border-t-0"
                    >
                      {hourLabel(h)}
                    </div>
                  ))}
                </div>

                {/* Columnas por odontólogo */}
                {ODONTOLOGOS.map((odo, idx) => {
                  const items = citas.filter((c) => c.ID_ODONTOLOGO === odo.id);
                  return (
                    <div
                      key={odo.id}
                      className={cn(
                        "relative flex flex-1 flex-col bg-white",
                        idx > 0 && "border-l border-slate-200/70"
                      )}
                    >
                      {/* Slots horarios interactivos con guía de media hora.
                          flex-1 (no height: %) para que cada hora ocupe 1/11 de
                          la columna sin depender de una altura % resuelta. */}
                      {HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => abrirSlot(odo.id, h)}
                          className="group relative block w-full flex-1 border-t border-slate-100 text-left transition-colors first:border-t-0 hover:bg-teal-50/45"
                          title={`Agendar con ${odo.nombre} a las ${hourLabel(h)}`}
                        >
                          {/* Línea sutil de media hora (:30) */}
                          <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100" />
                          <span className="pointer-events-none absolute right-2 top-1 hidden rounded-md bg-[#0D7A72]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D7A72] group-hover:inline-block">
                            + Agendar {hourLabel(h)}
                          </span>
                        </button>
                      ))}

                      {/* Tarjetas de citas reales desde Oracle */}
                      {items.map((c) => {
                        const startMin = startMinutes(c.FECHA_HORA_INICIO);
                        const offsetMin = Math.max(0, Math.min(TOTAL_MINS, startMin - START_HOUR * 60));
                        const dur = Math.max(30, c.DURACION_MINUTOS || 40);
                        const topPct = (offsetMin / TOTAL_MINS) * 100;
                        // Sin desbordar la columna: la tarjeta nunca pasa el 100%.
                        const heightPct = Math.min((dur / TOTAL_MINS) * 100, Math.max(0, 100 - topPct));
                        const st = ESTADO_STYLE[c.ESTADO] ?? ESTADO_STYLE.PROGRAMADA;

                        return (
                          <button
                            key={c.ID_CITA}
                            type="button"
                            onClick={() => setCitaDetalle(c)}
                            // minHeight 44px: la altura proporcional a 30-45 min
                            // (7-9% de la columna) dejaba la tarjeta en ~12-25 px
                            // y el contenido quedaba recortado (franja ilegible).
                            style={{ top: `calc(${topPct}% + 2px)`, height: `calc(${heightPct}% - 4px)`, minHeight: 44 }}
                            className={cn(
                              "absolute inset-x-2 z-10 flex flex-col justify-center overflow-hidden rounded-xl border border-l-4 px-3 py-1 text-left shadow-xs transition-all hover:z-20 hover:shadow-md",
                              st.bg,
                              st.text,
                              st.border,
                              st.accent
                            )}
                          >
                            <div className="flex items-center justify-between gap-2 leading-tight">
                              <span className="font-display truncate text-xs font-bold">
                                {c.PACIENTE}
                              </span>
                              <span className="shrink-0 rounded-md bg-white/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                                {formatTimeRange(c.FECHA_HORA_INICIO, c.DURACION_MINUTOS)}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2 leading-tight">
                              <span className="truncate text-[11px] opacity-85">
                                {c.MOTIVO}
                              </span>
                              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide opacity-75">
                                {st.label}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Modal unificado de Nueva Cita (RT01) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Programar Nueva Cita"
        subtitle="Transacción RT01 · Validación anti-solapamiento RN04"
        icon={<CalendarDays className="h-4 w-4" />}
      >
        <form onSubmit={programarCita} className="space-y-3.5">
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
            <label className="mb-1 block text-xs font-medium text-slate-600">Odontólogo</label>
            <DropdownSelect
              value={idOdontologo}
              onChange={setIdOdontologo}
              options={ODONTOLOGOS.map((o) => ({
                value: String(o.id),
                label: o.nombre,
                description: o.especialidad,
              }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Fecha y hora</label>
              <DateTimePicker
                mode="datetime"
                value={fechaHora}
                onChange={setFechaHora}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Duración (min)</label>
              <DropdownSelect
                value={duracion}
                onChange={setDuracion}
                options={[
                  { value: "30", label: "30 minutos" },
                  { value: "45", label: "45 minutos" },
                  { value: "60", label: "60 minutos (1 h)" },
                  { value: "90", label: "90 minutos (1.5 h)" },
                ]}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Motivo de consulta</label>
            <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} required />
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
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Validando en Oracle..." : "Confirmar Cita"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal unificado de Detalle de Cita */}
      <Modal
        open={citaDetalle !== null}
        onClose={() => setCitaDetalle(null)}
        title={citaDetalle ? `Cita #${citaDetalle.ID_CITA} · ${citaDetalle.PACIENTE}` : ""}
        subtitle={citaDetalle ? `${citaDetalle.ODONTOLOGO} · ${formatTimeRange(citaDetalle.FECHA_HORA_INICIO, citaDetalle.DURACION_MINUTOS)}` : ""}
        icon={<CalendarDays className="h-4 w-4" />}
      >
        {citaDetalle && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                  <User className="h-3 w-3" /> Paciente
                </p>
                <p className="mt-1 text-xs font-bold text-slate-900">{citaDetalle.PACIENTE}</p>
                <p className="font-mono text-[10px] text-teal-700">{citaDetalle.NRO_EXPEDIENTE}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                  <Clock className="h-3 w-3" /> Estado y Duración
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge tone={(ESTADO_STYLE[citaDetalle.ESTADO] ?? ESTADO_STYLE.PROGRAMADA).badge}>
                    {citaDetalle.ESTADO}
                  </Badge>
                  <span className="text-xs font-semibold text-slate-700">
                    {citaDetalle.DURACION_MINUTOS} min
                  </span>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                <FileText className="h-3 w-3" /> Motivo de consulta
              </p>
              <p className="mt-1 text-xs font-medium text-slate-800">{citaDetalle.MOTIVO}</p>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setCitaDetalle(null)}>
                Cerrar
              </Button>
              <Link href="/atenciones">
                <Button>
                  <Stethoscope className="h-3.5 w-3.5" />
                  Abrir Odontograma
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
