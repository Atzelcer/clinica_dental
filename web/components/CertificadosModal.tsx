"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Plus } from "lucide-react";
import { Badge, Button, Input, Select, Skeleton } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";

interface CertificadoRow {
  ID_CERTIFICADO: number;
  NUMERO_CERTIFICADO: string;
  TIPO: string;
  DIAS_REPOSO?: number | null;
  FECHA_EMISION: string;
  CONTENIDO?: string | null;
  PACIENTE: string;
  NRO_EXPEDIENTE: string;
  ODONTOLOGO: string;
}
interface AtencionOpt {
  ID_ATENCION: number;
  PACIENTE: string;
  FECHA: string;
  DIAGNOSTICO?: string | null;
}

const TIPO_LABEL: Record<string, string> = {
  SALUD_BUCAL: "Salud bucal",
  REPOSO: "Reposo",
  ASISTENCIA: "Asistencia",
};

export function CertificadosModal({
  open,
  onClose,
  atenciones,
}: {
  open: boolean;
  onClose: () => void;
  atenciones: AtencionOpt[];
}) {
  const [certs, setCerts] = useState<CertificadoRow[]>([]);
  const [cargando, setCargando] = useState(false);
  const [idAtencion, setIdAtencion] = useState("");
  const [tipo, setTipo] = useState("SALUD_BUCAL");
  const [dias, setDias] = useState("2");
  const [contenido, setContenido] = useState("Se certifica que el paciente recibió atención odontológica en Alba Dental.");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const j = await fetch("/api/certificados", { cache: "no-store" }).then((x) => x.json());
      setCerts(j.certificados ?? []);
    } catch {
      // se muestra el error al emitir
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (open) cargar();
  }, [open, cargar]);

  async function emitir(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    setOk(null);
    try {
      const r = await fetch("/api/certificados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_atencion: Number(idAtencion), tipo, dias: Number(dias), contenido }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No se pudo emitir el certificado.");
      setOk(`Certificado ${`CERT-`}${String(j.id_certificado ?? "").padStart(6, "0")} emitido.`);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Certificados clínicos" subtitle="Emite y consulta certificados (30/mes estimados en el modelo de volumen)" icon={<Award className="h-4 w-4" />} size="xl">
      <div className="space-y-4">
        <form onSubmit={emitir} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <p className="text-[11px] font-semibold text-slate-600">Emitir certificado</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600">Atención</span>
              <DropdownSelect
                value={idAtencion}
                onChange={setIdAtencion}
                placeholder="Seleccionar atención..."
                options={atenciones.map((a) => ({
                  value: String(a.ID_ATENCION),
                  label: `#${a.ID_ATENCION} · ${a.PACIENTE}`,
                  description: a.FECHA,
                }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600">Tipo</span>
              <Select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="SALUD_BUCAL">Salud bucal</option>
                <option value="REPOSO">Reposo</option>
                <option value="ASISTENCIA">Asistencia</option>
              </Select>
            </label>
          </div>
          {tipo === "REPOSO" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Días de reposo</span>
                <Input type="number" min={1} max={90} value={dias} onChange={(e) => setDias(e.target.value)} required />
              </label>
            </div>
          )}
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-600">Contenido</span>
            <Input value={contenido} onChange={(e) => setContenido(e.target.value)} required />
          </label>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
          {ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{ok}</p>}
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={guardando || !idAtencion}>
              <Plus className="h-3.5 w-3.5" />
              Emitir certificado
            </Button>
          </div>
        </form>

        <div>
          <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Certificados emitidos</p>
          {cargando ? (
            <Skeleton className="h-16 w-full" />
          ) : certs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
              Todavía no se emitieron certificados.
            </p>
          ) : (
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {certs.map((c) => (
                <div key={c.ID_CERTIFICADO} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-xs">
                  <span className={cn("font-mono font-semibold text-slate-800")}>{c.NUMERO_CERTIFICADO}</span>
                  <Badge tone="teal">{TIPO_LABEL[c.TIPO] ?? c.TIPO}</Badge>
                  {c.TIPO === "REPOSO" && c.DIAS_REPOSO ? <span className="text-slate-500">{c.DIAS_REPOSO} días</span> : null}
                  <span className="text-slate-600">{c.PACIENTE}</span>
                  <span className="ml-auto text-slate-400">{c.FECHA_EMISION}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
