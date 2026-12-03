"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  UserPlus,
  Phone,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Stethoscope,
  CalendarDays,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, Badge, Button, Input, Skeleton } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { DateTimePicker } from "@/components/DateTimePicker";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";

interface PacienteRow {
  ID_PACIENTE: number;
  NRO_EXPEDIENTE: string;
  CI: string;
  NOMBRES: string;
  APELLIDOS: string;
  NOMBRE_COMPLETO: string;
  SEXO: string;
  TELEFONO: string;
  ALERGIAS: string | null;
  TUTOR_NOMBRE: string | null;
  FECHA_NACIMIENTO: string;
  ESTADO: string;
}

export default function PacientesPage() {
  const [pacientes, setPacientes] = useState<PacienteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState("");
  const [seleccionado, setSeleccionado] = useState<PacienteRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [ci, setCi] = useState("");
  const [nombres, setNombres] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [sexo, setSexo] = useState("F");
  const [fechaNac, setFechaNac] = useState("1998-05-14");
  const [telefono, setTelefono] = useState("72800000");
  const [alergias, setAlergias] = useState("Ninguna conocida");
  const [tutorNombre, setTutorNombre] = useState("");
  const [tutorTel, setTutorTel] = useState("");
  const [tutorPar, setTutorPar] = useState("Madre");

  async function cargar() {
    setLoading(true);
    try {
      const res = await fetch("/api/pacientes");
      const data = await res.json();
      const list: PacienteRow[] = data.pacientes ?? [];
      setPacientes(list);
      if (list.length > 0) {
        setSeleccionado((prev) =>
          prev ? list.find((x) => x.ID_PACIENTE === prev.ID_PACIENTE) ?? list[0] : list[0]
        );
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const filtrados = pacientes.filter(
    (p) =>
      p.NOMBRE_COMPLETO?.toLowerCase().includes(filtro.toLowerCase()) ||
      p.CI?.toLowerCase().includes(filtro.toLowerCase()) ||
      p.NRO_EXPEDIENTE?.toLowerCase().includes(filtro.toLowerCase())
  );

  async function crearPaciente(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/pacientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ci,
          nombres,
          apellidos,
          sexo,
          fecha_nacimiento: fechaNac,
          telefono,
          alergias,
          tutor_nombre: tutorNombre || null,
          tutor_telefono: tutorTel || null,
          tutor_parentesco: tutorNombre ? tutorPar : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error || "Error al registrar paciente" });
      } else {
        setFeedback({
          ok: true,
          msg: `Paciente registrado en Oracle (${data.paciente?.exp || "OK"}).`,
        });
        setCi("");
        setNombres("");
        setApellidos("");
        setTutorNombre("");
        setTutorTel("");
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Pacientes</h1>
        <Button size="sm" onClick={() => { setFeedback(null); setModalOpen(true); }}>
          <UserPlus className="h-3.5 w-3.5" />
          Nuevo Paciente
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Lista filtrable */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Buscar por nombre, CI o expediente..."
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                className="pl-9"
              />
            </div>
          </CardHeader>
          <div className="max-h-[470px] divide-y divide-slate-100 overflow-y-auto">
            {loading ? (
              <div className="space-y-2.5 p-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : filtrados.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No se encontraron pacientes con ese criterio.
              </div>
            ) : (
              filtrados.map((p) => {
                const active = seleccionado?.ID_PACIENTE === p.ID_PACIENTE;
                const initials = (p.NOMBRE_COMPLETO || "P")
                  .split(" ")
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join("")
                  .toUpperCase();
                return (
                  <button
                    key={p.ID_PACIENTE}
                    type="button"
                    onClick={() => setSeleccionado(p)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors",
                      active ? "bg-teal-50/80" : "hover:bg-slate-50"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold",
                        active ? "bg-[#0D7A72] text-white" : "bg-slate-100 text-slate-600"
                      )}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {p.NOMBRE_COMPLETO}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        CI {p.CI} · {p.TELEFONO || "Sin tel."}
                      </p>
                    </div>
                    <Badge tone={active ? "teal" : "slate"}>{p.NRO_EXPEDIENTE}</Badge>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Ficha clínica detallada */}
        <Card className="lg:col-span-7">
          {loading ? (
            <CardContent className="space-y-4">
              <Skeleton className="h-14 w-2/3" />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
              <Skeleton className="h-24 w-full" />
            </CardContent>
          ) : seleccionado ? (
            <>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 font-display text-sm font-bold text-[#0D7A72]">
                    {seleccionado.NOMBRE_COMPLETO.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <CardTitle>{seleccionado.NOMBRE_COMPLETO}</CardTitle>
                    <p className="text-[11px] text-slate-500">
                      Expediente {seleccionado.NRO_EXPEDIENTE} · CI {seleccionado.CI} · Nac. {seleccionado.FECHA_NACIMIENTO}
                    </p>
                  </div>
                </div>
                <Badge tone="emerald">{seleccionado.ESTADO}</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                      <Phone className="h-3 w-3" /> Teléfono
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-800">
                      {seleccionado.TELEFONO || "No registrado"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                      <FileText className="h-3 w-3" /> Expediente / Sexo
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold text-[#0D7A72]">
                      {seleccionado.NRO_EXPEDIENTE} ({seleccionado.SEXO})
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                      <ShieldAlert className="h-3 w-3" /> Alergias Registradas
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {seleccionado.ALERGIAS || "Sin alergias declaradas"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                      <UserCheck className="h-3 w-3" /> Tutor Legal (RN03)
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {seleccionado.TUTOR_NOMBRE || "Paciente mayor de edad"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Link href="/atenciones">
                    <Button size="sm">
                      <Stethoscope className="h-3.5 w-3.5" />
                      Registrar Atención y Odontograma
                    </Button>
                  </Link>
                  <Link href="/citas">
                    <Button size="sm" variant="outline">
                      <CalendarDays className="h-3.5 w-3.5" />
                      Agendar Cita
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="p-10 text-center text-xs text-slate-400">
              Selecciona un paciente para ver su ficha clínica.
            </CardContent>
          )}
        </Card>
      </div>

      {/* Modal unificado de registro */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Nuevo Paciente"
        subtitle="PKG_PACIENTES_CITAS.prc_registrar_paciente (RN01–RN03)"
        icon={<UserPlus className="h-4 w-4" />}
        size="lg"
      >
        <form onSubmit={crearPaciente} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">CI</label>
              <Input value={ci} onChange={(e) => setCi(e.target.value)} placeholder="8541201-CH" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Teléfono</label>
              <Input value={telefono} onChange={(e) => setTelefono(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Sexo</label>
              <DropdownSelect
                value={sexo}
                onChange={setSexo}
                options={[
                  { value: "F", label: "Femenino (F)" },
                  { value: "M", label: "Masculino (M)" },
                ]}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Nombres</label>
              <Input value={nombres} onChange={(e) => setNombres(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Apellidos</label>
              <Input value={apellidos} onChange={(e) => setApellidos(e.target.value)} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Fecha de nacimiento</label>
              <DateTimePicker mode="date" value={fechaNac} onChange={setFechaNac} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Alergias</label>
              <Input value={alergias} onChange={(e) => setAlergias(e.target.value)} />
            </div>
          </div>

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3">
            <p className="mb-2 text-[11px] font-semibold text-amber-800">
              Tutor legal (obligatorio por RN03 si es menor de 18 años)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Input
                placeholder="Nombre del tutor"
                value={tutorNombre}
                onChange={(e) => setTutorNombre(e.target.value)}
              />
              <Input
                placeholder="Teléfono tutor"
                value={tutorTel}
                onChange={(e) => setTutorTel(e.target.value)}
              />
              <DropdownSelect
                value={tutorPar}
                onChange={setTutorPar}
                options={[
                  { value: "Madre", label: "Madre" },
                  { value: "Padre", label: "Padre" },
                  { value: "Tutor", label: "Tutor legal" },
                ]}
              />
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

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? "Guardando..." : "Guardar en Oracle"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
