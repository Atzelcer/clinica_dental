"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Stethoscope,
  FolderOpen,
  Pill,
  ReceiptText,
  BarChart3,
  ShieldCheck,
  Menu,
  X,
  Plus,
  Database,
  ChevronDown,
  UserCog,
  LogOut,
  CheckCircle2,
  CalendarClock,
  Sparkles,
  ConciergeBell,
  Wallet,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PANELES, hrefsPorDefecto, puedeAcceder } from "@/lib/roles";
import type { Clinica } from "@/lib/branding";
import { Button, Input } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { SidebarParticles } from "@/components/SidebarParticles";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  tag?: string;
}

interface PerfilUsuario {
  nombre: string;
  cargo: string;
  correo: string;
  telefono: string;
  username: string;
}

const PERFIL_DEFAULT: PerfilUsuario = {
  nombre: "Dra. Valeria Rojas",
  cargo: "ADMINISTRADOR",
  correo: "admin@albadental.bo",
  telefono: "+591 70001001",
  username: "admin",
};

const ROL_ESTILO: Record<string, { label: string; clase: string; texto: string }> = {
  ADMINISTRADOR: { label: "Administrador", clase: "border-teal-200 bg-teal-50 text-teal-800", texto: "text-teal-700" },
  ODONTOLOGO: { label: "Odontólogo", clase: "border-sky-200 bg-sky-50 text-sky-800", texto: "text-sky-700" },
  RECEPCIONISTA: { label: "Recepcionista", clase: "border-violet-200 bg-violet-50 text-violet-800", texto: "text-violet-700" },
  CAJERO: { label: "Cajero", clase: "border-amber-200 bg-amber-50 text-amber-800", texto: "text-amber-700" },
  FARMACEUTICO: { label: "Farmacéutico", clase: "border-emerald-200 bg-emerald-50 text-emerald-800", texto: "text-emerald-700" },
};

function estiloRol(rol: string) {
  return (
    ROL_ESTILO[rol] ?? {
      label: rol.charAt(0) + rol.slice(1).toLowerCase().replace(/_/g, " "),
      clase: "border-slate-200 bg-slate-50 text-slate-700",
      texto: "text-slate-700",
    }
  );
}

const ICONOS: Record<string, typeof LayoutDashboard> = {
  INICIO: LayoutDashboard,
  RECEPCION: ConciergeBell,
  AGENDA: CalendarDays,
  PACIENTES: Users,
  ODONTOGRAMA: Stethoscope,
  MIS_PACIENTES: FolderOpen,
  CAJA: Wallet,
  FARMACIA: Pill,
  FACTURACION: ReceiptText,
  REPORTES: BarChart3,
  PERSONAL: UsersRound,
  SEGURIDAD: ShieldCheck,
};

const navGroups: { heading: string; items: NavItem[] }[] = [
  { heading: "Práctica Clínica", grupo: "clinica" },
  { heading: "Operación y Finanzas", grupo: "operacion" },
].map(({ heading, grupo }) => ({
  heading,
  items: PANELES.filter((p) => p.grupo === grupo).map((p) => ({
    href: p.href,
    label: p.label,
    icon: ICONOS[p.clave] ?? LayoutDashboard,
    tag: p.tag,
  })),
}));

export function AppShell({
  clinica,
  children,
}: {
  clinica: Clinica;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Reloj en tiempo real (fecha y hora exacta)
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Perfil de usuario editable + desplegable en topbar
  const [perfil, setPerfil] = useState<PerfilUsuario>(PERFIL_DEFAULT);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [draft, setDraft] = useState<PerfilUsuario>(PERFIL_DEFAULT);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("alba_perfil");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PerfilUsuario>;
        const merged = { ...PERFIL_DEFAULT, ...parsed };
        setPerfil(merged);
        setDraft(merged);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileMenuOpen]);

  function abrirEditarPerfil() {
    setDraft(perfil);
    setSavedNotice(false);
    setProfileMenuOpen(false);
    setEditModalOpen(true);
  }

  function guardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setPerfil(draft);
    try {
      localStorage.setItem("alba_perfil", JSON.stringify(draft));
    } catch {
      // ignore
    }
    setSavedNotice(true);
    setTimeout(() => setEditModalOpen(false), 650);
  }

  function confirmarCerrarSesion() {
    fetch("/api/logout", { method: "POST" }).catch(() => undefined);
    try {
      localStorage.removeItem("alba_perfil");
    } catch {
      // ignore
    }
    setLogoutModalOpen(false);
    router.push("/login");
  }

  // Sin nombre de panel en el topbar: el nombre vive solo en el body.

  // RBAC en la interfaz: cada rol solo ve sus paneles.
  const rolActual = perfil.cargo || "ADMINISTRADOR";
  // Paneles permitidos: se leen de Oracle (configurados desde Administración).
  const [permitidos, setPermitidos] = useState<string[] | null>(null);
  useEffect(() => {
    let vivo = true;
    fetch(`/api/mis-paneles?rol=${encodeURIComponent(rolActual)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (vivo && Array.isArray(j.paneles) && j.paneles.length > 0) setPermitidos(j.paneles);
        else if (vivo) setPermitidos(hrefsPorDefecto(rolActual));
      })
      .catch(() => vivo && setPermitidos(hrefsPorDefecto(rolActual)));
    return () => {
      vivo = false;
    };
  }, [rolActual]);
  const panelesActivos = permitidos ?? hrefsPorDefecto(rolActual);
  const navFiltrada = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => puedeAcceder(panelesActivos, item.href)),
    }))
    .filter((group) => group.items.length > 0);
  const tieneAcceso = puedeAcceder(panelesActivos, pathname);
  const puedeAgendar = puedeAcceder(panelesActivos, "/citas");

  const fechaExacta = now
    ? new Intl.DateTimeFormat("es-BO", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(now)
    : "";

  const horaExacta = now
    ? new Intl.DateTimeFormat("es-BO", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(now)
    : "--:--:--";

  const initials = perfil.nombre
    .replace(/^(Dra?\.|Lic\.)\s*/i, "")
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

  const sidebarContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#E4F4F0] via-[#EEF8F5] to-[#E1F3EE]">
      {/* Resplandores suaves de fondo */}
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-10 h-56 w-56 rounded-full bg-teal-300/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-emerald-300/30 blur-3xl" />
      {/* Partículas verdes flotando al fondo */}
      <SidebarParticles />
      {/* Brand header */}
      <div className="relative z-10 flex h-14 items-center gap-3 border-b border-teal-900/10 px-4">
        <img
          src={clinica.logotipo}
          alt={clinica.nombre}
          className="h-9 w-9 rounded-xl object-cover ring-1 ring-teal-900/10"
        />
        <div className="min-w-0 flex-1">
          <div
            style={{ fontFamily: "var(--font-brand), sans-serif" }}
            className="flex w-full flex-col uppercase"
            aria-label={clinica.nombre}
          >
            {/* Cada línea reparte sus letras para ocupar todo el ancho disponible */}
            <p
              aria-hidden
              className="flex w-full justify-between text-[22px] font-extrabold leading-[1] text-[#0D7A72]"
            >
              {clinica.nombre.split(" ")[0].split("").map((ch, i) => (
                <span key={i}>{ch}</span>
              ))}
            </p>
            {clinica.nombre.split(" ").length > 1 && (
              <>
                <span aria-hidden className="my-[5px] h-px w-full bg-gradient-to-r from-[#0D7A72] via-[#14B8A6] to-transparent" />
                <p
                  aria-hidden
                  className="flex w-full justify-between text-[11px] font-semibold leading-none text-slate-800"
                >
                  {clinica.nombre
                    .split(" ")
                    .slice(1)
                    .join(" ")
                    .split("")
                    .map((ch, i) => (
                      <span key={i}>{ch === " " ? "\u00A0" : ch}</span>
                    ))}
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Navegacion limpia */}
      <nav className="relative z-10 flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navFiltrada.map((group) => (
          <div key={group.heading}>
            <p className="mb-2 flex items-center gap-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-teal-800/70">
              {group.heading}
              <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-teal-700/25 to-transparent" />
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[13px] font-medium transition-all duration-200",
                        active
                          ? "bg-gradient-to-r from-[#0D7A72] to-[#14A89B] text-white shadow-[0_6px_16px_rgba(13,122,114,0.30)]"
                          : "text-slate-700 hover:translate-x-0.5 hover:bg-white/80 hover:text-[#0D7A72] hover:shadow-[0_2px_10px_rgba(13,122,114,0.10)]"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white/70 text-teal-700 group-hover:bg-teal-100 group-hover:text-[#0D7A72]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="flex-1">{item.label}</span>
                      {item.tag && (
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                            active
                              ? "bg-white/20 text-white"
                              : "bg-white/70 text-slate-500 group-hover:bg-teal-100 group-hover:text-teal-800"
                          )}
                        >
                          {item.tag}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Pie del sidebar: Estado Oracle 19c + Boton Cerrar sesion */}
      <div className="relative z-10 space-y-2 border-t border-teal-900/10 p-3">
        <div className="flex items-center gap-2.5 rounded-xl border border-white/80 bg-white/75 p-2 shadow-[0_2px_10px_rgba(13,122,114,0.08)] backdrop-blur-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D7A72] to-[#14B8A6] font-display text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-semibold text-slate-900">{perfil.nombre}</p>
            <p className={cn("truncate text-[11px] font-bold", estiloRol(rolActual).texto)}>{estiloRol(rolActual).label}</p>
          </div>
        </div>
        <div className="rounded-xl border border-teal-200/70 bg-white/70 p-2.5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="text-[11px] font-semibold text-slate-800">
              Oracle 19c Conectado
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-600">
            <Database className="h-3 w-3 text-[#0D7A72]" />
            21 tablas · 7 paquetes PL/SQL
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setLogoutModalOpen(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#F6F9FA] text-slate-900">
      {/* Sidebar Desktop fijo */}
      <aside className="hidden w-60 shrink-0 border-r border-teal-900/10 md:block">
        {sidebarContent}
      </aside>

      {/* Drawer Movil */}
      {mobileOpen && (
        <div className="animate-backdrop-in fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-60 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Cerrar menú"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Columna principal */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-teal-900/10 bg-gradient-to-r from-[#E4F4F0] via-[#EEF8F5] to-[#E1F3EE] px-4 md:px-6">
          {/* Fondo: resplandores y partículas (recortados sin cortar menús) */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-10 -top-12 h-36 w-72 rounded-full bg-teal-300/30 blur-3xl" />
            <div className="absolute -right-10 -bottom-12 h-36 w-72 rounded-full bg-emerald-300/30 blur-3xl" />
            <SidebarParticles />
          </div>
          <div className="relative z-10 flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="sr-only">
              {clinica.nombre}
            </h2>
            {/* Rol del usuario en sesión (lado izquierdo del topbar) */}
            <span
              className={cn(
                "font-display shrink-0 whitespace-nowrap text-xl font-extrabold tracking-tight",
                estiloRol(rolActual).texto
              )}
            >
              {estiloRol(rolActual).label}
            </span>
          </div>

          {/* Fecha y hora exacta en el centro (temática dentista) */}
          <div className="pointer-events-none relative z-10 hidden flex-1 justify-center px-4 lg:flex">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/80 bg-white/70 px-4 py-1.5 shadow-[0_2px_12px_rgba(13,122,114,0.10)] backdrop-blur-sm">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D7A72] to-[#14B8A6] text-white shadow-xs ring-4 ring-teal-50">
                <CalendarClock className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <p className="capitalize text-[11px] font-semibold text-slate-700">
                  {fechaExacta || "Cargando..."}
                </p>
                <p className="flex items-center gap-1 text-[10px] font-medium text-teal-700">
                  <Sparkles className="h-2.5 w-2.5" />
                  <span className="font-mono font-bold tabular-nums text-[#0D7A72] text-sm leading-none">
                    {horaExacta}
                  </span>
                  <span className="text-slate-400">· Alba Dental</span>
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex shrink-0 items-center gap-3">
            {puedeAgendar && (
              <Link href="/citas" className="hidden md:block">
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Nueva cita
                </Button>
              </Link>
            )}

            {/* Icono de perfil con desplegable unificado */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border bg-white/80 py-1 pl-1.5 pr-2.5 text-left backdrop-blur-sm transition-all",
                  profileMenuOpen
                    ? "border-[#0D7A72] ring-2 ring-teal-500/20"
                    : "border-white/80 shadow-[0_2px_10px_rgba(13,122,114,0.08)] hover:border-teal-200"
                )}
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#0D7A72] to-[#14B8A6] font-display text-[11px] font-bold text-white shadow-2xs">
                  {initials}
                </div>
                <div className="hidden leading-tight lg:block">
                  <p className="max-w-[130px] truncate text-xs font-semibold text-slate-900">
                    {perfil.nombre}
                  </p>
                  <p className="text-[10px] font-medium text-teal-700">@{perfil.username}</p>
                </div>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-slate-400 transition-transform duration-150",
                    profileMenuOpen && "rotate-180 text-[#0D7A72]"
                  )}
                />
              </button>

              {profileMenuOpen && (
                <div className="animate-modal-in absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-2xl">
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="font-display truncate text-xs font-bold text-slate-900">
                      {perfil.nombre}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{perfil.correo}</p>
                    <span
                      className={cn(
                        "mt-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                        estiloRol(rolActual).clase
                      )}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {estiloRol(rolActual).label}
                    </span>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      onClick={abrirEditarPerfil}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-teal-50 hover:text-[#0D7A72]"
                    >
                      <UserCog className="h-4 w-4 text-slate-400" />
                      Editar perfil
                    </button>
                    {puedeAcceder(panelesActivos, "/seguridad") && (
                      <Link
                        href="/seguridad"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-teal-50 hover:text-[#0D7A72]"
                      >
                        <ShieldCheck className="h-4 w-4 text-slate-400" />
                        Administración
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setLogoutModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Cerrar sesión
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Area de contenido full-width sin scroll en el body en desktop */}
        <main className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 md:px-5">
          <div key={pathname} className="animate-page-enter min-h-full w-full">
            {tieneAcceso ? (
              children
            ) : (
              <div className="flex h-full items-center justify-center p-8">
                <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <h2 className="font-display mt-4 text-lg font-bold text-slate-900">
                    Acceso denegado
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    El rol <strong className="text-slate-700">{rolActual}</strong> no tiene
                    permiso para este panel. Pide acceso al administrador o entra con otro
                    usuario desde el perfil.
                  </p>
                  <p className="mt-4 text-[11px] text-slate-400">
                    Tus paneles:{" "}
                    {navFiltrada.flatMap((g) => g.items.map((i) => i.label)).join(" · ") || "—"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modal unificado: Editar Perfil */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Editar Perfil de Usuario"
        subtitle={`Cuenta @${perfil.username} · Alba Dental`}
        icon={<UserCog className="h-4 w-4" />}
      >
        <form onSubmit={guardarPerfil} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Nombre completo
            </label>
            <Input
              value={draft.nombre}
              onChange={(e) => setDraft({ ...draft, nombre: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Cargo / Rol
              </label>
              <Input
                value={draft.cargo}
                onChange={(e) => setDraft({ ...draft, cargo: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Teléfono
              </label>
              <Input
                value={draft.telefono}
                onChange={(e) => setDraft({ ...draft, telefono: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Correo electrónico
            </label>
            <Input
              type="email"
              value={draft.correo}
              onChange={(e) => setDraft({ ...draft, correo: e.target.value })}
              required
            />
          </div>

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Perfil actualizado correctamente.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">Guardar cambios</Button>
          </div>
        </form>
      </Modal>

      {/* Modal unificado: Confirmar Cerrar Sesión */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Cerrar sesión"
        subtitle="Salir de la sesión activa en Alba Dental"
        icon={<LogOut className="h-4 w-4" />}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-600">
            ¿Deseas cerrar la sesión de <strong>{perfil.nombre}</strong>? Podrás volver a ingresar con tus credenciales validadas en Oracle 19c.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setLogoutModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={confirmarCerrarSesion}>
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
