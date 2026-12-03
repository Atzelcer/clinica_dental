"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Banknote,
  Ban,
  CreditCard,
  Landmark,
  QrCode,
  ReceiptText,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wallet,
  CalendarPlus,
  Search,
  Users,
  Eye,
  type LucideIcon,
} from "lucide-react";
import { Badge, type BadgeTone, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton, StatCard } from "@/components/ui";
import {
  bs,
  CitaModal,
  ClienteModal,
  CobroModal,
  EgresoModal,
  type ClienteRow,
  type OdontologoRow,
  type ProductoRow,
} from "@/components/CajaModales";

interface MetodoRow {
  METODO_PAGO: string;
  CANTIDAD: number;
  TOTAL: number;
}
interface Reciente {
  ID_FACTURA: number;
  NRO_FACTURA: string;
  CLIENTE: string;
  METODO_PAGO: string;
  TOTAL: number;
  ESTADO: string;
  FECHA: string;
}
interface CajaData {
  clientes: ClienteRow[];
  odontologos: OdontologoRow[];
  productos: ProductoRow[];
  por_metodo: MetodoRow[];
  anuladas_hoy: { N: number; TOTAL: number };
  mes: { TOTAL: number; VIGENTES: number; ANULADAS: number };
  egresos_mes: number;
  recientes: Reciente[];
  pendientes_facturar: number;
}

const METODOS: { clave: string; label: string; icono: LucideIcon; tone: BadgeTone }[] = [
  { clave: "EFECTIVO", label: "Efectivo", icono: Banknote, tone: "emerald" },
  { clave: "TARJETA", label: "Tarjeta", icono: CreditCard, tone: "sky" },
  { clave: "TRANSFERENCIA", label: "Transferencia", icono: Landmark, tone: "violet" },
  { clave: "QR", label: "QR", icono: QrCode, tone: "teal" },
];

function fechaLocal(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function fechaLarga(d = new Date()) {
  const t = d.toLocaleDateString("es-BO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function CajaPage() {
  const [data, setData] = useState<CajaData | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [cobroDe, setCobroDe] = useState<number | null>(null);
  const [cobroAbierto, setCobroAbierto] = useState(false);
  const [citaDe, setCitaDe] = useState<number | null>(null);
  const [citaAbierta, setCitaAbierta] = useState(false);
  const [egresoAbierto, setEgresoAbierto] = useState(false);
  const [fichaDe, setFichaDe] = useState<ClienteRow | null>(null);

  const abrirCobro = (id: number | null) => {
    setFichaDe(null);
    setCobroDe(id);
    setCobroAbierto(true);
  };
  const abrirCita = (id: number | null) => {
    setFichaDe(null);
    setCitaDe(id);
    setCitaAbierta(true);
  };

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const r = await fetch(`/api/caja?fecha=${fechaLocal()}`, { cache: "no-store" }).then((x) => x.json());
      if (r.error) throw new Error(r.error);
      setData(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la caja.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const resumen = useMemo(() => {
    const filas = METODOS.map((m) => {
      const r = data?.por_metodo.find((x) => x.METODO_PAGO === m.clave);
      return { ...m, cantidad: Number(r?.CANTIDAD ?? 0), total: Number(r?.TOTAL ?? 0) };
    });
    const totalHoy = filas.reduce((a, f) => a + f.total, 0);
    const cobrosHoy = filas.reduce((a, f) => a + f.cantidad, 0);
    return { filas, totalHoy, cobrosHoy };
  }, [data]);

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const lista = data?.clientes ?? [];
    if (!q) return lista;
    return lista.filter(
      (c) =>
        c.NOMBRE?.toLowerCase().includes(q) ||
        c.CI?.toLowerCase().includes(q) ||
        c.NRO_EXPEDIENTE?.toLowerCase().includes(q)
    );
  }, [data, busqueda]);

  const mesTotal = Number(data?.mes.TOTAL ?? 0);
  const mesVigentes = Number(data?.mes.VIGENTES ?? 0);
  const ticket = mesVigentes > 0 ? mesTotal / mesVigentes : 0;
  const utilidad = mesTotal - Number(data?.egresos_mes ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Caja</h1>
          <p className="text-xs text-slate-500">{fechaLarga()}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={cargar} disabled={cargando}>
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
          <Button variant="secondary" onClick={() => setEgresoAbierto(true)}>
            <TrendingDown className="h-3.5 w-3.5" />
            Registrar egreso
          </Button>
          <Button variant="secondary" onClick={() => abrirCita(null)}>
            <CalendarPlus className="h-3.5 w-3.5" />
            Nueva cita
          </Button>
          <Button onClick={() => abrirCobro(null)}>
            <Banknote className="h-3.5 w-3.5" />
            Nuevo cobro
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Cobrado hoy" value={bs(resumen.totalHoy)} helper={`${resumen.cobrosHoy} cobros vigentes`} icon={<Wallet className="h-4 w-4" />} />
        <StatCard label="Anuladas hoy" value={Number(data?.anuladas_hoy.N ?? 0)} helper={bs(Number(data?.anuladas_hoy.TOTAL ?? 0))} icon={<Ban className="h-4 w-4" />} accent="rose" />
        <StatCard label="Ingresos del mes" value={bs(mesTotal)} helper={`${mesVigentes} facturas · ticket ${bs(ticket)}`} icon={<TrendingUp className="h-4 w-4" />} accent="emerald" />
        <StatCard label="Por facturar" value={data?.pendientes_facturar ?? 0} helper="Tratamientos pendientes de cobro" icon={<ReceiptText className="h-4 w-4" />} accent="amber" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#0D7A72]" />
              <CardTitle>Cierre de caja del día</CardTitle>
            </div>
            <Badge tone="teal">{bs(resumen.totalHoy)}</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {cargando ? (
              <div className="space-y-2 p-5">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-center align-middle">Método de pago</th>
                      <th className="px-4 py-2.5 text-center align-middle">Cobros</th>
                      <th className="px-4 py-2.5 text-center align-middle">Total</th>
                      <th className="px-4 py-2.5 text-center align-middle">% del día</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {resumen.filas.map((f) => {
                      const Icono = f.icono;
                      const pct = resumen.totalHoy > 0 ? (f.total / resumen.totalHoy) * 100 : 0;
                      return (
                        <tr key={f.clave} className="align-middle hover:bg-slate-50/60">
                          <td className="px-4 py-2.5 text-center align-middle">
                            <Badge tone={f.tone}>
                              <Icono className="h-3 w-3" />
                              {f.label}
                            </Badge>
                          </td>
                          <td className="px-4 py-2.5 text-center align-middle tabular-nums text-slate-700">{f.cantidad}</td>
                          <td className="px-4 py-2.5 text-center align-middle font-display font-bold tabular-nums text-slate-900">{bs(f.total)}</td>
                          <td className="px-4 py-2.5 align-middle">
                            <div className="mx-auto flex max-w-[140px] items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div className="h-full rounded-full bg-[#0D7A72]" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="w-9 text-right tabular-nums text-slate-500">{pct.toFixed(0)}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-50/70 align-middle">
                      <td className="px-4 py-2.5 text-center font-semibold text-slate-900">Total del día</td>
                      <td className="px-4 py-2.5 text-center font-semibold tabular-nums text-slate-900">{resumen.cobrosHoy}</td>
                      <td className="px-4 py-2.5 text-center font-display font-bold tabular-nums text-[#0D7A72]">{bs(resumen.totalHoy)}</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#0D7A72]" />
              <CardTitle>Resumen del mes</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5">
              <span className="flex items-center gap-2 text-xs text-slate-600">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-600" /> Ingresos
              </span>
              <span className="font-display text-sm font-bold tabular-nums text-emerald-700">{bs(mesTotal)}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5">
              <span className="flex items-center gap-2 text-xs text-slate-600">
                <TrendingDown className="h-3.5 w-3.5 text-rose-600" /> Egresos
              </span>
              <span className="font-display text-sm font-bold tabular-nums text-rose-700">{bs(Number(data?.egresos_mes ?? 0))}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50 px-3 py-2.5">
              <span className="text-xs font-semibold text-[#0D7A72]">Utilidad neta</span>
              <span className="font-display text-sm font-bold tabular-nums text-[#0D7A72]">{bs(utilidad)}</span>
            </div>
            <div className="flex items-center justify-between px-1 pt-1 text-xs text-slate-500">
              <span>Facturas vigentes</span>
              <span className="font-semibold tabular-nums text-slate-800">{mesVigentes}</span>
            </div>
            <div className="flex items-center justify-between px-1 text-xs text-slate-500">
              <span>Facturas anuladas</span>
              <span className="font-semibold tabular-nums text-slate-800">{Number(data?.mes.ANULADAS ?? 0)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Clientes</CardTitle>
          </div>
          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input className="pl-8" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre, CI o expediente" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {clientesFiltrados.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No se encontraron clientes.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-center align-middle">#</th>
                    <th className="px-3 py-2.5 text-center align-middle">Cliente</th>
                    <th className="px-3 py-2.5 text-center align-middle">CI</th>
                    <th className="px-3 py-2.5 text-center align-middle">Por cobrar</th>
                    <th className="px-3 py-2.5 text-center align-middle">Pagado</th>
                    <th className="px-3 py-2.5 text-center align-middle">Facturas</th>
                    <th className="px-3 py-2.5 text-center align-middle">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientesFiltrados.map((c, i) => (
                    <tr key={c.ID_PACIENTE} className="align-middle hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 text-center align-middle tabular-nums text-slate-400">{i + 1}</td>
                      <td className="px-3 py-2.5 text-center align-middle">
                        <p className="font-semibold text-slate-900">{c.NOMBRE}</p>
                        <p className="font-mono text-[10px] text-slate-400">{c.NRO_EXPEDIENTE}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center align-middle font-mono text-slate-600">{c.CI}</td>
                      <td className="px-3 py-2.5 text-center align-middle">
                        {Number(c.PENDIENTE) > 0 ? (
                          <Badge tone="amber">{bs(c.PENDIENTE)}</Badge>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center align-middle font-display font-bold tabular-nums text-emerald-700">{bs(c.PAGADO)}</td>
                      <td className="px-3 py-2.5 text-center align-middle tabular-nums text-slate-600">{c.FACTURAS}</td>
                      <td className="px-3 py-2.5 text-center align-middle">
                        <div className="flex items-center justify-center gap-1">
                          <Button size="sm" onClick={() => abrirCobro(c.ID_PACIENTE)}>
                            <Banknote className="h-3.5 w-3.5" />
                            Cobrar
                          </Button>
                          <Button size="sm" variant="outline" title="Registrar cita" onClick={() => abrirCita(c.ID_PACIENTE)}>
                            <CalendarPlus className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="outline" title="Ver ficha y pagos" onClick={() => setFichaDe(c)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ReceiptText className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Últimos cobros</CardTitle>
          </div>
          <Link href="/facturas" className="text-xs font-semibold text-[#0D7A72] hover:underline">
            Ver todas las facturas
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {!data || data.recientes.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">Todavía no hay cobros registrados.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-center align-middle">N° Factura</th>
                    <th className="px-3 py-2.5 text-center align-middle">Cliente</th>
                    <th className="px-3 py-2.5 text-center align-middle">Fecha</th>
                    <th className="px-3 py-2.5 text-center align-middle">Método</th>
                    <th className="px-3 py-2.5 text-center align-middle">Total</th>
                    <th className="px-3 py-2.5 text-center align-middle">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recientes.map((f) => (
                    <tr key={f.ID_FACTURA} className="align-middle hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 text-center align-middle font-mono font-semibold text-slate-800">{f.NRO_FACTURA}</td>
                      <td className="px-3 py-2.5 text-center align-middle text-slate-700">{f.CLIENTE}</td>
                      <td className="px-3 py-2.5 text-center align-middle font-mono text-slate-500">{f.FECHA}</td>
                      <td className="px-3 py-2.5 text-center align-middle text-slate-600">{f.METODO_PAGO}</td>
                      <td className="px-3 py-2.5 text-center align-middle font-display font-bold tabular-nums text-slate-900">{bs(f.TOTAL)}</td>
                      <td className="px-3 py-2.5 text-center align-middle">
                        <Badge tone={f.ESTADO === "VIGENTE" ? "emerald" : "rose"}>{f.ESTADO === "VIGENTE" ? "Vigente" : "Anulada"}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <CobroModal
        open={cobroAbierto}
        onClose={() => setCobroAbierto(false)}
        clientes={data?.clientes ?? []}
        productos={data?.productos ?? []}
        idInicial={cobroDe}
        onHecho={cargar}
      />
      <CitaModal
        open={citaAbierta}
        onClose={() => setCitaAbierta(false)}
        clientes={data?.clientes ?? []}
        odontologos={data?.odontologos ?? []}
        idInicial={citaDe}
        onHecho={cargar}
      />
      <EgresoModal open={egresoAbierto} onClose={() => setEgresoAbierto(false)} onHecho={cargar} />
      <ClienteModal
        cliente={fichaDe}
        onClose={() => setFichaDe(null)}
        onCobrar={(id) => abrirCobro(id)}
        onCita={(id) => abrirCita(id)}
        onAnulada={cargar}
      />
    </div>
  );
}
