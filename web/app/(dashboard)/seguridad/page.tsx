"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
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
import { cn } from "@/lib/utils";

interface RolRow {
  ID_ROL: number;
  NOMBRE: string;
  DESCRIPCION?: string | null;
  USUARIOS: number;
}
interface UsuarioRow {
  ID_USUARIO: number;
  USERNAME: string;
  ESTADO: string;
  INTENTOS_FALLIDOS: number;
  ID_ROL: number;
  ROL: string;
  NOMBRE: string;
  CI: string;
  CORREO?: string | null;
  FECHA_ALTA: string;
}
interface PanelInfo {
  clave: string;
  label: string;
  descripcion: string;
}
interface Datos {
  paneles: PanelInfo[];
  roles: RolRow[];
  matriz: { ID_ROL: number; PANEL: string }[];
  usuarios: UsuarioRow[];
}

const ESTADO_TONO: Record<string, BadgeTone> = { ACTIVO: "emerald", INACTIVO: "slate", BLOQUEADO: "rose" };
const etiquetaRol = (r: string) => r.charAt(0) + r.slice(1).toLowerCase().replace(/_/g, " ");

function Interruptor({ activo, deshabilitado, onChange }: { activo: boolean; deshabilitado?: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      disabled={deshabilitado}
      onClick={onChange}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A72]/40 disabled:cursor-not-allowed disabled:opacity-50",
        activo ? "bg-[#0D7A72]" : "bg-slate-300"
      )}
    >
      <span
        className={cn(
          "inline-block h-4 w-4 rounded-full bg-white shadow transition-transform",
          activo ? "translate-x-[18px]" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export default function AdministracionPage() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [tab, setTab] = useState<"usuarios" | "roles">("usuarios");

  const [modalUsuario, setModalUsuario] = useState(false);
  const [modalRol, setModalRol] = useState(false);
  const [claveDe, setClaveDe] = useState<UsuarioRow | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);

  const [fu, setFu] = useState({ ci: "", nombres: "", apellidos: "", correo: "", telefono: "", username: "", password: "", id_rol: "" });
  const [fr, setFr] = useState({ nombre: "", descripcion: "" });
  const [nuevaClave, setNuevaClave] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const r = await fetch("/api/seguridad", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No se pudo cargar la administración.");
      setDatos(j);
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

  async function enviar(cuerpo: Record<string, unknown>) {
    const r = await fetch("/api/seguridad", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "No se pudo completar la acción.");
  }

  function notificar(msg: string) {
    setAviso(msg);
    setTimeout(() => setAviso(null), 3500);
  }

  async function accion(cuerpo: Record<string, unknown>, ok?: string) {
    try {
      setError(null);
      await enviar(cuerpo);
      await cargar();
      if (ok) notificar(ok);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
      await cargar();
    }
  }

  async function togglePanel(rol: RolRow, panel: string, activo: boolean) {
    // actualización optimista
    setDatos((d) =>
      d
        ? {
            ...d,
            matriz: activo
              ? [...d.matriz, { ID_ROL: rol.ID_ROL, PANEL: panel }]
              : d.matriz.filter((m) => !(m.ID_ROL === rol.ID_ROL && m.PANEL === panel)),
          }
        : d
    );
    await accion({ accion: "toggle_permiso", id_rol: rol.ID_ROL, panel, activo });
  }

  async function guardarModal(cuerpo: Record<string, unknown>, cerrar: () => void, ok: string) {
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

  const activos = useMemo(() => datos?.usuarios.filter((u) => u.ESTADO === "ACTIVO").length ?? 0, [datos]);
  const bloqueados = useMemo(() => datos?.usuarios.filter((u) => u.ESTADO === "BLOQUEADO").length ?? 0, [datos]);
  const tiene = (idRol: number, panel: string) => !!datos?.matriz.some((m) => m.ID_ROL === idRol && m.PANEL === panel);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">Administración</h1>
          <p className="text-xs text-slate-500">Usuarios, roles y paneles de acceso del sistema</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={cargar} disabled={cargando}>
            <RefreshCw className={cn("h-3.5 w-3.5", cargando && "animate-spin")} />
            Actualizar
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setFr({ nombre: "", descripcion: "" });
              setErrorModal(null);
              setModalRol(true);
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Nuevo rol
          </Button>
          <Button
            onClick={() => {
              setFu({ ci: "", nombres: "", apellidos: "", correo: "", telefono: "", username: "", password: "", id_rol: String(datos?.roles[0]?.ID_ROL ?? "") });
              setErrorModal(null);
              setModalUsuario(true);
            }}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Nuevo usuario
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">{error}</div>
      )}
      {aviso && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">{aviso}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Usuarios" value={datos?.usuarios.length ?? 0} helper={`${activos} activos`} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Roles" value={datos?.roles.length ?? 0} helper="Cada rol define sus paneles" icon={<ShieldCheck className="h-4 w-4" />} accent="sky" />
        <StatCard label="Cuentas bloqueadas" value={bloqueados} helper="Por 5 intentos fallidos (RN16)" icon={<Lock className="h-4 w-4" />} accent={bloqueados ? "rose" : "emerald"} />
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            ["usuarios", "Usuarios", UserCog],
            ["roles", "Roles y paneles", ShieldCheck],
          ] as const
        ).map(([id, label, Icono]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors",
              tab === id ? "bg-[#0D7A72] text-white" : "text-slate-600 hover:bg-slate-100"
            )}
          >
            <Icono className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === "usuarios" && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#0D7A72]" />
              <CardTitle>Usuarios del sistema</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {cargando && !datos ? (
              <div className="space-y-2 p-5">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5 text-center align-middle">#</th>
                      <th className="px-3 py-2.5 text-center align-middle">Usuario</th>
                      <th className="px-3 py-2.5 text-center align-middle">Nombre</th>
                      <th className="px-3 py-2.5 text-center align-middle">Rol</th>
                      <th className="px-3 py-2.5 text-center align-middle">Estado</th>
                      <th className="px-3 py-2.5 text-center align-middle">Intentos</th>
                      <th className="px-3 py-2.5 text-center align-middle">Alta</th>
                      <th className="px-3 py-2.5 text-center align-middle">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {datos?.usuarios.map((u, i) => {
                      const principal = u.USERNAME === "admin";
                      return (
                        <tr key={u.ID_USUARIO} className="align-middle hover:bg-slate-50/60">
                          <td className="px-3 py-2.5 text-center align-middle tabular-nums text-slate-400">{i + 1}</td>
                          <td className="px-3 py-2.5 text-center align-middle font-mono font-semibold text-slate-800">{u.USERNAME}</td>
                          <td className="px-3 py-2.5 text-center align-middle">
                            <p className="font-semibold text-slate-900">{u.NOMBRE}</p>
                            {u.CORREO && <p className="text-[10px] text-slate-400">{u.CORREO}</p>}
                          </td>
                          <td className="px-3 py-2.5 align-middle">
                            <div className="mx-auto w-44">
                              <Select
                                value={u.ID_ROL}
                                disabled={principal}
                                onChange={(e) =>
                                  accion({ accion: "actualizar_usuario", id_usuario: u.ID_USUARIO, id_rol: Number(e.target.value) }, "Rol actualizado.")
                                }
                              >
                                {datos.roles.map((r) => (
                                  <option key={r.ID_ROL} value={r.ID_ROL}>
                                    {etiquetaRol(r.NOMBRE)}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-center align-middle">
                            <Badge tone={ESTADO_TONO[u.ESTADO] ?? "slate"}>{etiquetaRol(u.ESTADO)}</Badge>
                          </td>
                          <td className="px-3 py-2.5 text-center align-middle tabular-nums text-slate-600">{u.INTENTOS_FALLIDOS}</td>
                          <td className="px-3 py-2.5 text-center align-middle font-mono text-slate-500">{u.FECHA_ALTA}</td>
                          <td className="px-3 py-2.5 text-center align-middle">
                            <div className="flex items-center justify-center gap-1">
                              {u.ESTADO === "BLOQUEADO" && (
                                <Button size="sm" variant="secondary" title="Desbloquear cuenta" onClick={() => accion({ accion: "actualizar_usuario", id_usuario: u.ID_USUARIO, estado: "ACTIVO" }, "Cuenta desbloqueada.")}>
                                  <LockOpen className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                title="Restablecer contraseña"
                                onClick={() => {
                                  setNuevaClave("");
                                  setErrorModal(null);
                                  setClaveDe(u);
                                }}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </Button>
                              {!principal && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    accion(
                                      { accion: "actualizar_usuario", id_usuario: u.ID_USUARIO, estado: u.ESTADO === "ACTIVO" ? "INACTIVO" : "ACTIVO" },
                                      u.ESTADO === "ACTIVO" ? "Usuario desactivado." : "Usuario activado."
                                    )
                                  }
                                >
                                  {u.ESTADO === "ACTIVO" ? "Desactivar" : "Activar"}
                                </Button>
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
      )}

      {tab === "roles" && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0D7A72]" />
              <CardTitle>Paneles por rol</CardTitle>
            </div>
            <Badge tone="teal">Los cambios se guardan al instante</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {!datos ? (
              <div className="space-y-2 p-5">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left align-middle">Panel</th>
                      {datos.roles.map((r) => (
                        <th key={r.ID_ROL} className="px-3 py-2.5 text-center align-middle">
                          <p>{etiquetaRol(r.NOMBRE)}</p>
                          <p className="text-[10px] font-normal normal-case tracking-normal text-slate-400">
                            {r.USUARIOS} {Number(r.USUARIOS) === 1 ? "usuario" : "usuarios"}
                          </p>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {datos.paneles.map((p) => (
                      <tr key={p.clave} className="align-middle hover:bg-slate-50/60">
                        <td className="px-4 py-2.5 text-left align-middle">
                          <p className="font-semibold text-slate-900">{p.label}</p>
                          <p className="text-[10px] text-slate-400">{p.descripcion}</p>
                        </td>
                        {datos.roles.map((r) => {
                          const bloqueado = r.NOMBRE === "ADMINISTRADOR" && p.clave === "SEGURIDAD";
                          return (
                            <td key={r.ID_ROL} className="px-3 py-2.5 text-center align-middle">
                              <div className="flex justify-center">
                                <Interruptor
                                  activo={tiene(r.ID_ROL, p.clave)}
                                  deshabilitado={bloqueado}
                                  onChange={() => togglePanel(r, p.clave, !tiene(r.ID_ROL, p.clave))}
                                />
                              </div>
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
      )}

      <Modal
        open={modalUsuario}
        onClose={() => setModalUsuario(false)}
        title="Nuevo usuario"
        subtitle="Se registra el personal y su cuenta con el rol elegido"
        icon={<UserPlus className="h-4 w-4" />}
        size="lg"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            guardarModal({ accion: "crear_usuario", ...fu, id_rol: Number(fu.id_rol) }, () => setModalUsuario(false), "Usuario creado.");
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Nombres">
              <Input required value={fu.nombres} onChange={(e) => setFu({ ...fu, nombres: e.target.value })} />
            </Campo>
            <Campo label="Apellidos">
              <Input required value={fu.apellidos} onChange={(e) => setFu({ ...fu, apellidos: e.target.value })} />
            </Campo>
            <Campo label="CI">
              <Input required value={fu.ci} onChange={(e) => setFu({ ...fu, ci: e.target.value })} />
            </Campo>
            <Campo label="Teléfono">
              <Input value={fu.telefono} onChange={(e) => setFu({ ...fu, telefono: e.target.value })} />
            </Campo>
            <div className="sm:col-span-2">
              <Campo label="Correo">
                <Input type="email" value={fu.correo} onChange={(e) => setFu({ ...fu, correo: e.target.value })} />
              </Campo>
            </div>
            <Campo label="Rol">
              <Select value={fu.id_rol} onChange={(e) => setFu({ ...fu, id_rol: e.target.value })}>
                {datos?.roles.map((r) => (
                  <option key={r.ID_ROL} value={r.ID_ROL}>
                    {etiquetaRol(r.NOMBRE)}
                  </option>
                ))}
              </Select>
            </Campo>
            <Campo label="Usuario de acceso">
              <Input required autoComplete="off" value={fu.username} onChange={(e) => setFu({ ...fu, username: e.target.value })} />
            </Campo>
            <div className="sm:col-span-2">
              <Campo label="Contraseña (mínimo 6 caracteres)">
                <Input required type="password" autoComplete="new-password" value={fu.password} onChange={(e) => setFu({ ...fu, password: e.target.value })} />
              </Campo>
            </div>
          </div>
          {errorModal && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{errorModal}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setModalUsuario(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              <Plus className="h-3.5 w-3.5" />
              Crear usuario
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modalRol}
        onClose={() => setModalRol(false)}
        title="Nuevo rol"
        subtitle="Luego elige sus paneles en la matriz"
        icon={<ShieldCheck className="h-4 w-4" />}
        size="md"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            guardarModal({ accion: "crear_rol", ...fr }, () => setModalRol(false), "Rol creado. Asígnale sus paneles.");
          }}
        >
          <Campo label="Nombre del rol">
            <Input required value={fr.nombre} onChange={(e) => setFr({ ...fr, nombre: e.target.value })} placeholder="Ej. Auxiliar de laboratorio" />
          </Campo>
          <Campo label="Descripción">
            <Input value={fr.descripcion} onChange={(e) => setFr({ ...fr, descripcion: e.target.value })} />
          </Campo>
          {errorModal && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{errorModal}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setModalRol(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              Crear rol
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!claveDe}
        onClose={() => setClaveDe(null)}
        title="Restablecer contraseña"
        subtitle={claveDe ? `${claveDe.NOMBRE} · ${claveDe.USERNAME}` : undefined}
        icon={<KeyRound className="h-4 w-4" />}
        size="sm"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!claveDe) return;
            guardarModal(
              { accion: "reset_password", id_usuario: claveDe.ID_USUARIO, password: nuevaClave },
              () => setClaveDe(null),
              "Contraseña actualizada."
            );
          }}
        >
          <Campo label="Nueva contraseña (mínimo 6 caracteres)">
            <Input required type="password" autoComplete="new-password" value={nuevaClave} onChange={(e) => setNuevaClave(e.target.value)} />
          </Campo>
          {errorModal && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{errorModal}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setClaveDe(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              Guardar
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
