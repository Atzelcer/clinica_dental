"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  FolderOpen,
  ChevronRight,
  ArrowLeft,
  UserRound,
  Stethoscope,
  Pill,
  Award,
  CalendarDays,
  ClipboardList,
  AlertTriangle,
  HeartPulse,
  Phone,
  FileDown,
  Smile,
} from "lucide-react";
import { Badge, Button, Input, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { descargarCertificadoPdf, descargarRecetaPdf, formatearContenido, TITULO_CERTIFICADO } from "@/lib/documentosPdf";
import { Odontograma2DArch } from "@/components/Odontograma2DArch";
import type { HallazgoFDI, ToothCondition } from "@/components/OdontogramaPro";

interface PacienteLista {
  ID_PACIENTE: number;
  NRO_EXPEDIENTE: string;
  CI: string;
  NOMBRE: string;
  SEXO: string;
  TELEFONO: string | null;
  ALERGIAS: string | null;
  EDAD: number | null;
  ATENCIONES: number;
  CITAS_PENDIENTES: number;
  ULTIMA_VISITA: string | null;
}

interface Expediente {
  paciente: {
    ID_PACIENTE: number;
    NRO_EXPEDIENTE: string;
    CI: string;
    NOMBRE: string;
    SEXO: string;
    TELEFONO: string | null;
    CORREO: string | null;
    DIRECCION: string | null;
    FECHA_NACIMIENTO: string | null;
    EDAD: number | null;
    FECHA_APERTURA: string;
    ANTECEDENTES: string | null;
    ALERGIAS: string | null;
    TUTOR_NOMBRE: string | null;
    TUTOR_TELEFONO: string | null;
    TUTOR_PARENTESCO: string | null;
  };
  citas: { ID_CITA: number; FECHA: string; ESTADO: string; MOTIVO: string | null; ODONTOLOGO: string }[];
  atenciones: {
    ID_ATENCION: number;
    FECHA: string;
    MOTIVO_CONSULTA: string | null;
    DIAGNOSTICO: string | null;
    OBSERVACIONES: string | null;
    ODONTOLOGO: string;
  }[];
  hallazgos: { ID_ATENCION: number; NRO_LINEA: number; PIEZA_FDI: number; SUPERFICIE: string; HALLAZGO: string }[];
  tratamientos: {
    ID_ATENCION: number;
    NOMBRE: string;
    PIEZA_FDI: number | null;
    PRECIO_APLICADO: number;
    ESTADO_FACTURACION: string;
    FECHA: string;
  }[];
  recetas: {
    ID_RECETA: number;
    ID_ATENCION: number;
    NUMERO_RECETA: string;
    INDICACIONES: string | null;
    ESTADO: string;
    FECHA: string;
    MEDICAMENTOS: string | null;
  }[];
  certificados: {
    ID_CERTIFICADO: number;
    ID_ATENCION: number;
    NUMERO_CERTIFICADO: string;
    TIPO: string;
    DIAS_REPOSO: number | null;
    CONTENIDO: string | null;
    FECHA: string;
  }[];
}

type Carpeta = "datos" | "atenciones" | "odontograma" | "tratamientos" | "recetas" | "certificados" | "citas";

const CARPETAS: {
  clave: Carpeta;
  label: string;
  icon: typeof UserRound;
  tab: string;
  cuerpo: string;
  texto: string;
}[] = [
  { clave: "datos", label: "Datos y antecedentes", icon: UserRound, tab: "bg-slate-300", cuerpo: "from-slate-50 to-slate-100 border-slate-200", texto: "text-slate-700" },
  { clave: "atenciones", label: "Atenciones", icon: Stethoscope, tab: "bg-teal-300", cuerpo: "from-teal-50 to-teal-100 border-teal-200", texto: "text-teal-800" },
  { clave: "odontograma", label: "Odontograma", icon: Smile, tab: "bg-sky-300", cuerpo: "from-sky-50 to-sky-100 border-sky-200", texto: "text-sky-800" },
  { clave: "tratamientos", label: "Tratamientos", icon: ClipboardList, tab: "bg-violet-300", cuerpo: "from-violet-50 to-violet-100 border-violet-200", texto: "text-violet-800" },
  { clave: "recetas", label: "Recetas", icon: Pill, tab: "bg-emerald-300", cuerpo: "from-emerald-50 to-emerald-100 border-emerald-200", texto: "text-emerald-800" },
  { clave: "certificados", label: "Certificados", icon: Award, tab: "bg-amber-300", cuerpo: "from-amber-50 to-amber-100 border-amber-200", texto: "text-amber-800" },
  { clave: "citas", label: "Citas", icon: CalendarDays, tab: "bg-rose-300", cuerpo: "from-rose-50 to-rose-100 border-rose-200", texto: "text-rose-800" },
];

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

function tieneAlergias(a: string | null) {
  return !!a && !/ninguna/i.test(a);
}

const NOMBRE_SUP: Record<string, string> = {
  V: "Vestibular",
  L: "Lingual",
  P: "Palatina",
  M: "Mesial",
  D: "Distal",
  O: "Oclusal",
  I: "Incisal",
};

function colorHallazgo(h: string) {
  const t = h.toLowerCase();
  if (t.includes("caries")) return "bg-rose-500 text-white border-rose-600";
  if (t.includes("restaur")) return "bg-sky-500 text-white border-sky-600";
  if (t.includes("corona")) return "bg-amber-500 text-white border-amber-600";
  if (t.includes("endo")) return "bg-violet-500 text-white border-violet-600";
  if (t.includes("implante")) return "bg-emerald-500 text-white border-emerald-600";
  if (t.includes("ausente")) return "bg-slate-500 text-white border-slate-600";
  return "bg-teal-500 text-white border-teal-600";
}

// Carpeta con pestaña, estilo "manila".
function CarpetaTile({
  def,
  cantidad,
  onClick,
}: {
  def: (typeof CARPETAS)[number];
  cantidad: number | null;
  onClick: () => void;
}) {
  const Icon = def.icon;
  return (
    <button type="button" onClick={onClick} className="group relative pt-3 text-left">
      <span className={cn("absolute left-0 top-0 h-4 w-20 rounded-t-lg transition-transform group-hover:-translate-y-0.5", def.tab)} />
      <span
        className={cn(
          "relative flex h-28 flex-col justify-between rounded-xl rounded-tl-none border bg-gradient-to-br p-3 shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:shadow-md",
          def.cuerpo
        )}
      >
        <Icon className={cn("h-6 w-6", def.texto)} />
        <span>
          <span className={cn("block text-sm font-bold", def.texto)}>{def.label}</span>
          <span className="text-[11px] text-slate-500">
            {cantidad === null ? "Ver contenido" : `${cantidad} ${cantidad === 1 ? "registro" : "registros"}`}
          </span>
        </span>
      </span>
    </button>
  );
}

function condicionDe(h: string): ToothCondition {
  const t = h.toLowerCase();
  if (t.includes("restaur")) return "restoration";
  if (t.includes("corona")) return "crown";
  if (t.includes("endo")) return "endo";
  if (t.includes("implante")) return "implant";
  if (t.includes("ausente")) return "missing";
  return "caries";
}

const LEYENDA: [string, string][] = [
  ["Caries", "#dc2626"],
  ["Restauración", "#d97706"],
  ["Corona", "#7c3aed"],
  ["Endodoncia", "#db2777"],
  ["Implante", "#0d9488"],
  ["Ausente", "#475569"],
];

function MapaOdontograma({ exp }: { exp: Expediente }) {
  const [pieza, setPieza] = useState<number | null>(null);
  // "actual" = estado acumulado (último hallazgo de cada pieza); o el id de una atención concreta
  const [vista, setVista] = useState<"actual" | number>("actual");

  const fechaDe = useMemo(() => {
    const m: Record<number, string> = {};
    exp.atenciones.forEach((a) => (m[a.ID_ATENCION] = a.FECHA));
    return m;
  }, [exp.atenciones]);

  // hallazgos vienen de la atención más reciente a la más antigua
  const visibles = useMemo(() => {
    const lista = vista === "actual" ? exp.hallazgos : exp.hallazgos.filter((h) => h.ID_ATENCION === vista);
    const vistos = new Set<number>();
    const out: HallazgoFDI[] = [];
    for (const h of lista) {
      if (vistos.has(h.PIEZA_FDI)) continue;
      vistos.add(h.PIEZA_FDI);
      out.push({
        pieza: String(h.PIEZA_FDI),
        superficie: h.SUPERFICIE as HallazgoFDI["superficie"],
        condicion: condicionDe(h.HALLAZGO),
        hallazgo: h.HALLAZGO,
      });
    }
    return out;
  }, [exp.hallazgos, vista]);

  const historia = pieza ? exp.hallazgos.filter((h) => h.PIEZA_FDI === pieza) : [];
  const atencionesConHallazgos = exp.atenciones.filter((a) => exp.hallazgos.some((h) => h.ID_ATENCION === a.ID_ATENCION));

  return (
    <div className="space-y-3">
      {/* Selector de vista */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setVista("actual")}
          className={cn(
            "rounded-full px-3 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors",
            vista === "actual" ? "bg-[#0D7A72] text-white ring-[#0D7A72]" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
          )}
        >
          Estado actual
        </button>
        {atencionesConHallazgos.map((a) => (
          <button
            key={a.ID_ATENCION}
            type="button"
            onClick={() => setVista(a.ID_ATENCION)}
            className={cn(
              "rounded-full px-3 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors",
              vista === a.ID_ATENCION ? "bg-[#0D7A72] text-white ring-[#0D7A72]" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
            )}
          >
            #{a.ID_ATENCION} · {a.FECHA.slice(0, 10)}
          </button>
        ))}
      </div>

      {/* Arcadas dentales con las piezas marcadas por el odontólogo */}
      <div className="flex h-[880px] xl:h-[440px]">
        <Odontograma2DArch
          filtroArcada="ambas"
          hallazgos={visibles}
          onSelectTooth={(fdi) => setPieza(Number(fdi))}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
        {LEYENDA.map(([n, c]) => (
          <span key={n} className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />
            {n}
          </span>
        ))}
        <span className="text-slate-400">· Pulsa una pieza para ver su evolución.</span>
      </div>

      {/* Piezas marcadas en la vista actual */}
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <p className="mb-2 text-xs font-bold text-slate-800">
          {vista === "actual"
            ? `Piezas con hallazgos (${visibles.length})`
            : `Odontograma de la atención #${vista} (${visibles.length} piezas)`}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {visibles.map((h) => (
            <button
              key={h.pieza}
              type="button"
              onClick={() => setPieza(Number(h.pieza))}
              className={cn("rounded-md border px-2 py-0.5 text-[11px] font-semibold", colorHallazgo(h.hallazgo))}
            >
              {h.pieza} · {h.hallazgo}
            </button>
          ))}
        </div>
      </div>

      {pieza && (
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="mb-2 text-xs font-bold text-slate-800">Evolución de la pieza {pieza}</p>
          {historia.length === 0 ? (
            <p className="text-xs text-slate-400">Sin hallazgos registrados para esta pieza.</p>
          ) : (
            <ul className="space-y-1">
              {historia.map((h) => (
                <li key={`${h.ID_ATENCION}-${h.NRO_LINEA}`} className="flex items-center justify-between gap-2 text-xs text-slate-700">
                  <span>
                    {h.HALLAZGO} · <span className="text-slate-500">{NOMBRE_SUP[h.SUPERFICIE] ?? h.SUPERFICIE}</span>
                  </span>
                  <Badge tone="slate">{fechaDe[h.ID_ATENCION]?.slice(0, 10) ?? `Atención #${h.ID_ATENCION}`}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Vacio({ texto }: { texto: string }) {
  return <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">{texto}</p>;
}

function MisPacientesInner() {
  const params = useSearchParams();
  const idInicial = Number(params.get("id")) || null;

  const [lista, setLista] = useState<PacienteLista[]>([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [filtro, setFiltro] = useState("");
  const [idSel, setIdSel] = useState<number | null>(idInicial);
  const [exp, setExp] = useState<Expediente | null>(null);
  const [cargandoExp, setCargandoExp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [carpeta, setCarpeta] = useState<Carpeta | null>(null);
  const [atencionAbierta, setAtencionAbierta] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/historial")
      .then((r) => r.json())
      .then((d) => setLista(d.pacientes ?? []))
      .finally(() => setCargandoLista(false));
  }, []);

  const abrir = useCallback(async (id: number) => {
    setIdSel(id);
    setCarpeta(null);
    setAtencionAbierta(null);
    setError(null);
    setCargandoExp(true);
    try {
      const res = await fetch(`/api/historial?id=${id}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "No se pudo cargar el expediente.");
      setExp(d);
    } catch (e) {
      setExp(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargandoExp(false);
    }
  }, []);

  useEffect(() => {
    if (idInicial) abrir(idInicial);
  }, [idInicial, abrir]);

  const filtrados = lista.filter((p) =>
    `${p.NOMBRE} ${p.CI} ${p.NRO_EXPEDIENTE}`.toLowerCase().includes(filtro.toLowerCase())
  );

  function cantidad(c: Carpeta): number | null {
    if (!exp) return null;
    switch (c) {
      case "datos":
        return null;
      case "atenciones":
        return exp.atenciones.length;
      case "odontograma":
        return new Set(exp.hallazgos.map((h) => h.PIEZA_FDI)).size;
      case "tratamientos":
        return exp.tratamientos.length;
      case "recetas":
        return exp.recetas.length;
      case "certificados":
        return exp.certificados.length;
      case "citas":
        return exp.citas.length;
    }
  }

  const def = CARPETAS.find((c) => c.clave === carpeta);

  function pdfCertificado(c: Expediente["certificados"][number]) {
    if (!exp) return;
    descargarCertificadoPdf({
      numero: c.NUMERO_CERTIFICADO,
      tipo: c.TIPO,
      diasReposo: c.DIAS_REPOSO,
      fecha: c.FECHA,
      contenido: c.CONTENIDO ?? "",
      paciente: { nombre: exp.paciente.NOMBRE, ci: exp.paciente.CI, expediente: exp.paciente.NRO_EXPEDIENTE },
      odontologo: exp.atenciones.find((a) => a.ID_ATENCION === c.ID_ATENCION)?.ODONTOLOGO ?? "Odontólogo tratante",
    });
  }

  function pdfReceta(r: Expediente["recetas"][number]) {
    if (!exp) return;
    descargarRecetaPdf({
      numero: r.NUMERO_RECETA,
      fecha: r.FECHA,
      indicaciones: r.INDICACIONES,
      paciente: { nombre: exp.paciente.NOMBRE, ci: exp.paciente.CI, expediente: exp.paciente.NRO_EXPEDIENTE },
      odontologo: exp.atenciones.find((a) => a.ID_ATENCION === r.ID_ATENCION)?.ODONTOLOGO ?? "Odontólogo tratante",
      items: (r.MEDICAMENTOS ?? "").split("||").filter(Boolean).map((m) => {
        const [nombre, resto = ""] = m.split(" — ");
        const [dosis = "", frecuencia = "", duracion = ""] = resto.split(", ");
        return { nombre, dosis, frecuencia, duracion };
      }),
    });
  }

  return (
    <div className="flex w-full flex-col gap-3 lg:h-[calc(100vh-6.5rem)] lg:flex-row">
      {/* Lista de pacientes */}
      <aside className="flex min-h-0 w-full shrink-0 flex-col rounded-2xl border border-slate-200 bg-white lg:w-72">
        <div className="border-b border-slate-100 p-3">
          <h1 className="font-display mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
            <FolderOpen className="h-4 w-4 text-[#0D7A72]" />
            Mis pacientes
          </h1>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Buscar por nombre, CI o expediente"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <div className="max-h-72 min-h-0 flex-1 space-y-1 overflow-y-auto p-2 lg:max-h-none">
          {cargandoLista ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
          ) : filtrados.length === 0 ? (
            <Vacio texto="Sin pacientes para mostrar." />
          ) : (
            filtrados.map((p) => (
              <button
                key={p.ID_PACIENTE}
                type="button"
                onClick={() => abrir(p.ID_PACIENTE)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-colors",
                  idSel === p.ID_PACIENTE ? "border-teal-300 bg-teal-50" : "border-transparent hover:bg-slate-50"
                )}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0D7A72] text-[11px] font-bold text-white">
                  {iniciales(p.NOMBRE)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 truncate text-xs font-semibold text-slate-900">
                    {p.NOMBRE}
                    {tieneAlergias(p.ALERGIAS) && <AlertTriangle className="h-3 w-3 shrink-0 text-amber-500" />}
                  </span>
                  <span className="block truncate text-[10px] text-slate-500">
                    {p.NRO_EXPEDIENTE} · {p.ATENCIONES} atenc.
                    {p.ULTIMA_VISITA ? ` · últ. ${p.ULTIMA_VISITA}` : ""}
                  </span>
                </span>
                {p.CITAS_PENDIENTES > 0 && <Badge tone="sky">{p.CITAS_PENDIENTES}</Badge>}
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Expediente */}
      <section className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4">
        {!idSel && (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-2 text-center text-slate-400">
            <FolderOpen className="h-12 w-12 text-teal-200" />
            <p className="text-sm font-semibold text-slate-500">Selecciona un paciente</p>
            <p className="text-xs">Se abrirá su carpeta con todo su historial clínico dental.</p>
          </div>
        )}
        {idSel && cargandoExp && (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}
        {idSel && !cargandoExp && error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</p>
        )}
        {exp && !cargandoExp && (
          <div className="space-y-4">
            {/* Cabecera del paciente */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-gradient-to-r from-teal-50 to-white p-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0D7A72] text-sm font-bold text-white">
                {iniciales(exp.paciente.NOMBRE)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-bold text-slate-900">{exp.paciente.NOMBRE}</p>
                <p className="flex flex-wrap items-center gap-x-3 text-[11px] text-slate-500">
                  <span>Exp. {exp.paciente.NRO_EXPEDIENTE}</span>
                  <span>C.I. {exp.paciente.CI}</span>
                  {exp.paciente.EDAD !== null && <span>{exp.paciente.EDAD} años</span>}
                  {exp.paciente.TELEFONO && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {exp.paciente.TELEFONO}
                    </span>
                  )}
                </p>
              </div>
              {tieneAlergias(exp.paciente.ALERGIAS) && (
                <Badge tone="amber">
                  <AlertTriangle className="h-3 w-3" />
                  Alergias: {exp.paciente.ALERGIAS}
                </Badge>
              )}
            </div>

            {/* Migas de pan */}
            <nav className="flex items-center gap-1 text-xs text-slate-500">
              <button type="button" onClick={() => { setCarpeta(null); setAtencionAbierta(null); }} className="font-semibold text-[#0D7A72] hover:underline">
                Expediente
              </button>
              {def && (
                <>
                  <ChevronRight className="h-3 w-3" />
                  <button type="button" onClick={() => setAtencionAbierta(null)} className={cn("font-semibold", atencionAbierta ? "text-[#0D7A72] hover:underline" : "text-slate-800")}>
                    {def.label}
                  </button>
                </>
              )}
              {atencionAbierta && (
                <>
                  <ChevronRight className="h-3 w-3" />
                  <span className="font-semibold text-slate-800">Atención #{atencionAbierta}</span>
                </>
              )}
              {carpeta && (
                <Button variant="ghost" size="sm" className="ml-auto" onClick={() => { setCarpeta(null); setAtencionAbierta(null); }}>
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver
                </Button>
              )}
            </nav>

            {/* Raíz: carpetas */}
            {!carpeta && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {CARPETAS.map((c) => (
                  <CarpetaTile key={c.clave} def={c} cantidad={cantidad(c.clave)} onClick={() => setCarpeta(c.clave)} />
                ))}
              </div>
            )}

            {/* Datos */}
            {carpeta === "datos" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Fecha de nacimiento", exp.paciente.FECHA_NACIMIENTO],
                  ["Sexo", exp.paciente.SEXO === "F" ? "Femenino" : "Masculino"],
                  ["Correo", exp.paciente.CORREO],
                  ["Dirección", exp.paciente.DIRECCION],
                  ["Apertura de expediente", exp.paciente.FECHA_APERTURA],
                  ["Alergias", exp.paciente.ALERGIAS],
                  ["Antecedentes médicos", exp.paciente.ANTECEDENTES],
                  [
                    "Tutor",
                    exp.paciente.TUTOR_NOMBRE
                      ? `${exp.paciente.TUTOR_NOMBRE} (${exp.paciente.TUTOR_PARENTESCO ?? "tutor"}) ${exp.paciente.TUTOR_TELEFONO ?? ""}`
                      : null,
                  ],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{k}</p>
                    <p className="mt-0.5 text-xs text-slate-800">{(v as string | null) || "—"}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Atenciones: cada una es una subcarpeta */}
            {carpeta === "atenciones" &&
              (exp.atenciones.length === 0 ? (
                <Vacio texto="Este paciente aún no tiene atenciones registradas." />
              ) : !atencionAbierta ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {exp.atenciones.map((a) => (
                    <button
                      key={a.ID_ATENCION}
                      type="button"
                      onClick={() => setAtencionAbierta(a.ID_ATENCION)}
                      className="group relative pt-3 text-left"
                    >
                      <span className="absolute left-0 top-0 h-4 w-16 rounded-t-lg bg-teal-300" />
                      <span className="relative block rounded-xl rounded-tl-none border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-3 shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
                        <span className="flex items-center justify-between">
                          <span className="text-xs font-bold text-teal-800">Atención #{a.ID_ATENCION}</span>
                          <Badge tone="slate">{a.FECHA}</Badge>
                        </span>
                        <span className="mt-1 line-clamp-2 block text-xs text-slate-700">{a.DIAGNOSTICO}</span>
                        <span className="mt-1 block text-[10px] text-slate-500">{a.ODONTOLOGO}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                (() => {
                  const a = exp.atenciones.find((x) => x.ID_ATENCION === atencionAbierta)!;
                  const hs = exp.hallazgos.filter((h) => h.ID_ATENCION === a.ID_ATENCION);
                  const rs = exp.recetas.filter((r) => r.ID_ATENCION === a.ID_ATENCION);
                  const cs = exp.certificados.filter((c) => c.ID_ATENCION === a.ID_ATENCION);
                  const ts = exp.tratamientos.filter((t) => t.ID_ATENCION === a.ID_ATENCION);
                  return (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 text-xs text-slate-700">
                        <p className="font-bold text-teal-800">
                          {a.FECHA} · {a.ODONTOLOGO}
                        </p>
                        <p className="mt-1"><b>Motivo:</b> {a.MOTIVO_CONSULTA || "—"}</p>
                        <p><b>Diagnóstico:</b> {a.DIAGNOSTICO || "—"}</p>
                        {a.OBSERVACIONES && <p><b>Observaciones:</b> {a.OBSERVACIONES}</p>}
                      </div>
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="mb-2 text-xs font-bold text-slate-800">Hallazgos del odontograma</p>
                        {hs.length === 0 ? (
                          <p className="text-xs text-slate-400">Sin hallazgos.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {hs.map((h) => (
                              <span key={h.NRO_LINEA} className={cn("rounded-md border px-2 py-0.5 text-[11px] font-semibold", colorHallazgo(h.HALLAZGO))}>
                                {h.PIEZA_FDI} · {h.HALLAZGO}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      {ts.length > 0 && (
                        <div className="rounded-xl border border-slate-200 p-3">
                          <p className="mb-2 text-xs font-bold text-slate-800">Tratamientos</p>
                          {ts.map((t, i) => (
                            <p key={i} className="text-xs text-slate-700">
                              {t.NOMBRE}{t.PIEZA_FDI ? ` (pieza ${t.PIEZA_FDI})` : ""} — Bs {t.PRECIO_APLICADO}
                            </p>
                          ))}
                        </div>
                      )}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                          <p className="mb-1 text-xs font-bold text-emerald-800">Recetas</p>
                          {rs.length === 0 ? <p className="text-xs text-slate-400">Sin receta.</p> : rs.map((r) => (
                            <div key={r.ID_RECETA} className="text-xs text-slate-700">
                              <b>{r.NUMERO_RECETA}</b> <Badge tone="emerald">{r.ESTADO}</Badge>
                              <ul className="ml-3 mt-1 list-disc">
                                {(r.MEDICAMENTOS ?? "").split("||").filter(Boolean).map((m, i) => <li key={i}>{m}</li>)}
                              </ul>
                              {r.INDICACIONES && <p className="mt-1 whitespace-pre-line text-[11px] text-slate-500">{r.INDICACIONES}</p>}
                            </div>
                          ))}
                        </div>
                        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
                          <p className="mb-1 text-xs font-bold text-amber-800">Certificados</p>
                          {cs.length === 0 ? <p className="text-xs text-slate-400">Sin certificados.</p> : cs.map((c) => (
                            <p key={c.ID_CERTIFICADO} className="text-xs text-slate-700">
                              <b>{c.NUMERO_CERTIFICADO}</b> · {c.TIPO.replace("_", " ")}
                              {c.DIAS_REPOSO ? ` (${c.DIAS_REPOSO} días)` : ""}
                            </p>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })()
              ))}

            {carpeta === "odontograma" &&
              (exp.hallazgos.length === 0 ? (
                <Vacio texto="Aún no hay hallazgos de odontograma registrados." />
              ) : (
                <MapaOdontograma exp={exp} />
              ))}

            {carpeta === "tratamientos" &&
              (exp.tratamientos.length === 0 ? (
                <Vacio texto="No hay tratamientos realizados registrados." />
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {exp.tratamientos.map((t, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 p-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{t.NOMBRE}{t.PIEZA_FDI ? ` · pieza ${t.PIEZA_FDI}` : ""}</p>
                        <p className="text-[11px] text-slate-500">{t.FECHA} · Bs {t.PRECIO_APLICADO}</p>
                      </div>
                      <Badge tone={t.ESTADO_FACTURACION === "FACTURADO" ? "emerald" : "amber"}>{t.ESTADO_FACTURACION}</Badge>
                    </div>
                  ))}
                </div>
              ))}

            {carpeta === "recetas" &&
              (exp.recetas.length === 0 ? (
                <Vacio texto="Este paciente no tiene recetas." />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {exp.recetas.map((r) => (
                    <div key={r.ID_RECETA} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs text-slate-700">
                      <div className="flex items-center justify-between">
                        <b className="text-emerald-800">{r.NUMERO_RECETA}</b>
                        <Badge tone={r.ESTADO === "ENTREGADA" ? "emerald" : r.ESTADO === "ANULADA" ? "rose" : "amber"}>{r.ESTADO}</Badge>
                      </div>
                      <p className="text-[11px] text-slate-500">{r.FECHA}</p>
                      <ul className="ml-4 mt-1 list-disc">
                        {(r.MEDICAMENTOS ?? "").split("||").filter(Boolean).map((m, i) => <li key={i}>{m}</li>)}
                      </ul>
                      {r.INDICACIONES && <p className="mt-1 whitespace-pre-line text-[11px] text-slate-500">{r.INDICACIONES}</p>}
                      <Button variant="outline" size="sm" className="mt-2" onClick={() => pdfReceta(r)}>
                        <FileDown className="h-3.5 w-3.5" />
                        PDF
                      </Button>
                    </div>
                  ))}
                </div>
              ))}

            {carpeta === "certificados" &&
              (exp.certificados.length === 0 ? (
                <Vacio texto="Este paciente no tiene certificados." />
              ) : (
                <div className="space-y-5">
                  {exp.certificados.map((c) => {
                    const odo =
                      exp.atenciones.find((a) => a.ID_ATENCION === c.ID_ATENCION)?.ODONTOLOGO ?? "Odontólogo tratante";
                    return (
                      <article
                        key={c.ID_CERTIFICADO}
                        className="mx-auto w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                      >
                        <div className="h-1.5 bg-gradient-to-r from-[#0D7A72] to-teal-400" />
                        <div className="p-6">
                          <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                            <div>
                              <p className="font-display text-lg font-bold text-slate-900">Alba Dental</p>
                              <p className="text-[10px] text-slate-500">
                                Clínica Odontológica Alba Dental S.R.L. · Sucre, Bolivia
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-bold text-[#0D7A72]">{c.NUMERO_CERTIFICADO}</p>
                              <p className="text-[10px] text-slate-500">{c.FECHA}</p>
                            </div>
                          </header>

                          <h3 className="font-display my-5 text-center text-sm font-bold tracking-wide text-slate-900">
                            {TITULO_CERTIFICADO[c.TIPO] ?? "CERTIFICADO"}
                          </h3>

                          <div className="space-y-2 text-[13px] leading-relaxed text-slate-700">
                            {formatearContenido(c.CONTENIDO ?? "")
                              .split("\n")
                              .map((linea, i) => {
                                const m = linea.match(/^(Motivo de consulta|Diagnóstico|Hallazgos del odontograma|Hallazgos|Observaciones):\s*(.*)$/);
                                return m ? (
                                  <p key={i}>
                                    <b className="text-slate-900">{m[1]}:</b> {m[2]}
                                  </p>
                                ) : (
                                  <p key={i}>{linea}</p>
                                );
                              })}
                            {c.TIPO === "REPOSO" && c.DIAS_REPOSO ? (
                              <p className="font-semibold text-slate-900">
                                Se indica reposo por {c.DIAS_REPOSO} día(s).
                              </p>
                            ) : null}
                          </div>

                          <footer className="mt-8 flex items-end justify-between gap-3">
                            <Button variant="outline" size="sm" onClick={() => pdfCertificado(c)}>
                              <FileDown className="h-3.5 w-3.5" />
                              Descargar PDF
                            </Button>
                            <div className="text-center">
                              <div className="mx-auto mb-1 h-px w-44 bg-slate-400" />
                              <p className="text-xs font-bold text-slate-900">{odo}</p>
                              <p className="text-[10px] text-slate-500">Odontólogo tratante · Alba Dental</p>
                            </div>
                          </footer>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}

            {carpeta === "citas" &&
              (exp.citas.length === 0 ? (
                <Vacio texto="Sin citas registradas." />
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {exp.citas.map((c) => (
                    <div key={c.ID_CITA} className="flex items-center justify-between gap-2 p-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{c.FECHA} · {c.ODONTOLOGO}</p>
                        <p className="text-[11px] text-slate-500">{c.MOTIVO || "Sin motivo"}</p>
                      </div>
                      <Badge tone={c.ESTADO === "ATENDIDA" ? "emerald" : c.ESTADO === "CANCELADA" || c.ESTADO === "NO_ASISTIO" ? "rose" : "sky"}>
                        {c.ESTADO.replace("_", " ")}
                      </Badge>
                    </div>
                  ))}
                </div>
              ))}

            {!carpeta && (
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <HeartPulse className="h-3 w-3" />
                Abre una carpeta para revisar el historial clínico dental de este paciente.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default function MisPacientesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <MisPacientesInner />
    </Suspense>
  );
}
