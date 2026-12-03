"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent, Badge } from "@/components/ui";

const flujoMensual = [
  { mes: "Jul", ingresos: 24200, egresos: 9800 },
  { mes: "Ago", ingresos: 26800, egresos: 11200 },
  { mes: "Sep", ingresos: 25400, egresos: 10100 },
  { mes: "Oct", ingresos: 29900, egresos: 12400 },
  { mes: "Nov", ingresos: 31500, egresos: 11800 },
  { mes: "Dic", ingresos: 34200, egresos: 12900 },
];

const porEspecialidad = [
  { area: "General", atenciones: 175 },
  { area: "Ortodoncia", atenciones: 112 },
  { area: "Endodoncia", atenciones: 84 },
  { area: "Pediatría", atenciones: 54 },
  { area: "Cirugía", atenciones: 35 },
];

export function DashboardCharts({ compact = false }: { compact?: boolean }) {
  const heightClass = compact ? "h-44" : "h-56";
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardHeader>
          <div>
            <CardTitle>Flujo Financiero Mensual (Bs)</CardTitle>
          </div>
          <Badge tone="emerald">+18.4% utilidad</Badge>
        </CardHeader>
        <CardContent className="pt-3 pb-3">
          <div className={`${heightClass} w-full`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={flujoMensual} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradTeal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D7A72" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#0D7A72" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradSlate" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94A3B8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#94A3B8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="ingresos"
                  name="Ingresos (Bs)"
                  stroke="#0D7A72"
                  strokeWidth={2.5}
                  fill="url(#gradTeal)"
                />
                <Area
                  type="monotone"
                  dataKey="egresos"
                  name="Egresos (Bs)"
                  stroke="#64748B"
                  strokeWidth={2}
                  fill="url(#gradSlate)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader>
          <div>
            <CardTitle>Atenciones por Especialidad</CardTitle>
          </div>
          <Badge tone="teal">460 / mes</Badge>
        </CardHeader>
        <CardContent className="pt-3 pb-3">
          <div className={`${heightClass} w-full`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={porEspecialidad} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="area" tick={{ fontSize: 10, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="atenciones" name="Atenciones" fill="#0D9488" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
