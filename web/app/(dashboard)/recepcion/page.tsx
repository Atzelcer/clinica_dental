"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  CalendarPlus,
  Check,
  CircleCheckBig,
  Clock,
  RefreshCw,
  Search,
  Stethoscope,
  UserPlus,
  UserRoundCheck,
  UserRoundX,
  Users,
  X,
} from "lucide-react";
import { Badge, type BadgeTone, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton, StatCard } from "@/components/ui";

interface CitaRow {
  ID_CITA: number;
  PACIENTE: string;
  ODONTOLOGO: string;
  NRO_EXPEDIENTE: string;
  MOTIVO: string;
  ESTADO: string;
  DURACION_MINUTOS: number;
  HORA: string;
  FECHA: string;
}

interface PacienteRow {
  ID_PACIENTE: number;
  NRO_EXPEDIENTE: string;
  CI: string;
  NOMBRE_COMPLETO: string;
  TELEFONO?: string | null;
  ALERGIAS?: string | null;
}

const ESTADOS: Record<string, { label: string; tone: BadgeTone }> = {
  PROGRAMADA: { label: "Programada", tone: "sky" },
  CONFIRMADA: { label: "Confirmada", tone: "teal" },
  EN_ATENCION: { label: "En consulta", tone: "amber" },
  ATENDIDA: { label: "Atendida", tone: "emerald" },
  CANCELADA: { label: "Cancelada", tone: "rose" },
  NO_ASISTIO: { label: "No asistió", tone: "slate" },
};

function fechaLocal(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fechaLarga(d = new Date()) {
  const t = d.toLocaleDateString("es-BO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function RecepcionPage() {
  const [hoy, setHoy] = useState<CitaRow[]>([]);
  const [proximas, setProximas] = useState<CitaRow[]>([]);
  const [totalPacientes, setTotalPacientes] = useState(0);
  const [pacientes, setPacientes] = useState<PacienteRow[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [trabajando, setTrabajando] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [r, p] = await Promise.all([
        fetch(`/api/recepcion?fecha=${fechaLocal()}`, { cache: "no-store" }).then((x) => x.json()),
        fetch("/api/pacientes", { cache: "no-store" }).then((x) => x.json()),
      ]);
      if (r.error) throw new Error(r.error);
      setHoy(r.hoy ?? []);
      setProximas(r.proximas ?? []);
      setTotalPacientes(r.pacientes ?? 0);
      setPacientes(p.pacientes ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la recepción.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cambiarEstado(id: number, estado: string) {
    setTrabajando(id);
    try {
      const r = await fetch("/api/citas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_cita: id, estado }),
      }).then((x) => x.json());
      if (r.error) throw new Error(r.error);
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo actualizar la cita.");
    } finally {
      setTrabajando(null);
    }
  }

  const stats = useMemo(() => {
    const cuenta = (e: string) => hoy.filter((c) => c.ESTADO === e).length;
    return {
      total: hoy.length,
      porConfirmar: cuenta("PROGRAMADA"),
      enConsulta: cuenta("EN_ATENCION"),
      atendidas: cuenta("ATENDIDA"),
    };
  }, [hoy]);

  const porOdontologo = useMemo(() => {
    const m = new Map<string, number>();
    hoy
      .filter((c) => c.ESTADO !== "CANCELADA")
      .forEach((c) => m.set(c.ODONTOLOGO, (m.get(c.ODONTOLOGO) ?? 0) + 1));
    return Array.from(m.entries());
  }, [hoy]);

  const resultados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (q.length < 2) return [];
    return pacientes
      .filter(
        (p) =>
          p.NOMBRE_COMPLETO?.toLowerCase().includes(q) ||
          p.CI?.toLowerCase().includes(q) ||
          p.NRO_EXPEDIENTE?.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [busqueda, pacientes]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Recepción</h1>
          <p className="text-xs text-slate-500">{fechaLarga()}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={cargar} disabled={cargando}>
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
          <Link href="/pacientes">
            <Button variant="secondary">
              <UserPlus className="h-3.5 w-3.5" />
              Nuevo paciente
            </Button>
          </Link>
          <Link href="/citas">
            <Button>
              <CalendarPlus className="h-3.5 w-3.5" />
              Nueva cita
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Citas de hoy" value={stats.total} helper="Programadas para la jornada" icon={<CalendarCheck2 className="h-4 w-4" />} />
        <StatCard label="Por confirmar" value={stats.porConfirmar} helper="Llamar o escribir al paciente" icon={<Clock className="h-4 w-4" />} accent="sky" />
        <StatCard label="En consulta" value={stats.enConsulta} helper={`${stats.atendidas} ya atendidas`} icon={<Stethoscope className="h-4 w-4" />} accent="amber" />
        <StatCard label="Pacientes activos" value={totalPacientes} helper="Registrados en la clínica" icon={<Users className="h-4 w-4" />} accent="emerald" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="h-4 w-4 text-[#0D7A72]" />
              <CardTitle>Citas de hoy</CardTitle>
            </div>
            <Badge tone="teal">{stats.total} citas</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {cargando ? (
              <div className="space-y-2 p-5">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : hoy.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No hay citas programadas para hoy.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5 text-center align-middle">Hora</th>
                      <th className="px-3 py-2.5 text-center align-middle">Paciente</th>
                      <th className="px-3 py-2.5 text-center align-middle">Odontólogo</th>
                      <th className="px-3 py-2.5 text-center align-middle">Motivo</th>
                      <th className="px-3 py-2.5 text-center align-middle">Estado</th>
                      <th className="px-3 py-2.5 text-center align-middle">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hoy.map((c) => {
                      const est = ESTADOS[c.ESTADO] ?? { label: c.ESTADO, tone: "slate" as BadgeTone };
                      const abierta = c.ESTADO === "PROGRAMADA" || c.ESTADO === "CONFIRMADA";
                      return (
                        <tr key={c.ID_CITA} className="align-middle hover:bg-slate-50/60">
                          <td className="px-3 py-2.5 text-center align-middle font-mono font-semibold text-slate-800">
                            {c.HORA}
                          </td>
                          <td className="px-3 py-2.5 text-center align-middle">
                            <p className="font-semibold text-slate-900">{c.PACIENTE}</p>
                            <p className="font-mono text-[10px] text-slate-400">{c.NRO_EXPEDIENTE}</p>
                          </td>
                          <td className="px-3 py-2.5 text-center align-middle text-slate-600">{c.ODONTOLOGO}</td>
                          <td className="px-3 py-2.5 text-center align-middle text-slate-600">{c.MOTIVO}</td>
                          <td className="px-3 py-2.5 text-center align-middle">
                            <Badge tone={est.tone}>{est.label}</Badge>
                          </td>
                          <td className="px-3 py-2.5 text-center align-middle">
                            {abierta ? (
                              <div className="flex items-center justify-center gap-1">
                                {c.ESTADO === "PROGRAMADA" && (
                                  <Button size="sm" variant="secondary" disabled={trabajando === c.ID_CITA} onClick={() => cambiarEstado(c.ID_CITA, "CONFIRMADA")} title="Confirmar cita">
                                    <Check className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                <Button size="sm" disabled={trabajando === c.ID_CITA} onClick={() => cambiarEstado(c.ID_CITA, "EN_ATENCION")} title="El paciente llegó: pasar a consulta">
                                  <UserRoundCheck className="h-3.5 w-3.5" />
                                  Llegó
                                </Button>
                                <Button size="sm" variant="outline" disabled={trabajando === c.ID_CITA} onClick={() => cambiarEstado(c.ID_CITA, "NO_ASISTIO")} title="No asistió">
                                  <UserRoundX className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="sm" variant="outline" disabled={trabajando === c.ID_CITA} onClick={() => cambiarEstado(c.ID_CITA, "CANCELADA")} title="Cancelar cita">
                                  <X className="h-3.5 w-3.5 text-rose-600" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-[#0D7A72]" />
                <CardTitle>Buscar paciente</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Nombre, CI o N° de expediente"
              />
              {busqueda.trim().length >= 2 && resultados.length === 0 && (
                <p className="text-center text-xs text-slate-400">Sin resultados.</p>
              )}
              {resultados.map((p) => (
                <div key={p.ID_PACIENTE} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-center">
                  <p className="text-xs font-semibold text-slate-900">{p.NOMBRE_COMPLETO}</p>
                  <p className="font-mono text-[10px] text-slate-500">
                    {p.NRO_EXPEDIENTE} · CI {p.CI}
                    {p.TELEFONO ? ` · ${p.TELEFONO}` : ""}
                  </p>
                  {p.ALERGIAS && <Badge tone="rose" className="mt-1">Alergias: {p.ALERGIAS}</Badge>}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-[#0D7A72]" />
                <CardTitle>Odontólogos hoy</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {porOdontologo.length === 0 ? (
                <p className="text-center text-xs text-slate-400">Sin citas activas hoy.</p>
              ) : (
                porOdontologo.map(([nombre, n]) => (
                  <div key={nombre} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2">
                    <span className="text-xs font-medium text-slate-800">{nombre}</span>
                    <Badge tone="teal">{n} {n === 1 ? "cita" : "citas"}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CircleCheckBig className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Próximas citas</CardTitle>
          </div>
          <Link href="/citas" className="text-xs font-semibold text-[#0D7A72] hover:underline">
            Ver agenda completa
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {proximas.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No hay citas futuras pendientes.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-center align-middle">Fecha</th>
                    <th className="px-3 py-2.5 text-center align-middle">Hora</th>
                    <th className="px-3 py-2.5 text-center align-middle">Paciente</th>
                    <th className="px-3 py-2.5 text-center align-middle">Odontólogo</th>
                    <th className="px-3 py-2.5 text-center align-middle">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {proximas.map((c) => {
                    const est = ESTADOS[c.ESTADO] ?? { label: c.ESTADO, tone: "slate" as BadgeTone };
                    return (
                      <tr key={c.ID_CITA} className="align-middle hover:bg-slate-50/60">
                        <td className="px-3 py-2.5 text-center align-middle font-mono text-slate-700">{c.FECHA}</td>
                        <td className="px-3 py-2.5 text-center align-middle font-mono font-semibold text-slate-800">{c.HORA}</td>
                        <td className="px-3 py-2.5 text-center align-middle font-semibold text-slate-900">{c.PACIENTE}</td>
                        <td className="px-3 py-2.5 text-center align-middle text-slate-600">{c.ODONTOLOGO}</td>
                        <td className="px-3 py-2.5 text-center align-middle">
                          <Badge tone={est.tone}>{est.label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
