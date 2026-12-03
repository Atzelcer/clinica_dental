"use client";

import { useEffect, useState } from "react";
import { Stethoscope, History, Award } from "lucide-react";
import { OdontogramaPro, type HallazgoFDI } from "@/components/OdontogramaPro";
import { Card, CardContent, Input, Badge, Button } from "@/components/ui";
import { DropdownSelect } from "@/components/DropdownSelect";
import { Modal } from "@/components/Modal";
import { CertificadosModal } from "@/components/CertificadosModal";

interface CitaOpt {
  ID_CITA: number;
  PACIENTE: string;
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

  const [idCita, setIdCita] = useState("1");
  const [motivoConsulta, setMotivoConsulta] = useState("Control y evaluación odontológica");
  const [diagnostico, setDiagnostico] = useState("Caries oclusal en molar 16 y restauración previa en 26");
  const [observaciones, setObservaciones] = useState("Paciente colaborador. Se indica resina compuesta.");
  const [hallazgos, setHallazgos] = useState<HallazgoFDI[]>([
    { pieza: "16", superficie: "O", condicion: "caries", hallazgo: "Caries (O)" },
    { pieza: "26", superficie: "M", condicion: "restoration", hallazgo: "Restauración (M)" },
    { pieza: "36", superficie: "O", condicion: "endo", hallazgo: "Endodoncia (O)" },
  ]);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  async function cargarDatos() {
    const res = await fetch("/api/atenciones");
    const data = await res.json();
    const listCitas: CitaOpt[] = data.citas ?? [];
    setCitas(listCitas);
    setAtenciones(data.atenciones ?? []);
    if (listCitas.length > 0) setIdCita(String(listCitas[0].ID_CITA));
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  async function guardarAtencion() {
    setGuardando(true);
    setMensaje(null);
    try {
      const res = await fetch("/api/atenciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_cita: Number(idCita),
          motivo_consulta: motivoConsulta,
          diagnostico,
          observaciones,
          id_usuario: 2,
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
        setMensaje({
          ok: true,
          texto: `Atención #${data.id_atencion} registrada en Oracle con ${hallazgos.length} piezas FDI.`,
        });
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
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Diagnóstico principal
            </label>
            <Input value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Motivo / Observaciones
            </label>
            <Input
              value={observaciones}
              onChange={(e) => {
                setObservaciones(e.target.value);
                setMotivoConsulta(e.target.value);
              }}
            />
          </div>
        </CardContent>
      </Card>

      <OdontogramaPro
        hallazgos={hallazgos}
        onChange={setHallazgos}
        onGuardar={guardarAtencion}
        guardando={guardando}
        mensaje={mensaje}
      />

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
