import { DientesFondo } from "@/components/DientesFondo";
import Link from "next/link";
import {
  Users,
  CalendarCheck2,
  Receipt,
  AlertTriangle,
  ArrowUpRight,
  Stethoscope,
  Sparkles,
  Pill,
} from "lucide-react";
import { query } from "@/lib/db";
import { obtenerClinica } from "@/lib/branding";
import { StatCard, Card, CardHeader, CardTitle, CardContent, Badge, Button } from "@/components/ui";
import { DashboardCharts } from "@/components/DashboardCharts";

export const dynamic = "force-dynamic";

async function safeQuery<T>(sql: string): Promise<T[]> {
  try {
    return await query<T>(sql);
  } catch {
    return [];
  }
}

export default async function DashboardPage() {
  const clinica = await obtenerClinica();

  const [p, c, f, s, ag, farm] = await Promise.all([
    safeQuery<{ N: number }>("SELECT COUNT(*) AS N FROM paciente"),
    safeQuery<{ N: number }>("SELECT COUNT(*) AS N FROM cita"),
    safeQuery<{ T: number }>("SELECT NVL(SUM(total), 0) AS T FROM factura WHERE estado = 'VIGENTE'"),
    safeQuery<{ N: number }>(
      "SELECT COUNT(*) AS N FROM vw_stock_vencimiento WHERE estado_vencimiento <> 'OK' OR estado_stock <> 'OK'"
    ),
    safeQuery<any>(
      `SELECT id_cita, paciente, odontologo, motivo, estado, duracion_minutos,
              TO_CHAR(fecha_hora_inicio, 'HH24:MI') AS hora
       FROM vw_agenda_diaria
       ORDER BY fecha_hora_inicio DESC
       FETCH FIRST 4 ROWS ONLY`
    ),
    safeQuery<any>(
      `SELECT codigo, nombre, stock_actual, estado_vencimiento, estado_stock
       FROM vw_stock_vencimiento
       ORDER BY id_producto
       FETCH FIRST 4 ROWS ONLY`
    ),
  ]);

  const totalPacientes = p[0]?.N ?? 0;
  const citasTotal = c[0]?.N ?? 0;
  const ingresosTotal = f[0]?.T ?? 0;
  const stockCritico = s[0]?.N ?? 0;

  return (
    <div className="flex h-full w-full flex-col gap-4">
      {/* Banner compacto full-width */}
      <div className="relative overflow-hidden rounded-2xl border border-teal-200/70 bg-gradient-to-r from-[#0D7A72] via-[#0F8C82] to-[#129E92] px-6 py-4 text-white shadow-xs">
        <DientesFondo />
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <img
              src={clinica.logotipo}
              alt={clinica.nombre}
              className="h-11 w-11 rounded-xl bg-white/10 p-0.5 ring-2 ring-white/30"
            />
            <div>
              <div className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-teal-50">
                <Sparkles className="h-2.5 w-2.5" />
                {clinica.razonSocial}
              </div>
              <h1 className="font-display text-xl font-bold tracking-tight">
                Bienvenido a {clinica.nombre}
              </h1>
              <p className="text-[11px] text-teal-100">
                {clinica.direccion} · NIT {clinica.nit}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/atenciones">
              <Button size="sm" variant="secondary" className="border-0 bg-white/15 text-white hover:bg-white/25">
                <Stethoscope className="h-3.5 w-3.5" />
                Odontograma
              </Button>
            </Link>
            <Link href="/citas">
              <Button size="sm" className="bg-white text-[#0D7A72] hover:bg-teal-50">
                Agendar Cita
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 4 KPIs reales desde Oracle */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pacientes Registrados"
          value={totalPacientes}
          helper="Expedientes activos"
          trend="En vivo"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Citas en Agenda"
          value={citasTotal}
          helper="Validadas con RN04 (RT01)"
          icon={<CalendarCheck2 className="h-4 w-4" />}
          accent="sky"
        />
        <StatCard
          label="Facturación Emitida"
          value={`Bs ${ingresosTotal.toLocaleString("es-BO", { minimumFractionDigits: 2 })}`}
          helper="Comprobantes SIN vigentes"
          trend="RT06"
          icon={<Receipt className="h-4 w-4" />}
          accent="emerald"
        />
        <StatCard
          label="Alertas de Farmacia"
          value={stockCritico}
          helper="Vencidos o bajo stock mínimo"
          trend={stockCritico > 0 ? "Atención" : "OK"}
          icon={<AlertTriangle className="h-4 w-4" />}
          accent={stockCritico > 0 ? "amber" : "teal"}
        />
      </div>

      {/* Graficas compactas */}
      <DashboardCharts compact />

      {/* Fila inferior equilibrada en 3 columnas full-width */}
      <div className="grid flex-1 gap-4 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-5">
          <CardHeader>
            <CardTitle>Próximas Citas</CardTitle>
            <Link href="/citas" className="text-xs font-semibold text-[#0D7A72] hover:underline">
              Ver grilla →
            </Link>
          </CardHeader>
          <CardContent className="flex-1 p-0">
            {ag.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No hay citas programadas todavía.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {ag.map((c) => (
                  <div
                    key={c.ID_CITA}
                    className="flex items-center justify-between gap-3 px-5 py-2.5 transition-colors hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-12 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[11px] font-bold tabular-nums text-[#0D7A72]">
                        {c.HORA}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {c.PACIENTE}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {c.ODONTOLOGO} · {c.MOTIVO}
                        </p>
                      </div>
                    </div>
                    <Badge
                      tone={
                        c.ESTADO === "ATENDIDA"
                          ? "emerald"
                          : c.ESTADO === "CANCELADA"
                            ? "rose"
                            : "teal"
                      }
                    >
                      {c.ESTADO}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-3">
          <CardHeader>
            <div className="flex items-center gap-1.5">
              <Pill className="h-3.5 w-3.5 text-[#0D7A72]" />
              <CardTitle>Farmacia en Vivo</CardTitle>
            </div>
            <Link href="/farmacia" className="text-xs font-semibold text-[#0D7A72] hover:underline">
              Ver stock →
            </Link>
          </CardHeader>
          <CardContent className="flex-1 space-y-2 p-3.5">
            {farm.map((item) => (
              <div
                key={item.CODIGO}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800">{item.NOMBRE}</p>
                  <p className="font-mono text-[10px] text-slate-400">
                    {item.CODIGO} · Stock: {item.STOCK_ACTUAL}
                  </p>
                </div>
                <Badge tone={item.ESTADO_VENCIMIENTO === "OK" ? "emerald" : "rose"}>
                  {item.ESTADO_VENCIMIENTO}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-4">
          <CardHeader>
            <CardTitle>Paquetes PL/SQL Activos</CardTitle>
            <Badge tone="emerald">7 / 7 VALID</Badge>
          </CardHeader>
          <CardContent className="flex-1 space-y-1.5 p-3.5">
            {[
              { pkg: "PKG_PACIENTES_CITAS", desc: "Expediente, RN03 tutor, RT01 citas" },
              { pkg: "PKG_ATENCION_CLINICA", desc: "Historia, odontograma FDI y RT02" },
              { pkg: "PKG_FARMACIA_INVENTARIO", desc: "Compras RT04 y salidas RT05" },
              { pkg: "PKG_FACTURACION_FINANZAS", desc: "Facturas XOR RT06, anulación RT07" },
            ].map((item) => (
              <div
                key={item.pkg}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] font-semibold text-[#0D7A72]">
                    {item.pkg}
                  </p>
                  <p className="truncate text-[10px] text-slate-500">{item.desc}</p>
                </div>
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
