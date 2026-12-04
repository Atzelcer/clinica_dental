"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Database,
  FileCode2,
  GitFork,
  KeyRound,
  Layers,
  Link2,
  Maximize2,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Table2,
  Terminal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from "@/components/ui";
import { cn } from "@/lib/utils";

/* ───────────────────────── Tipos normalizados ───────────────────────── */

interface ColumnaEsquema {
  nombre: string;
  tipo: string;
  nulo: boolean;
  esPk: boolean;
  esFk: boolean;
  fkTabla?: string;
  fkColumna?: string;
}

interface TablaEsquema {
  nombre: string;
  columnas: ColumnaEsquema[];
}

interface RelacionEsquema {
  tablaOrigen: string; // lado N (FK)
  columnaOrigen: string;
  tablaDestino: string; // lado 1 (PK)
  columnaDestino: string;
  nombreRestriccion?: string;
}

interface SqlResultado {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount?: number;
  message?: string;
  error?: string;
  elapsedMs?: number;
}

type TabId = "conceptual" | "erd" | "explorador" | "sql";

/* ───────────────────────── Plantillas SQL ───────────────────────── */

interface PlantillaSql {
  id: string;
  titulo: string;
  categoria: "Vista / Consulta" | "Paquete PKG_*";
  sql: string;
}

const PLANTILLAS_SQL: PlantillaSql[] = [
  {
    id: "vw-finanzas",
    titulo: "Resumen Financiero",
    categoria: "Vista / Consulta",
    sql: `SELECT TO_CHAR(mes, 'YYYY-MM') AS periodo, ingresos, egresos, utilidad
FROM vw_resumen_financiero
ORDER BY mes DESC
FETCH FIRST 12 ROWS ONLY`,
  },
  {
    id: "vw-stock",
    titulo: "Stock y Vencimientos",
    categoria: "Vista / Consulta",
    sql: `SELECT *
FROM vw_stock_vencimiento
FETCH FIRST 30 ROWS ONLY`,
  },
  {
    id: "citas-hoy",
    titulo: "Agenda de Citas",
    categoria: "Vista / Consulta",
    sql: `SELECT id_cita, id_paciente, id_odontologo, fecha_hora, estado, motivo
FROM cita
ORDER BY fecha_hora DESC
FETCH FIRST 25 ROWS ONLY`,
  },
  {
    id: "pacientes-recientes",
    titulo: "Pacientes Recientes",
    categoria: "Vista / Consulta",
    sql: `SELECT id_paciente, ci, nombres, apellidos, telefono, estado
FROM paciente
ORDER BY id_paciente DESC
FETCH FIRST 25 ROWS ONLY`,
  },
  {
    id: "pkg-paciente",
    titulo: "PKG_PACIENTE (Registro)",
    categoria: "Paquete PKG_*",
    sql: `DECLARE
  v_id NUMBER;
BEGIN
  PKG_PACIENTE.registrar_paciente(
    p_ci         => '99887766',
    p_nombres    => 'Ana',
    p_apellidos  => 'Pérez',
    p_telefono   => '70012345',
    p_correo     => 'ana.perez@ejemplo.com',
    p_id_salida  => v_id
  );
  DBMS_OUTPUT.PUT_LINE('Paciente registrado con ID: ' || v_id);
END;`,
  },
  {
    id: "pkg-cita",
    titulo: "PKG_CITA (Agendar)",
    categoria: "Paquete PKG_*",
    sql: `DECLARE
  v_id_cita NUMBER;
BEGIN
  PKG_CITA.agendar_cita(
    p_id_paciente   => 1,
    p_id_odontologo => 1,
    p_fecha_hora    => SYSDATE + 1,
    p_motivo        => 'Control general',
    p_id_salida     => v_id_cita
  );
  DBMS_OUTPUT.PUT_LINE('Cita agendada ID: ' || v_id_cita);
END;`,
  },
  {
    id: "pkg-facturacion",
    titulo: "PKG_FACTURACION (Emitir)",
    categoria: "Paquete PKG_*",
    sql: `DECLARE
  v_id_factura NUMBER;
BEGIN
  PKG_FACTURACION.emitir_factura(
    p_id_atencion => 1,
    p_nit_ci      => '99887766',
    p_razon_social=> 'Ana Pérez',
    p_id_salida   => v_id_factura
  );
  DBMS_OUTPUT.PUT_LINE('Factura emitida ID: ' || v_id_factura);
END;`,
  },
];

/* ───────────────────────── Normalización de Esquema ───────────────────────── */

function normalizarEsquema(raw: any): {
  tablas: TablaEsquema[];
  relaciones: RelacionEsquema[];
} {
  const rawTablas: any[] = Array.isArray(raw?.tablas)
    ? raw.tablas
    : Array.isArray(raw?.tables)
    ? raw.tables
    : [];

  const rawRels: any[] = Array.isArray(raw?.relaciones)
    ? raw.relaciones
    : Array.isArray(raw?.foreignKeys)
    ? raw.foreignKeys
    : Array.isArray(raw?.relations)
    ? raw.relations
    : [];

  const relaciones: RelacionEsquema[] = rawRels
    .map((r) => ({
      tablaOrigen: String(r.tablaOrigen ?? r.table_name ?? r.fromTable ?? r.sourceTable ?? "").toUpperCase(),
      columnaOrigen: String(r.columnaOrigen ?? r.column_name ?? r.fromColumn ?? r.sourceColumn ?? "").toUpperCase(),
      tablaDestino: String(r.tablaDestino ?? r.r_table_name ?? r.toTable ?? r.targetTable ?? "").toUpperCase(),
      columnaDestino: String(r.columnaDestino ?? r.r_column_name ?? r.toColumn ?? r.targetColumn ?? "").toUpperCase(),
      nombreRestriccion: r.nombreRestriccion ?? r.constraint_name ?? r.name,
    }))
    .filter((r) => r.tablaOrigen && r.tablaDestino);

  const fkSet = new Map<string, RelacionEsquema>();
  for (const r of relaciones) {
    fkSet.set(`${r.tablaOrigen}.${r.columnaOrigen}`, r);
  }

  const tablas: TablaEsquema[] = rawTablas.map((t) => {
    const nombre = String(t.nombre ?? t.table_name ?? t.name ?? "").toUpperCase();
    const rawCols: any[] = Array.isArray(t.columnas)
      ? t.columnas
      : Array.isArray(t.columns)
      ? t.columns
      : [];

    const columnas: ColumnaEsquema[] = rawCols.map((c) => {
      const colName = String(c.nombre ?? c.column_name ?? c.name ?? "").toUpperCase();
      const fk = fkSet.get(`${nombre}.${colName}`);
      return {
        nombre: colName,
        tipo: String(c.tipo ?? c.data_type ?? c.type ?? "VARCHAR2"),
        nulo: Boolean(c.nulo ?? (c.nullable === "Y" || c.nullable === true)),
        esPk: Boolean(c.esPk ?? c.isPk ?? c.pk ?? false),
        esFk: Boolean(c.esFk ?? c.isFk ?? c.fk ?? fk),
        fkTabla: c.fkTabla ?? fk?.tablaDestino,
        fkColumna: c.fkColumna ?? fk?.columnaDestino,
      };
    });

    return { nombre, columnas };
  });

  return { tablas, relaciones };
}

/* ───────────────────────── Componente Principal ───────────────────────── */

export function DesarrolladorVista({ vista }: { vista: TabId }) {
  const tab = vista;
  const [cargando, setCargando] = useState(true);
  const [accesoDenegado, setAccesoDenegado] = useState(false);
  const [errorEsquema, setErrorEsquema] = useState<string | null>(null);

  const [tablas, setTablas] = useState<TablaEsquema[]>([]);
  const [relaciones, setRelaciones] = useState<RelacionEsquema[]>([]);

  const cargarEsquema = useCallback(async () => {
    setCargando(true);
    setErrorEsquema(null);
    setAccesoDenegado(false);
    try {
      const res = await fetch("/api/desarrollador/esquema", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setAccesoDenegado(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorEsquema(data?.error ?? "No se pudo cargar el esquema de Oracle.");
        return;
      }
      const norm = normalizarEsquema(data);
      setTablas(norm.tablas);
      setRelaciones(norm.relaciones);
    } catch (err: any) {
      setErrorEsquema(err?.message ?? "Error de red al consultar /api/desarrollador/esquema");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarEsquema();
  }, [cargarEsquema]);

  if (accesoDenegado) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <Card className="max-w-md border-rose-200 bg-rose-50/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="h-5 w-5" />
              <CardTitle>Acceso restringido</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600">
            <p>
              Esta consola técnica está disponible únicamente para usuarios con el rol{" "}
              <Badge tone="rose">DESARROLLADOR</Badge>.
            </p>
            <p className="text-xs text-slate-500">
              Si necesitas acceso para inspeccionar el esquema lógico o ejecutar consultas
              controladas, solicita el cambio de rol en Seguridad.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
              Consola de Desarrollador
            </h1>
            <Badge tone="teal">DESARROLLADOR</Badge>
            <Badge tone="slate">Oracle 19c</Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Diseño lógico Pata de Gallo, explorador de tablas y editor SQL controlado.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={cargarEsquema}
          disabled={cargando}
          className="gap-1.5"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", cargando && "animate-spin")} />
          Actualizar esquema
        </Button>
      </div>

      {/* Vista activa */}

      {errorEsquema && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorEsquema}</span>
        </div>
      )}

      {cargando ? (
        <Card>
          <CardContent className="space-y-3 p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
      ) : (
        <>
          {tab === "conceptual" && <ConceptualTab tablas={tablas} relaciones={relaciones} />}
          {tab === "erd" && <ErdTab tablas={tablas} relaciones={relaciones} />}
          {tab === "explorador" && <ExploradorTab tablas={tablas} />}
          {tab === "sql" && <EditorSqlTab />}
        </>
      )}
    </div>
  );
}

function TabButton({
  activo,
  onClick,
  icon,
  label,
  badge,
}: {
  activo: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
        activo
          ? "bg-[#0D7A72] text-white shadow-sm"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      )}
    >
      {icon}
      <span>{label}</span>
      {badge && (
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
            activo ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-600"
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. PESTAÑA: DISEÑO LÓGICO (PATA DE GALLO / ERD)
   ═══════════════════════════════════════════════════════════════════════════ */

function ConceptualTab({
  tablas,
  relaciones,
}: {
  tablas: TablaEsquema[];
  relaciones: RelacionEsquema[];
}) {
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 30, y: 30 });
  const [arrastrando, setArrastrando] = useState(false);
  const inicioArrastre = useRef({ x: 0, y: 0 });
  const [posicionesManuales, setPosicionesManuales] = useState<
    Record<string, { x: number; y: number }>
  >({});

  useEffect(() => {
    let activo = true;
    fetch("/api/desarrollador/layout?tipo=conceptual")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (activo && data?.posiciones && Object.keys(data.posiciones).length > 0) {
          setPosicionesManuales(data.posiciones);
          return;
        }
        const saved = localStorage.getItem("dev_conceptual_posiciones");
        if (activo && saved) setPosicionesManuales(JSON.parse(saved));
      })
      .catch(() => {
        try {
          const saved = localStorage.getItem("dev_conceptual_posiciones");
          if (activo && saved) setPosicionesManuales(JSON.parse(saved));
        } catch {
          // ignorar
        }
      });
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    try {
      if (Object.keys(posicionesManuales).length > 0) {
        localStorage.setItem("dev_conceptual_posiciones", JSON.stringify(posicionesManuales));
      }
    } catch {
      // ignorar errores de localStorage
    }
  }, [posicionesManuales]);
  const arrastrandoNodo = useRef<{
    nombre: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    movido: boolean;
  } | null>(null);
  const [entidadSeleccionada, setEntidadSeleccionada] = useState<string | null>(null);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onFsChange = () => setPantallaCompleta(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && contenedorRef.current) {
        await contenedorRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setPantallaCompleta((v) => !v);
    }
  };

  const BOX_W = 190;
  const BOX_H = 54;
  const GAP_X = 260;
  const GAP_Y = 190;
  const COLS = 4;

  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number; w: number; h: number; tabla: TablaEsquema }>();
    tablas.forEach((t, idx) => {
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const manual = posicionesManuales[t.nombre];
      const x = manual ? manual.x : col * (BOX_W + GAP_X);
      const y = manual ? manual.y : row * (BOX_H + GAP_Y);
      pos.set(t.nombre, { x, y, w: BOX_W, h: BOX_H, tabla: t });
    });
    return pos;
  }, [tablas, posicionesManuales]);

  const relacionadas = useMemo(() => {
    if (!entidadSeleccionada) return new Set<string>();
    const s = new Set<string>([entidadSeleccionada]);
    for (const r of relaciones) {
      if (r.tablaOrigen === entidadSeleccionada) s.add(r.tablaDestino);
      if (r.tablaDestino === entidadSeleccionada) s.add(r.tablaOrigen);
    }
    return s;
  }, [entidadSeleccionada, relaciones]);

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest("[data-conceptual-node]")) return;
    setArrastrando(true);
    inicioArrastre.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (arrastrandoNodo.current) {
      const dx = (e.clientX - arrastrandoNodo.current.startX) / zoom;
      const dy = (e.clientY - arrastrandoNodo.current.startY) / zoom;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) arrastrandoNodo.current.movido = true;
      const nombre = arrastrandoNodo.current.nombre;
      setPosicionesManuales((prev) => ({
        ...prev,
        [nombre]: {
          x: arrastrandoNodo.current!.origX + dx,
          y: arrastrandoNodo.current!.origY + dy,
        },
      }));
      return;
    }
    if (!arrastrando) return;
    setPan({ x: e.clientX - inicioArrastre.current.x, y: e.clientY - inicioArrastre.current.y });
  };

  const handleMouseUp = () => {
    setArrastrando(false);
    if (arrastrandoNodo.current) {
      const fueMovido = arrastrandoNodo.current.movido;
      arrastrandoNodo.current = null;
      if (fueMovido) {
        setPosicionesManuales((actual) => {
          fetch("/api/desarrollador/layout", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tipo: "conceptual", posiciones: actual }),
          }).catch(() => {});
          return actual;
        });
        setTimeout(() => {
          arrastrandoNodo.current = null;
        }, 0);
      }
    }
  };

  return (
    <div ref={contenedorRef} className={cn(pantallaCompleta && "bg-white h-screen w-screen flex flex-col")}>
    <Card className={cn("overflow-hidden", pantallaCompleta && "flex-1 flex flex-col rounded-none border-0")}>
      <CardHeader className="flex-wrap gap-2 border-b border-slate-100 bg-slate-50/60 py-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-teal-700" />
          <CardTitle>Diseño Conceptual (Entidad – Relación)</CardTitle>
          <Badge tone="slate">{tablas.length} entidades</Badge>
          <Badge tone="teal">{relaciones.length} relaciones</Badge>
        </div>
        <div className="flex items-center gap-1.5">
          {entidadSeleccionada && (
            <Button variant="ghost" size="sm" onClick={() => setEntidadSeleccionada(null)} className="text-xs">
              Limpiar selección
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}>
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="min-w-[44px] text-center text-xs font-medium text-slate-600">
            {Math.round(zoom * 100)}%
          </span>
          <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}>
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={toggleFullscreen}
            title={pantallaCompleta ? "Salir de pantalla completa (Esc)" : "Pantalla completa (F11)"}
          >
            {pantallaCompleta ? "Salir pantalla completa" : "Pantalla grande"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setZoom(0.65);
              setPan({ x: 30, y: 30 });
              setPosicionesManuales({});
              fetch("/api/desarrollador/layout", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tipo: "conceptual", posiciones: {} }),
              }).catch(() => {});
              try {
                localStorage.removeItem("dev_conceptual_posiciones");
              } catch {
                // ignorar
              }
            }}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className={cn("p-0", pantallaCompleta && "flex-1")}>
        <div className={cn("relative w-full overflow-hidden bg-slate-50", pantallaCompleta ? "h-full min-h-[calc(100vh-140px)]" : "h-[620px]")}>
          <svg
            className={cn("h-full w-full select-none", arrastrando ? "cursor-grabbing" : "cursor-grab")}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <defs>
              <pattern id="conceptual-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="#cbd5e1" opacity="0.6" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#conceptual-grid)" />
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {relaciones.map((rel, idx) => {
                const orig = layout.get(rel.tablaOrigen);
                const dest = layout.get(rel.tablaDestino);
                if (!orig || !dest) return null;
                const activa =
                  !entidadSeleccionada ||
                  rel.tablaOrigen === entidadSeleccionada ||
                  rel.tablaDestino === entidadSeleccionada;
                const x1 = orig.x + orig.w / 2;
                const y1 = orig.y + orig.h / 2;
                const x2 = dest.x + dest.w / 2;
                const y2 = dest.y + dest.h / 2;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const stroke = activa ? (entidadSeleccionada ? "#0D7A72" : "#64748b") : "#cbd5e1";

                return (
                  <g key={`c-${rel.tablaOrigen}-${rel.columnaOrigen}-${idx}`} opacity={activa ? 1 : 0.2}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={activa && entidadSeleccionada ? 2 : 1.3} />
                    <polygon
                      points={`${mx},${my - 14} ${mx + 22},${my} ${mx},${my + 14} ${mx - 22},${my}`}
                      fill="#ffffff"
                      stroke={stroke}
                      strokeWidth={1.4}
                    />
                    <text x={mx} y={my + 3} textAnchor="middle" fontSize={8} fontWeight={700} fill={stroke}>
                      1:N
                    </text>
                    <text x={(x1 + mx) / 2} y={(y1 + my) / 2 - 4} fontSize={10} fontWeight={700} fill="#0f172a">
                      N
                    </text>
                    <text x={(x2 + mx) / 2} y={(y2 + my) / 2 - 4} fontSize={10} fontWeight={700} fill="#0f172a">
                      1
                    </text>
                  </g>
                );
              })}

              {Array.from(layout.values()).map(({ x, y, w, h, tabla }) => {
                const esSel = entidadSeleccionada === tabla.nombre;
                const atenuada = Boolean(entidadSeleccionada && !relacionadas.has(tabla.nombre));
                const attrs = tabla.columnas.slice(0, 6);
                const cx = w / 2;
                const cy = h / 2;
                return (
                  <g
                    key={tabla.nombre}
                    data-conceptual-node="true"
                    transform={`translate(${x}, ${y})`}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      arrastrandoNodo.current = {
                        nombre: tabla.nombre,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: x,
                        origY: y,
                        movido: false,
                      };
                    }}
                    onClick={() => {
                      if (arrastrandoNodo.current?.movido) return;
                      setEntidadSeleccionada((prev) => (prev === tabla.nombre ? null : tabla.nombre));
                    }}
                    className="cursor-grab active:cursor-grabbing"
                    opacity={atenuada ? 0.3 : 1}
                  >
                    {/* Óvalos de atributos alrededor de la entidad */}
                    {attrs.map((col, aIdx) => {
                      const angle = ((aIdx / Math.max(attrs.length, 1)) * Math.PI * 2) - Math.PI / 2;
                      const rx = w / 2 + 54;
                      const ry = h / 2 + 34;
                      const ax = cx + Math.cos(angle) * rx;
                      const ay = cy + Math.sin(angle) * ry;
                      const label = col.nombre.length > 13 ? `${col.nombre.slice(0, 12)}…` : col.nombre;
                      return (
                        <g key={`attr-${tabla.nombre}-${col.nombre}`}>
                          <line x1={cx} y1={cy} x2={ax} y2={ay} stroke="#94a3b8" strokeWidth={0.9} />
                          <ellipse
                            cx={ax}
                            cy={ay}
                            rx={42}
                            ry={13}
                            fill={col.esPk ? "#fef3c7" : "#ffffff"}
                            stroke={col.esPk ? "#d97706" : "#94a3b8"}
                            strokeWidth={col.esPk ? 1.3 : 1}
                          />
                          <text
                            x={ax}
                            y={ay + 3}
                            textAnchor="middle"
                            fontSize={8}
                            fontWeight={col.esPk ? 700 : 500}
                            textDecoration={col.esPk ? "underline" : undefined}
                            fill={col.esPk ? "#92400e" : "#334155"}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            {label}
                          </text>
                        </g>
                      );
                    })}

                    <rect
                      width={w}
                      height={h}
                      rx={6}
                      fill={esSel ? "#f0fdfa" : "#ffffff"}
                      stroke={esSel ? "#0D7A72" : "#0f172a"}
                      strokeWidth={esSel ? 2.5 : 1.5}
                    />
                    <text
                      x={w / 2}
                      y={24}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight={700}
                      fill="#0f172a"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {tabla.nombre}
                    </text>
                    <text x={w / 2} y={40} textAnchor="middle" fontSize={9} fill="#64748b">
                      {tabla.columnas.length} atributos
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 bg-white px-4 py-2.5 text-[11px] text-slate-600">
          <span className="font-medium text-slate-800">Modelo Conceptual:</span>
          <span>Rectángulos = Entidades</span>
          <span>Óvalos = Atributos (PK subrayada)</span>
          <span>Rombos = Relaciones (1:N)</span>
          <span>Arrastra las entidades libremente para organizar la vista</span>
        </div>
      </CardContent>
    </Card>
    </div>
  );
}

function ErdTab({
  tablas,
  relaciones,
}: {
  tablas: TablaEsquema[];
  relaciones: RelacionEsquema[];
}) {
  const [zoom, setZoom] = useState(0.9);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [arrastrando, setArrastrando] = useState(false);
  const inicioArrastre = useRef({ x: 0, y: 0 });
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onFsChange = () => setPantallaCompleta(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && contenedorRef.current) {
        await contenedorRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setPantallaCompleta((v) => !v);
    }
  };
  const [posicionesManuales, setPosicionesManuales] = useState<
    Record<string, { x: number; y: number }>
  >({});

  useEffect(() => {
    let activo = true;
    fetch("/api/desarrollador/layout?tipo=erd")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (activo && data?.posiciones && Object.keys(data.posiciones).length > 0) {
          setPosicionesManuales(data.posiciones);
          return;
        }
        const saved = localStorage.getItem("dev_erd_posiciones");
        if (activo && saved) setPosicionesManuales(JSON.parse(saved));
      })
      .catch(() => {
        try {
          const saved = localStorage.getItem("dev_erd_posiciones");
          if (activo && saved) setPosicionesManuales(JSON.parse(saved));
        } catch {
          // ignorar
        }
      });
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    try {
      if (Object.keys(posicionesManuales).length > 0) {
        localStorage.setItem("dev_erd_posiciones", JSON.stringify(posicionesManuales));
      }
    } catch {
      // ignorar errores de localStorage
    }
  }, [posicionesManuales]);
  const arrastrandoNodo = useRef<{
    nombre: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    movido: boolean;
  } | null>(null);
  const [tablaSeleccionada, setTablaSeleccionada] = useState<string | null>(null);

  const BOX_W = 250;
  const HEADER_H = 32;
  const ROW_H = 22;
  const GAP_X = 90;
  const GAP_Y = 56;
  const COLS = 4;

  // Calcular posiciones de cada tabla en cuadrícula
  const layout = useMemo(() => {
    const pos = new Map<
      string,
      { x: number; y: number; w: number; h: number; tabla: TablaEsquema }
    >();
    const rowHeights: number[] = [];

    tablas.forEach((t, idx) => {
      const row = Math.floor(idx / COLS);
      const colsVisibles = Math.min(t.columnas.length, 10);
      const h = HEADER_H + Math.max(colsVisibles, 1) * ROW_H + (t.columnas.length > 10 ? 20 : 8);
      rowHeights[row] = Math.max(rowHeights[row] ?? 0, h);
    });

    const rowY: number[] = [0];
    for (let r = 1; r < rowHeights.length; r++) {
      rowY[r] = rowY[r - 1] + rowHeights[r - 1] + GAP_Y;
    }

    let maxX = 800;
    let maxY = 500;

    tablas.forEach((t, idx) => {
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const manual = posicionesManuales[t.nombre];
      const x = manual ? manual.x : col * (BOX_W + GAP_X);
      const y = manual ? manual.y : (rowY[row] ?? 0);
      const colsVisibles = Math.min(t.columnas.length, 10);
      const h = HEADER_H + Math.max(colsVisibles, 1) * ROW_H + (t.columnas.length > 10 ? 20 : 8);
      pos.set(t.nombre, { x, y, w: BOX_W, h, tabla: t });
      maxX = Math.max(maxX, x + BOX_W + 60);
      maxY = Math.max(maxY, y + h + 60);
    });

    return { pos, width: maxX, height: maxY };
  }, [tablas, posicionesManuales]);

  const tablasRelacionadas = useMemo(() => {
    if (!tablaSeleccionada) return new Set<string>();
    const s = new Set<string>([tablaSeleccionada]);
    for (const r of relaciones) {
      if (r.tablaOrigen === tablaSeleccionada) s.add(r.tablaDestino);
      if (r.tablaDestino === tablaSeleccionada) s.add(r.tablaOrigen);
    }
    return s;
  }, [tablaSeleccionada, relaciones]);

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest("[data-erd-node]")) return;
    setArrastrando(true);
    inicioArrastre.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (arrastrandoNodo.current) {
      const dx = (e.clientX - arrastrandoNodo.current.startX) / zoom;
      const dy = (e.clientY - arrastrandoNodo.current.startY) / zoom;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        arrastrandoNodo.current.movido = true;
      }
      const nombre = arrastrandoNodo.current.nombre;
      const nx = arrastrandoNodo.current.origX + dx;
      const ny = arrastrandoNodo.current.origY + dy;
      setPosicionesManuales((prev) => ({
        ...prev,
        [nombre]: { x: nx, y: ny },
      }));
      return;
    }
    if (!arrastrando) return;
    setPan({
      x: e.clientX - inicioArrastre.current.x,
      y: e.clientY - inicioArrastre.current.y,
    });
  };

  const handleMouseUp = () => {
    setArrastrando(false);
    if (arrastrandoNodo.current) {
      const fueMovido = arrastrandoNodo.current.movido;
      arrastrandoNodo.current = null;
      if (fueMovido) {
        // Evitar que el click inmediato deseleccione al soltar tras arrastrar
        setTimeout(() => {
          arrastrandoNodo.current = null;
        }, 0);
      }
    }
  };

  if (tablas.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-xs text-slate-500">
          No se encontraron tablas en el esquema para generar el diagrama ERD.
        </CardContent>
      </Card>
    );
  }

  return (
    <div ref={contenedorRef} className={cn(pantallaCompleta && "bg-white h-screen w-screen flex flex-col")}>
    <Card className={cn("overflow-hidden", pantallaCompleta && "flex-1 flex flex-col rounded-none border-0")}>
      <CardHeader className="flex-wrap gap-2 border-b border-slate-100 bg-slate-50/60 py-3">
        <div className="flex items-center gap-2">
          <GitFork className="h-4 w-4 text-[#0D7A72]" />
          <CardTitle className="text-sm">
            Diagrama Entidad-Relación (Notación Pata de Gallo 1:N)
          </CardTitle>
          <Badge tone="teal">{relaciones.length} relaciones FK</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tablaSeleccionada && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTablaSeleccionada(null)}
              className="h-7 text-xs text-slate-600"
            >
              Limpiar selección ({tablaSeleccionada})
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.max(0.35, +(z - 0.15).toFixed(2)))}
            className="h-7 px-2"
            title="Alejar"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="min-w-[44px] text-center text-xs font-medium text-slate-600">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}
            className="h-7 px-2"
            title="Acercar"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={toggleFullscreen}
            className="h-7 px-2 text-xs"
            title={pantallaCompleta ? "Salir de pantalla completa (Esc)" : "Pantalla completa (F11)"}
          >
            {pantallaCompleta ? "Salir pantalla completa" : "Pantalla grande"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setZoom(0.9);
              setPan({ x: 24, y: 24 });
            }}
            className="h-7 px-2"
            title="Restablecer vista"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className={cn("p-0", pantallaCompleta && "flex-1")}>
        <div className={cn("relative w-full overflow-hidden bg-slate-50", pantallaCompleta ? "h-full min-h-[calc(100vh-110px)]" : "h-[620px]")}>
          <svg
            className={cn("h-full w-full select-none", arrastrando ? "cursor-grabbing" : "cursor-grab")}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <defs>
              <pattern id="erd-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="#cbd5e1" opacity="0.6" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#erd-grid)" />

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Líneas de relación Pata de Gallo (1:N) */}
              {relaciones.map((rel, idx) => {
                const orig = layout.pos.get(rel.tablaOrigen);
                const dest = layout.pos.get(rel.tablaDestino);
                if (!orig || !dest) return null;

                const activa =
                  !tablaSeleccionada ||
                  rel.tablaOrigen === tablaSeleccionada ||
                  rel.tablaDestino === tablaSeleccionada;

                const origCenterX = orig.x + orig.w / 2;
                const destCenterX = dest.x + dest.w / 2;

                // Puntos de anclaje laterales
                const x1 = origCenterX <= destCenterX ? orig.x + orig.w : orig.x;
                const y1 = orig.y + HEADER_H + 14;
                const x2 = origCenterX <= destCenterX ? dest.x : dest.x + dest.w;
                const y2 = dest.y + HEADER_H + 14;

                const dir1 = origCenterX <= destCenterX ? 1 : -1;
                const dir2 = origCenterX <= destCenterX ? -1 : 1;

                const midX = (x1 + x2) / 2;
                const pathD = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

                const stroke = activa
                  ? tablaSeleccionada
                    ? "#0D7A72"
                    : "#64748b"
                  : "#cbd5e1";

                return (
                  <g key={`${rel.tablaOrigen}-${rel.columnaOrigen}-${idx}`} opacity={activa ? 1 : 0.25}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={activa && tablaSeleccionada ? 2.2 : 1.4}
                    />
                    {/* Pata de gallo en lado N (origen FK): 3 puntas abiertas hacia el borde de la tabla */}
                    <line x1={x1 + dir1 * 12} y1={y1} x2={x1} y2={y1 - 6} stroke={stroke} strokeWidth={1.5} />
                    <line x1={x1 + dir1 * 12} y1={y1} x2={x1} y2={y1 + 6} stroke={stroke} strokeWidth={1.5} />
                    {/* Cardinalidad 1 en lado destino (PK) */}
                    <line x1={x2 + dir2 * 8} y1={y2 - 6} x2={x2 + dir2 * 8} y2={y2 + 6} stroke={stroke} strokeWidth={1.8} />
                  </g>
                );
              })}

              {/* Cajas de Tablas */}
              {Array.from(layout.pos.values()).map(({ x, y, w, h, tabla }) => {
                const esSeleccionada = tablaSeleccionada === tabla.nombre;
                const estaRelacionada = tablasRelacionadas.has(tabla.nombre);
                const atenuada = Boolean(tablaSeleccionada && !estaRelacionada);
                const colsVisibles = tabla.columnas.slice(0, 10);

                return (
                  <g
                    key={tabla.nombre}
                    data-erd-node="true"
                    transform={`translate(${x}, ${y})`}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      arrastrandoNodo.current = {
                        nombre: tabla.nombre,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: x,
                        origY: y,
                        movido: false,
                      };
                    }}
                    onClick={() => {
                      if (arrastrandoNodo.current?.movido) return;
                      setTablaSeleccionada((prev) => (prev === tabla.nombre ? null : tabla.nombre));
                    }}
                    className="cursor-grab active:cursor-grabbing"
                    opacity={atenuada ? 0.3 : 1}
                  >
                    <rect
                      width={w}
                      height={h}
                      rx={8}
                      fill="#ffffff"
                      stroke={esSeleccionada ? "#0D7A72" : "#cbd5e1"}
                      strokeWidth={esSeleccionada ? 2.5 : 1.2}
                    />
                    {/* Header de tabla */}
                    <path
                      d={`M 0 8 Q 0 0 8 0 L ${w - 8} 0 Q ${w} 0 ${w} 8 L ${w} ${HEADER_H} L 0 ${HEADER_H} Z`}
                      fill={esSeleccionada ? "#0D7A72" : "#0f172a"}
                    />
                    <text
                      x={10}
                      y={21}
                      fill="#ffffff"
                      fontSize={11.5}
                      fontWeight={700}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {tabla.nombre}
                    </text>

                    {/* Columnas */}
                    {colsVisibles.map((col, cIdx) => {
                      const cy = HEADER_H + 16 + cIdx * ROW_H;
                      return (
                        <g key={col.nombre}>
                          {col.esPk && (
                            <rect x={8} y={cy - 10} width={20} height={13} rx={3} fill="#fef3c7" />
                          )}
                          {col.esPk && (
                            <text x={11} y={cy} fontSize={8.5} fontWeight={700} fill="#b45309">
                              PK
                            </text>
                          )}
                          {!col.esPk && col.esFk && (
                            <rect x={8} y={cy - 10} width={20} height={13} rx={3} fill="#e0f2fe" />
                          )}
                          {!col.esPk && col.esFk && (
                            <text x={11} y={cy} fontSize={8.5} fontWeight={700} fill="#0369a1">
                              FK
                            </text>
                          )}
                          <text
                            x={34}
                            y={cy}
                            fontSize={10.5}
                            fill="#1e293b"
                            fontWeight={col.esPk ? 600 : 400}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            {col.nombre.length > 18 ? `${col.nombre.slice(0, 17)}…` : col.nombre}
                          </text>
                          <text
                            x={w - 8}
                            y={cy}
                            textAnchor="end"
                            fontSize={9}
                            fill="#64748b"
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            {col.tipo.split("(")[0]}
                          </text>
                        </g>
                      );
                    })}

                    {tabla.columnas.length > 10 && (
                      <text
                        x={w / 2}
                        y={h - 6}
                        textAnchor="middle"
                        fontSize={9.5}
                        fill="#64748b"
                      >
                        +{tabla.columnas.length - 10} columnas más
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Leyenda flotante */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] text-slate-600 shadow-sm backdrop-blur">
            <span className="font-medium text-slate-800">Leyenda:</span>
            <span className="flex items-center gap-1">
              <span className="rounded bg-amber-100 px-1 font-bold text-amber-800">PK</span> Clave Primaria
            </span>
            <span className="flex items-center gap-1">
              <span className="rounded bg-sky-100 px-1 font-bold text-sky-800">FK</span> Clave Foránea
            </span>
            <span>Haz clic en una tabla para resaltar sus relaciones 1:N</span>
          </div>
        </div>
      </CardContent>
    </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. PESTAÑA: EXPLORADOR DE TABLAS
   ═══════════════════════════════════════════════════════════════════════════ */

function ExploradorTab({ tablas }: { tablas: TablaEsquema[] }) {
  const [filtro, setFiltro] = useState("");
  const [tablaActiva, setTablaActiva] = useState<string>(tablas[0]?.nombre ?? "");
  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [resultado, setResultado] = useState<SqlResultado | null>(null);

  const tablasFiltradas = useMemo(
    () =>
      tablas.filter((t) =>
        t.nombre.toLowerCase().includes(filtro.trim().toLowerCase())
      ),
    [tablas, filtro]
  );

  const tablaDetalle = useMemo(
    () => tablas.find((t) => t.nombre === tablaActiva) ?? null,
    [tablas, tablaActiva]
  );

  const verPrimeros50 = async (nombreTabla: string) => {
    setCargandoDatos(true);
    setResultado(null);
    try {
      const sql = `SELECT * FROM ${nombreTabla} FETCH FIRST 50 ROWS ONLY`;
      const res = await fetch("/api/desarrollador/sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql }),
      });
      const data = await res.json();
      setResultado(normalizarResultadoSql(data, res.ok));
    } catch (err: any) {
      setResultado({
        columns: [],
        rows: [],
        error: err?.message ?? "Error al consultar registros",
      });
    } finally {
      setCargandoDatos(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Lista de tablas */}
      <Card className="lg:col-span-4">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle className="text-sm">Tablas ({tablasFiltradas.length})</CardTitle>
          </div>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              placeholder="Filtrar tabla..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto p-0">
          {tablasFiltradas.map((t) => (
            <button
              key={t.nombre}
              type="button"
              onClick={() => {
                setTablaActiva(t.nombre);
                setResultado(null);
              }}
              className={cn(
                "flex w-full items-center justify-between px-4 py-2.5 text-left text-xs transition-colors",
                tablaActiva === t.nombre
                  ? "bg-[#0D7A72]/10 font-semibold text-[#0D7A72]"
                  : "text-slate-700 hover:bg-slate-50"
              )}
            >
              <span className="font-mono">{t.nombre}</span>
              <Badge tone={tablaActiva === t.nombre ? "teal" : "slate"}>
                {t.columnas.length} cols
              </Badge>
            </button>
          ))}
          {tablasFiltradas.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-400">
              No hay tablas que coincidan.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detalle de columnas y vista previa */}
      <div className="space-y-4 lg:col-span-8">
        {tablaDetalle ? (
          <>
            <Card>
              <CardHeader className="flex-wrap gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Table2 className="h-4 w-4 text-[#0D7A72]" />
                  <CardTitle className="font-mono text-sm">{tablaDetalle.nombre}</CardTitle>
                </div>
                <Button
                  size="sm"
                  onClick={() => verPrimeros50(tablaDetalle.nombre)}
                  disabled={cargandoDatos}
                  className="gap-1.5"
                >
                  <Play className="h-3.5 w-3.5" />
                  {cargandoDatos ? "Consultando..." : "Ver primeros 50 registros"}
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-2">Columna</th>
                        <th className="px-4 py-2">Tipo</th>
                        <th className="px-4 py-2">Nulo</th>
                        <th className="px-4 py-2">Restricciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tablaDetalle.columnas.map((col) => (
                        <tr key={col.nombre} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2 font-mono font-medium text-slate-800">
                            {col.nombre}
                          </td>
                          <td className="px-4 py-2 font-mono text-slate-600">{col.tipo}</td>
                          <td className="px-4 py-2 text-slate-500">
                            {col.nulo ? "Sí" : "NOT NULL"}
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {col.esPk && (
                                <Badge tone="amber" className="gap-1">
                                  <KeyRound className="h-2.5 w-2.5" /> PK
                                </Badge>
                              )}
                              {col.esFk && (
                                <Badge tone="sky" className="gap-1">
                                  <Link2 className="h-2.5 w-2.5" /> FK → {col.fkTabla}
                                  {col.fkColumna ? `.${col.fkColumna}` : ""}
                                </Badge>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {resultado && (
              <TablaResultadosSql
                titulo={`Primeros 50 registros de ${tablaDetalle.nombre}`}
                resultado={resultado}
              />
            )}
          </>
        ) : (
          <Card>
            <CardContent className="p-8 text-center text-xs text-slate-400">
              Selecciona una tabla de la izquierda para ver su estructura.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. PESTAÑA: EDITOR SQL CONTROLADO
   ═══════════════════════════════════════════════════════════════════════════ */

function EditorSqlTab() {
  const [sql, setSql] = useState(PLANTILLAS_SQL[0].sql);
  const [ejecutando, setEjecutando] = useState(false);
  const [resultado, setResultado] = useState<SqlResultado | null>(null);

  const ejecutarSql = async () => {
    if (!sql.trim()) return;
    setEjecutando(true);
    try {
      const res = await fetch("/api/desarrollador/sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql }),
      });
      const data = await res.json();
      setResultado(normalizarResultadoSql(data, res.ok));
    } catch (err: any) {
      setResultado({
        columns: [],
        rows: [],
        error: err?.message ?? "Error de red al ejecutar SQL",
      });
    } finally {
      setEjecutando(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-wrap gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle className="text-sm">Editor SQL Controlado</CardTitle>
          </div>
          <Button
            size="sm"
            onClick={ejecutarSql}
            disabled={ejecutando || !sql.trim()}
            className="gap-1.5"
          >
            <Play className="h-3.5 w-3.5" />
            {ejecutando ? "Ejecutando..." : "Ejecutar (Ctrl+Enter)"}
          </Button>
        </CardHeader>

        <CardContent className="space-y-3 pt-4">
          {/* Plantillas SQL */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Plantillas SQL</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PLANTILLAS_SQL.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSql(p.sql)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                    p.categoria === "Paquete PKG_*"
                      ? "border-teal-200 bg-teal-50/60 text-teal-800 hover:bg-teal-100/70"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  )}
                >
                  {p.titulo}
                </button>
              ))}
            </div>
          </div>

          {/* Textarea SQL */}
          <textarea
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                ejecutarSql();
              }
            }}
            rows={9}
            spellCheck={false}
            placeholder="Escribe una consulta SELECT o bloque PL/SQL controlado (PKG_*)..."
            className="w-full rounded-lg border border-slate-200 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-100 focus:border-[#0D7A72] focus:outline-none focus:ring-2 focus:ring-[#0D7A72]/30"
          />
        </CardContent>
      </Card>

      {/* Panel de errores / mensajes Oracle */}
      {resultado && (resultado.error || resultado.message) && (
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs",
            resultado.error
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          )}
        >
          {resultado.error ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <div className="space-y-1 font-mono">
            <div className="font-sans font-semibold">
              {resultado.error ? "Error / Mensaje Oracle" : "Ejecución completada"}
            </div>
            <pre className="whitespace-pre-wrap break-words">
              {resultado.error ?? resultado.message}
            </pre>
          </div>
        </div>
      )}

      {/* Tabla de resultados */}
      {resultado && !resultado.error && (
        <TablaResultadosSql titulo="Resultados de la consulta" resultado={resultado} />
      )}
    </div>
  );
}

/* ───────────────────────── Helpers compartidos ───────────────────────── */

function normalizarResultadoSql(data: any, ok: boolean): SqlResultado {
  if (!ok || data?.error) {
    return {
      columns: [],
      rows: [],
      error: data?.error ?? data?.message ?? "Error al ejecutar la sentencia SQL.",
    };
  }
  const rows: Record<string, unknown>[] = Array.isArray(data?.filas)
    ? data.filas
    : Array.isArray(data?.rows)
    ? data.rows
    : Array.isArray(data?.data)
    ? data.data
    : [];
  const columns: string[] = Array.isArray(data?.columnas)
    ? data.columnas
    : Array.isArray(data?.columns)
    ? data.columns
    : rows.length > 0
    ? Object.keys(rows[0])
    : [];

  return {
    columns,
    rows,
    rowCount: data?.rowCount ?? rows.length,
    message: data?.message ?? data?.dbmsOutput,
    elapsedMs: data?.elapsedMs,
  };
}

function TablaResultadosSql({
  titulo,
  resultado,
}: {
  titulo: string;
  resultado: SqlResultado;
}) {
  return (
    <Card>
      <CardHeader className="border-b border-slate-100 py-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm">{titulo}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge tone="teal">{resultado.rows.length} filas</Badge>
            {typeof resultado.elapsedMs === "number" && (
              <Badge tone="slate">{resultado.elapsedMs} ms</Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {resultado.rows.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            La consulta no devolvió registros.
          </div>
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  {resultado.columns.map((col) => (
                    <th key={col} className="whitespace-nowrap px-3.5 py-2 font-mono">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resultado.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {resultado.columns.map((col) => {
                      const val = row[col];
                      return (
                        <td
                          key={col}
                          className="max-w-[260px] truncate whitespace-nowrap px-3.5 py-2 font-mono text-slate-700"
                          title={val === null || val === undefined ? "NULL" : String(val)}
                        >
                          {val === null || val === undefined ? (
                            <span className="italic text-slate-400">NULL</span>
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
