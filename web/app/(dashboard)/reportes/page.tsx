import { BarChart3, TrendingUp, PackageCheck, CalendarCheck2 } from "lucide-react";
import { query } from "@/lib/db";
import { Card, CardHeader, CardTitle, CardContent, Badge, StatCard } from "@/components/ui";
import { DashboardCharts } from "@/components/DashboardCharts";
import { ReportExportButton } from "@/components/ReportExportModal";

export const dynamic = "force-dynamic";

async function safeQuery<T>(sql: string): Promise<T[]> {
  try {
    return await query<T>(sql);
  } catch {
    return [];
  }
}

export default async function ReportesPage() {
  const [resumen, stock] = await Promise.all([
    safeQuery<any>(
      `SELECT TO_CHAR(mes, 'YYYY-MM') AS periodo, ingresos, egresos, utilidad
       FROM vw_resumen_financiero
       ORDER BY mes DESC
       FETCH FIRST 6 ROWS ONLY`
    ),
    safeQuery<any>("SELECT COUNT(*) AS N FROM vw_stock_vencimiento"),
  ]);

  const totalProd = stock[0]?.N ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Reportes</h1>
        <ReportExportButton />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Vistas Analíticas"
          value="4 Vistas"
          helper="Agenda, Historial, Stock y Finanzas"
          icon={<BarChart3 className="h-4 w-4" />}
        />
        <StatCard
          label="Meta Mensual"
          value="460 citas"
          helper="Capacidad óptima en 3 sillones"
          icon={<CalendarCheck2 className="h-4 w-4" />}
          accent="sky"
        />
        <StatCard
          label="Productos Auditados"
          value={`${totalProd} ítems`}
          helper="Control de caducidad FEFO"
          icon={<PackageCheck className="h-4 w-4" />}
          accent="emerald"
        />
      </div>

      <DashboardCharts compact />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Resumen Financiero Real (vw_resumen_financiero)</CardTitle>
          </div>
          <Badge tone="teal">Oracle 19c</Badge>
        </CardHeader>
        <CardContent className="p-0">
          {resumen.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No hay movimientos financieros registrados todavía.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-center align-middle">Periodo</th>
                    <th className="px-4 py-2.5 text-center align-middle">Ingresos (Bs)</th>
                    <th className="px-4 py-2.5 text-center align-middle">Egresos (Bs)</th>
                    <th className="px-4 py-2.5 text-center align-middle">Utilidad Neta (Bs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resumen.map((r, i) => (
                    <tr key={i} className="align-middle hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 text-center align-middle font-mono font-semibold text-slate-800">
                        {r.PERIODO}
                      </td>
                      <td className="px-4 py-2.5 text-center align-middle tabular-nums text-emerald-700">
                        Bs {Number(r.INGRESOS || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-center align-middle tabular-nums text-rose-700">
                        Bs {Number(r.EGRESOS || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-center align-middle font-display font-bold tabular-nums text-[#0D7A72]">
                        Bs {Number(r.UTILIDAD || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
