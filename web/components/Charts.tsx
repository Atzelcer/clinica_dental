"use client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

const ocupacion = [
  { dia: "Lun", citas: 22 }, { dia: "Mar", citas: 26 }, { dia: "Mie", citas: 24 },
  { dia: "Jue", citas: 28 }, { dia: "Vie", citas: 25 }, { dia: "Sab", citas: 20 },
];

export function Charts() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border bg-white p-5">
        <p className="text-sm font-semibold">Citas por dia</p>
        <div className="h-56"><ResponsiveContainer><BarChart data={ocupacion}><XAxis dataKey="dia" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Bar dataKey="citas" fill="#0F766E" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </div>
      <div className="rounded-2xl border bg-white p-5">
        <p className="text-sm font-semibold">Ingresos (Bs) por mes</p>
        <div className="h-56"><ResponsiveContainer><LineChart data={ocupacion.map((d, i) => ({ mes: d.dia, ingresos: 5200 + i * 900 }))}><XAxis dataKey="mes" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Line dataKey="ingresos" stroke="#0D9488" strokeWidth={3} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></div>
      </div>
    </div>
  );
}
