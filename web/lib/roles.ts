// Catálogo de paneles del sistema y valores por defecto de cada rol.
// Los permisos reales viven en Oracle (PERMISO modulo='PANEL' + ROL_PERMISO)
// y se configuran desde el panel de Administración.

export interface PanelDef {
  clave: string;
  href: string;
  label: string;
  grupo: "clinica" | "operacion";
  tag?: string;
  descripcion: string;
}

export const PANELES: PanelDef[] = [
  { clave: "INICIO", href: "/dashboard", label: "Panel General", grupo: "clinica", descripcion: "Resumen general de la clínica" },
  { clave: "RECEPCION", href: "/recepcion", label: "Recepción", grupo: "clinica", descripcion: "Citas del día, llegada de pacientes y atención al público" },
  { clave: "AGENDA", href: "/citas", label: "Agenda", grupo: "clinica", tag: "RT01", descripcion: "Agenda multi-odontólogo y programación de citas" },
  { clave: "PACIENTES", href: "/pacientes", label: "Pacientes", grupo: "clinica", descripcion: "Expedientes y datos de pacientes" },
  { clave: "ODONTOGRAMA", href: "/atenciones", label: "Odontograma", grupo: "clinica", tag: "FDI", descripcion: "Atención clínica y odontograma FDI" },
  { clave: "MIS_PACIENTES", href: "/mis-pacientes", label: "Mis pacientes", grupo: "clinica", tag: "HCE", descripcion: "Historial clínico dental de cada paciente en carpetas" },
  { clave: "CAJA", href: "/caja", label: "Caja", grupo: "operacion", descripcion: "Cobros, cierre de caja y resumen financiero" },
  { clave: "FARMACIA", href: "/farmacia", label: "Farmacia", grupo: "operacion", tag: "RT04", descripcion: "Inventario, compras y salidas" },
  { clave: "FACTURACION", href: "/facturas", label: "Facturación", grupo: "operacion", tag: "RT06", descripcion: "Emisión y anulación de facturas" },
  { clave: "REPORTES", href: "/reportes", label: "Reportes", grupo: "operacion", descripcion: "Reportes en Excel, PDF y Word" },
  { clave: "PERSONAL", href: "/personal", label: "Personal", grupo: "operacion", descripcion: "Gestión del personal de la clínica (solo administración)" },
  { clave: "SEGURIDAD", href: "/seguridad", label: "Administración", grupo: "operacion", descripcion: "Usuarios, roles y paneles (solo administración)" },
  { clave: "DEV_CONCEPTUAL", href: "/desarrollador/conceptual", label: "Diseño Conceptual", grupo: "operacion", tag: "DEV", descripcion: "Modelo Entidad-Relación (entidades, óvalos y rombos)" },
  { clave: "DEV_LOGICO", href: "/desarrollador/logico", label: "Diseño Lógico", grupo: "operacion", tag: "DEV", descripcion: "Diagrama Pata de Gallo (ERD)" },
  { clave: "DEV_TABLAS", href: "/desarrollador/tablas", label: "Explorador Tablas", grupo: "operacion", tag: "DEV", descripcion: "Estructura de tablas y vista previa de registros" },
  { clave: "DEV_SQL", href: "/desarrollador/sql", label: "Editor SQL", grupo: "operacion", tag: "DEV", descripcion: "Consola SQL controlada con plantillas" },
];

// Valores por defecto (solo se usan al sembrar la base y como respaldo).
export const PANELES_POR_DEFECTO: Record<string, string[]> = {
  ADMINISTRADOR: PANELES.filter((p) => !p.clave.startsWith("DEV_")).map((p) => p.clave),
  DESARROLLADOR: ["INICIO", "DEV_CONCEPTUAL", "DEV_LOGICO", "DEV_TABLAS", "DEV_SQL"],
  ODONTOLOGO: ["INICIO", "AGENDA", "PACIENTES", "ODONTOGRAMA", "MIS_PACIENTES", "REPORTES"],
  RECEPCIONISTA: ["RECEPCION", "AGENDA", "PACIENTES", "REPORTES"],
  CAJERO: ["CAJA", "FACTURACION", "REPORTES"],
  FARMACEUTICO: ["INICIO", "FARMACIA", "REPORTES"],
};

export function hrefsDeClaves(claves: string[]): string[] {
  return PANELES.filter((p) => claves.includes(p.clave)).map((p) => p.href);
}

export function hrefsPorDefecto(rol: string | null | undefined): string[] {
  if (!rol) return [];
  return hrefsDeClaves(PANELES_POR_DEFECTO[rol] ?? []);
}

export function puedeAcceder(permitidos: string[] | null, href: string): boolean {
  if (!permitidos) return false;
  return permitidos.some((p) => href === p || href.startsWith(p + "/"));
}
