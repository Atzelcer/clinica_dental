"use client";

import { useEffect, useState } from "react";
import { Stethoscope, History, Award } from "lucide-react";
import { OdontogramaPro, type HallazgoFDI } from "@/components/OdontogramaPro";
import { Card, CardContent, Input, Badge, Button } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { Modal } from "@/components/Modal";
import { CertificadosModal } from "@/components/CertificadosModal";
import { PostAtencionModal, type ResultadoAtencion } from "@/components/PostAtencionModal";
import { AlertTriangle } from "lucide-react";

interface CitaOpt {
  ID_CITA: number;
  PACIENTE: string;
  NRO_EXPEDIENTE: string;
  ALERGIAS: string | null;
  ODONTOLOGO: string;
  MOTIVO: string;
  ESTADO: string;
  FECHA_STR: string;
}

interface AtencionHist {
  ID_ATENCION: number;
  ID_CITA: number;
  DIAGNOSTICO: string;
  FECHA: string;
  PACIENTE: string;
}

export default function AtencionesPage() {
  const [citas, setCitas] = useState<CitaOpt[]>([]);
  const [atenciones, setAtenciones] = useState<AtencionHist[]>([]);
  const [histOpen, setHistOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);

  const [idCita, setIdCita] = useState("");
  const [diagnostico, setDiagnostico] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [hallazgos, setHallazgos] = useState<HallazgoFDI[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [resultado, setResultado] = useState<ResultadoAtencion | null>(null);

  const citaActual = citas.find((c) => String(c.ID_CITA) === idCita) ?? null;

  async function cargarDatos() {
    const res = await fetch("/api/atenciones");
    const data = await res.json();
    const listCitas: CitaOpt[] = data.citas ?? [];
    setCitas(listCitas);
    setAtenciones(data.atenciones ?? []);
    setIdCita((actual) =>
      listCitas.some((c) => String(c.ID_CITA) === actual)
        ? actual
        : listCitas.length > 0
          ? String(listCitas[0].ID_CITA)
          : ""
    );
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  async function guardarAtencion() {
    if (!citaActual) {
      setMensaje({ ok: false, texto: "Selecciona la cita del paciente que estás atendiendo." });
      return;
    }
    if (!diagnostico.trim()) {
      setMensaje({ ok: false, texto: "Escribe el diagnóstico principal antes de guardar la atención." });
      return;
    }
    setGuardando(true);
    setMensaje(null);
    try {
      const res = await fetch("/api/atenciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_cita: Number(idCita),
          motivo_consulta: citaActual.MOTIVO || "Consulta odontológica",
          diagnostico,
          observaciones,
          hallazgos: hallazgos.map((h) => ({
            pieza: Number(h.pieza),
            superficie: h.superficie,
            hallazgo: h.hallazgo,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ ok: false, texto: data.error || "Error al guardar atención" });
      } else {
        setMensaje(null);
        setResultado(data as ResultadoAtencion);
        setDiagnostico("");
        setObservaciones("");
        setHallazgos([]);
        await cargarDatos();
      }
    } catch (err) {
      setMensaje({ ok: false, texto: String(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-3 lg:h-[calc(100vh-6.5rem)]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Odontograma</h1>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCertOpen(true)}>
            <Award className="h-3.5 w-3.5" />
            Certificados
          </Button>
          <Button variant="outline" size="sm" onClick={() => setHistOpen(true)}>
            <History className="h-3.5 w-3.5" />
            Historial ({atenciones.length})
          </Button>
          <Badge tone="teal">
            <Stethoscope className="h-3 w-3" />
            RT02 · ACID
          </Badge>
        </div>
      </div>

      {/* Cabecera compacta en 1 fila */}
      <Card className="shrink-0">
        <CardContent className="grid gap-3 p-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Cita vinculada
            </label>
            <DropdownSelect
              value={idCita}
              onChange={setIdCita}
              options={citas.map((c) => ({
                value: String(c.ID_CITA),
                label: `#${c.ID_CITA} · ${c.PACIENTE}`,
                description: `${c.FECHA_STR} — ${c.ESTADO}`,
              }))}
              placeholder={citas.length === 0 ? "Sin citas pendientes" : "Selecciona la cita"}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Diagnóstico principal
            </label>
            <Input
              value={diagnostico}
              onChange={(e) => setDiagnostico(e.target.value)}
              placeholder="Ej.: Caries oclusal en molar 16"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Observaciones
            </label>
            <Input
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Notas de la sesión (opcional)"
            />
          </div>
        </CardContent>
      </Card>

      {citaActual?.ALERGIAS && !/ninguna/i.test(citaActual.ALERGIAS) && (
        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <b>{citaActual.PACIENTE}</b> tiene alergias registradas: {citaActual.ALERGIAS}
          </span>
        </div>
      )}
      {citas.length === 0 && (
        <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          No tienes citas pendientes de atender. Las citas aparecen aquí cuando están programadas o confirmadas.
        </div>
      )}

      <OdontogramaPro
        hallazgos={hallazgos}
        onChange={setHallazgos}
        onGuardar={guardarAtencion}
        guardando={guardando}
        mensaje={mensaje}
      />

      <PostAtencionModal resultado={resultado} onClose={() => setResultado(null)} />

      <CertificadosModal open={certOpen} onClose={() => setCertOpen(false)} atenciones={atenciones} />

      <Modal
        open={histOpen}
        onClose={() => setHistOpen(false)}
        title="Historial de Atenciones Clínicas"
        subtitle="Registros inmutables protegidos por RN08 (trg_no_delete_atencion)"
        icon={<History className="h-4 w-4" />}
        size="lg"
      >
        {atenciones.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            Aún no hay atenciones registradas.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {atenciones.map((a) => (
              <div key={a.ID_ATENCION} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Atención #{a.ID_ATENCION} · {a.PACIENTE}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">{a.DIAGNOSTICO}</p>
                </div>
                <Badge tone="slate">{a.FECHA}</Badge>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
