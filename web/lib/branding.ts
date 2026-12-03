// lib/branding.ts — Identidad visual desde Oracle 19c (CLINICA, RN17)
import { getConnection } from "@/lib/db";

export type Clinica = {
  nombre: string;
  razonSocial: string;
  nit: string;
  direccion: string;
  telefono: string;
  correo: string;
  logotipo: string;
  primario: string;
  secundario: string;
  pie: string;
};

const porDefecto: Clinica = {
  nombre: "Alba Dental",
  razonSocial: "Clínica Odontológica Alba Dental S.R.L.",
  nit: "1012345678",
  direccion: "Av. Hernando Siles 320, Sucre, Bolivia",
  telefono: "+591-4-64-12345",
  correo: "contacto@albadental.bo",
  logotipo: "/logo-clinica.webp",
  primario: "#0D7A72",
  secundario: "#F0FDFA",
  pie: "Alba Dental — Av. Hernando Siles 320, Sucre | Tel. (4) 64-12345 | contacto@albadental.bo",
};

export async function obtenerClinica(): Promise<Clinica> {
  try {
    const conn = await getConnection();
    try {
      const r = await conn.execute(
        `SELECT nombre_comercial, razon_social, nit, direccion, telefono, correo,
                logotipo, color_primario, color_secundario, pie_documento
           FROM CLINICA WHERE ROWNUM = 1`
      );
      const row = (r.rows?.[0] ?? []) as (string | null)[];
      if (row.length) {
        return {
          nombre: row[0] || porDefecto.nombre,
          razonSocial: row[1] || porDefecto.razonSocial,
          nit: row[2] || porDefecto.nit,
          direccion: row[3] || porDefecto.direccion,
          telefono: row[4] || porDefecto.telefono,
          correo: row[5] || porDefecto.correo,
          logotipo: row[6] || porDefecto.logotipo,
          primario: row[7] || porDefecto.primario,
          secundario: row[8] || porDefecto.secundario,
          pie: row[9] || porDefecto.pie,
        };
      }
      return porDefecto;
    } finally {
      await conn.close();
    }
  } catch {
    return porDefecto;
  }
}
