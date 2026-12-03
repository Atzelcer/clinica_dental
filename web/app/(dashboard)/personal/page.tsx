"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Contact,
  KeyRound,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Stethoscope,
  Trash2,
  UserCheck,
  UserPlus,
  UsersRound,
} from "lucide-react";
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { Modal } from "@/components/Modal";

interface Persona {
  ID_PERSONAL: number;
  CI: string;
  NOMBRES: string;
  APELLIDOS: string;
  CARGO: string;
  ESPECIALIDAD?: string | null;
  MATRICULA?: string | null;
  TELEFONO?: string | null;
  CORREO?: string | null;
  ESTADO: string;
  ID_USUARIO?: number | null;
  USERNAME?: string | null;
  ESTADO_USUARIO?: string | null;
  ID_ROL?: number | null;
  ROL?: string | null;
}
interface RolOpt {
  ID_ROL: number;
  NOMBRE: string;
}

const CARGO_TONO: Record<string, BadgeTone> = {
  ADMINISTRADOR: "teal",
  ODONTOLOGO: "sky",
  RECEPCIONISTA: "violet",
  CAJERO: "amber",
  FARMACEUTICO: "emerald",
  ASISTENTE: "slate",
};
const etiqueta = (t: string) => t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, " ");

const FORM_VACIO = { ci: "", nombres: "", apellidos: "", cargo: "RECEPCIONISTA", especialidad: "", matricula: "", telefono: "", correo: "" };

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export default function PersonalPage() {
  const [personal, setPersonal] = useState<Persona[]>([]);
  const [roles, setRoles] = useState<RolOpt[]>([]);
  const [cargos, setCargos] = useState<string[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [fCargo, setFCargo] = useState("");
  const [fEstado, setFEstado] = useState("");

  const [modalForm, setModalForm] = useState<"crear" | "editar" | null>(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [editId, setEditId] = useState<number | null>(null);
  const [eliminar, setEliminar] = useState<Persona | null>(null);
  const [accesoDe, setAccesoDe] = useState<Persona | null>(null);
  const [acceso, setAcceso] = useState({ username: "", password: "", id_rol: "" });
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const r = await fetch("/api/personal", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No se pudo cargar el personal.");
      setPersonal(j.personal);
      setRoles(j.roles);
      setCargos(j.cargos);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de carga.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function notificar(msg: string) {
    setAviso(msg);
    setTimeout(() => setAviso(null), 3500);
  }

  async function enviar(cuerpo: Record<string, unknown>) {
    const r = await fetch("/api/personal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "No se pudo completar la acción.");
  }

  async function accionRapida(cuerpo: Record<string, unknown>, ok: string) {
    try {
      setError(null);
      await enviar(cuerpo);
      await cargar();
      notificar(ok);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
    }
  }

  async function ejecutarModal(cuerpo: Record<string, unknown>, cerrar: () => void, ok: string) {
    setGuardando(true);
    setErrorModal(null);
    try {
      await enviar(cuerpo);
      cerrar();
      await cargar();
      notificar(ok);
    } catch (e) {
      setErrorModal(e instanceof Error ? e.message : "Error.");
    } finally {
      setGuardando(false);
    }
  }

  function abrirCrear() {
    setForm(FORM_VACIO);
    setEditId(null);
    setErrorModal(null);
    setModalForm("crear");
  }

  function abrirEditar(p: Persona) {
    setForm({
      ci: p.CI ?? "",
      nombres: p.NOMBRES ?? "",
      apellidos: p.APELLIDOS ?? "",
      cargo: p.CARGO,
      especialidad: p.ESPECIALIDAD ?? "",
      matricula: p.MATRICULA ?? "",
      telefono: p.TELEFONO ?? "",
      correo: p.CORREO ?? "",
    });
    setEditId(p.ID_PERSONAL);
    setErrorModal(null);
    setModalForm("editar");
  }

  const filtrado = useMemo(() => {
    const t = q.trim().toLowerCase();
    return personal.filter((p) => {
      if (fCargo && p.CARGO !== fCargo) return false;
      if (fEstado && p.ESTADO !== fEstado) return false;
      if (!t) return true;
      return (
        `${p.NOMBRES} ${p.APELLIDOS}`.toLowerCase().includes(t) ||
        p.CI?.toLowerCase().includes(t) ||
        p.USERNAME?.toLowerCase().includes(t) ||
        p.CORREO?.toLowerCase().includes(t)
      );
    });
  }, [personal, q, fCargo, fEstado]);

  const total = personal.length;
  const activos = personal.filter((p) => p.ESTADO === "ACTIVO").length;
  const odontologos = personal.filter((p) => p.CARGO === "ODONTOLOGO" && p.ESTADO === "ACTIVO").length;
  const conAcceso = personal.filter((p) => p.ID_USUARIO).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Personal</h1>
          <p className="text-xs text-slate-500">Gestión del equipo de la clínica</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={cargar} disabled={cargando}>
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
          <Button onClick={abrirCrear}>
            <UserPlus className="h-3.5 w-3.5" />
            Nuevo personal
          </Button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">{error}</div>}
      {aviso && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">{aviso}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total de personal" value={total} helper="Registrados en la clínica" icon={<UsersRound className="h-4 w-4" />} />
        <StatCard label="Activos" value={activos} helper={`${total - activos} inactivos`} icon={<UserCheck className="h-4 w-4" />} accent="emerald" />
        <StatCard label="Odontólogos" value={odontologos} helper="Disponibles para agenda" icon={<Stethoscope className="h-4 w-4" />} accent="sky" />
        <StatCard label="Con acceso al sistema" value={conAcceso} helper={`${total - conAcceso} sin usuario`} icon={<KeyRound className="h-4 w-4" />} accent="violet" />
      </div>

      <Card>
        <CardHeader className="flex-wrap">
          <div className="flex items-center gap-2">
            <Contact className="h-4 w-4 text-[#0D7A72]" />
            <CardTitle>Equipo de trabajo</CardTitle>
            <Badge tone="teal">{filtrado.length}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, CI o usuario" />
            </div>
            <div className="w-40">
              <Select value={fCargo} onChange={(e) => setFCargo(e.target.value)}>
                <option value="">Todos los cargos</option>
                {cargos.map((c) => (
                  <option key={c} value={c}>
                    {etiqueta(c)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36">
              <Select value={fEstado} onChange={(e) => setFEstado(e.target.value)}>
                <option value="">Todos</option>
                <option value="ACTIVO">Activos</option>
                <option value="INACTIVO">Inactivos</option>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {cargando && personal.length === 0 ? (
            <div className="space-y-2 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtrado.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No hay personal que coincida con la búsqueda.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-center align-middle">#</th>
                    <th className="px-3 py-2.5 text-center align-middle">Personal</th>
                    <th className="px-3 py-2.5 text-center align-middle">Cargo</th>
                    <th className="px-3 py-2.5 text-center align-middle">Especialidad / Matrícula</th>
                    <th className="px-3 py-2.5 text-center align-middle">Contacto</th>
                    <th className="px-3 py-2.5 text-center align-middle">Acceso</th>
                    <th className="px-3 py-2.5 text-center align-middle">Estado</th>
                    <th className="px-3 py-2.5 text-center align-middle">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtrado.map((p, i) => {
                    const principal = p.USERNAME === "admin";
                    const iniciales = `${p.NOMBRES?.[0] ?? ""}${p.APELLIDOS?.[0] ?? ""}`.toUpperCase();
                    return (
                      <tr key={p.ID_PERSONAL} className="align-middle hover:bg-slate-50/60">
                        <td className="px-3 py-2.5 text-center align-middle tabular-nums text-slate-400">{i + 1}</td>
                        <td className="px-3 py-2.5 align-middle">
                          <div className="mx-auto flex w-fit items-center gap-2.5 text-left">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0D7A72] to-[#14B8A6] font-display text-[11px] font-bold text-white">
                              {iniciales}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900">
                                {p.NOMBRES} {p.APELLIDOS}
                              </p>
                              <p className="font-mono text-[10px] text-slate-400">CI {p.CI}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-center align-middle">
                          <Badge tone={CARGO_TONO[p.CARGO] ?? "slate"}>{etiqueta(p.CARGO)}</Badge>
                        </td>
                        <td className="px-3 py-2.5 text-center align-middle text-slate-600">
                          {p.ESPECIALIDAD || p.MATRICULA ? (
                            <>
                              <p>{p.ESPECIALIDAD || "—"}</p>
                              {p.MATRICULA && <p className="font-mono text-[10px] text-slate-400">Mat. {p.MATRICULA}</p>}
                            </>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center align-middle text-slate-600">
                          <p>{p.TELEFONO || "—"}</p>
                          {p.CORREO && <p className="text-[10px] text-slate-400">{p.CORREO}</p>}
                        </td>
                        <td className="px-3 py-2.5 text-center align-middle">
                          {p.ID_USUARIO ? (
                            <>
                              <p className="font-mono font-semibold text-slate-800">@{p.USERNAME}</p>
                              <p className="text-[10px] text-slate-400">{p.ROL ? etiqueta(p.ROL) : ""}</p>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setAcceso({ username: "", password: "", id_rol: String(roles[0]?.ID_ROL ?? "") });
                                setErrorModal(null);
                                setAccesoDe(p);
                              }}
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Dar acceso
                            </Button>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center align-middle">
                          <Badge tone={p.ESTADO === "ACTIVO" ? "emerald" : "slate"}>{p.ESTADO === "ACTIVO" ? "Activo" : "Inactivo"}</Badge>
                        </td>
                        <td className="px-3 py-2.5 text-center align-middle">
                          <div className="flex items-center justify-center gap-1">
                            <Button size="sm" variant="outline" title="Editar" onClick={() => abrirEditar(p)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {!principal && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title={p.ESTADO === "ACTIVO" ? "Desactivar" : "Activar"}
                                  onClick={() =>
                                    accionRapida(
                                      { accion: "estado", id_personal: p.ID_PERSONAL, estado: p.ESTADO === "ACTIVO" ? "INACTIVO" : "ACTIVO" },
                                      p.ESTADO === "ACTIVO" ? "Personal desactivado." : "Personal activado."
                                    )
                                  }
                                >
                                  <Power className={`h-3.5 w-3.5 ${p.ESTADO === "ACTIVO" ? "text-amber-600" : "text-emerald-600"}`} />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="Eliminar"
                                  onClick={() => {
                                    setErrorModal(null);
                                    setEliminar(p);
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Crear / editar */}
      <Modal
        open={modalForm !== null}
        onClose={() => setModalForm(null)}
        title={modalForm === "editar" ? "Editar personal" : "Nuevo personal"}
        subtitle={modalForm === "editar" ? "Actualiza los datos de la persona" : "Registra a un nuevo integrante del equipo"}
        icon={modalForm === "editar" ? <Pencil className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
        size="lg"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutarModal(
              modalForm === "editar" ? { accion: "editar", id_personal: editId, ...form } : { accion: "crear", ...form },
              () => setModalForm(null),
              modalForm === "editar" ? "Datos actualizados." : "Personal registrado."
            );
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Nombres">
              <Input required value={form.nombres} onChange={(e) => setForm({ ...form, nombres: e.target.value })} />
            </Campo>
            <Campo label="Apellidos">
              <Input required value={form.apellidos} onChange={(e) => setForm({ ...form, apellidos: e.target.value })} />
            </Campo>
            <Campo label="CI">
              <Input required value={form.ci} onChange={(e) => setForm({ ...form, ci: e.target.value })} />
            </Campo>
            <Campo label="Cargo">
              <Select value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })}>
                {cargos.map((c) => (
                  <option key={c} value={c}>
                    {etiqueta(c)}
                  </option>
                ))}
              </Select>
            </Campo>
            <Campo label="Especialidad">
              <Input value={form.especialidad} onChange={(e) => setForm({ ...form, especialidad: e.target.value })} placeholder="Solo odontólogos" />
            </Campo>
            <Campo label="Matrícula profesional">
              <Input value={form.matricula} onChange={(e) => setForm({ ...form, matricula: e.target.value })} />
            </Campo>
            <Campo label="Teléfono">
              <Input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
            </Campo>
            <Campo label="Correo">
              <Input type="email" value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
            </Campo>
          </div>
          {errorModal && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{errorModal}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setModalForm(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              <Plus className="h-3.5 w-3.5" />
              {guardando ? "Guardando…" : modalForm === "editar" ? "Guardar cambios" : "Registrar"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Eliminar */}
      <Modal
        open={!!eliminar}
        onClose={() => setEliminar(null)}
        title="Eliminar personal"
        subtitle={eliminar ? `${eliminar.NOMBRES} ${eliminar.APELLIDOS}` : undefined}
        icon={<Trash2 className="h-4 w-4" />}
        size="sm"
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            Se eliminará a esta persona{eliminar?.ID_USUARIO ? " y su usuario de acceso" : ""}. Esta acción no se puede deshacer. Si ya tiene citas, atenciones o facturas, mejor desactívala.
          </p>
          {errorModal && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{errorModal}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEliminar(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={guardando}
              onClick={() => eliminar && ejecutarModal({ accion: "eliminar", id_personal: eliminar.ID_PERSONAL }, () => setEliminar(null), "Personal eliminado.")}
            >
              Eliminar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Dar acceso */}
      <Modal
        open={!!accesoDe}
        onClose={() => setAccesoDe(null)}
        title="Dar acceso al sistema"
        subtitle={accesoDe ? `${accesoDe.NOMBRES} ${accesoDe.APELLIDOS}` : undefined}
        icon={<KeyRound className="h-4 w-4" />}
        size="md"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!accesoDe) return;
            ejecutarModal(
              { accion: "dar_acceso", id_personal: accesoDe.ID_PERSONAL, ...acceso, id_rol: Number(acceso.id_rol) },
              () => setAccesoDe(null),
              "Acceso creado."
            );
          }}
        >
          <Campo label="Rol">
            <Select value={acceso.id_rol} onChange={(e) => setAcceso({ ...acceso, id_rol: e.target.value })}>
              {roles.map((r) => (
                <option key={r.ID_ROL} value={r.ID_ROL}>
                  {etiqueta(r.NOMBRE)}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo label="Usuario">
            <Input required autoComplete="off" value={acceso.username} onChange={(e) => setAcceso({ ...acceso, username: e.target.value })} />
          </Campo>
          <Campo label="Contraseña (mínimo 6 caracteres)">
            <Input required type="password" autoComplete="new-password" value={acceso.password} onChange={(e) => setAcceso({ ...acceso, password: e.target.value })} />
          </Campo>
          {errorModal && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{errorModal}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setAccesoDe(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              Crear acceso
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
