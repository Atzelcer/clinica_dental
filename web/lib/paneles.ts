// Permisos de paneles guardados en Oracle (PERMISO modulo='PANEL' + ROL_PERMISO).
import type oracledb from "oracledb";
import { getConnection } from "@/lib/db";
import { PANELES, PANELES_POR_DEFECTO, hrefsDeClaves } from "@/lib/roles";

let sembrado = false;

// Siembra idempotente: crea los permisos de panel que falten y les asigna
// los roles por defecto SOLO la primera vez (luego manda lo que configure el admin).
export async function asegurarPaneles(conn?: oracledb.Connection) {
  if (sembrado) return;
  const propia = !conn;
  const c = conn ?? (await getConnection());
  try {
    for (const p of PANELES) {
      const r = await c.execute(
        "SELECT COUNT(*) AS N FROM PERMISO WHERE modulo = 'PANEL' AND accion = :a",
        { a: p.clave },
        { outFormat: 4002 }
      );
      const n = Number((r.rows?.[0] as { N: number })?.N ?? 0);
      if (n > 0) continue;
      await c.execute(
        `INSERT INTO PERMISO (id_permiso, modulo, accion, descripcion)
         SELECT NVL(MAX(id_permiso), 100) + 1, 'PANEL', :a, :d FROM PERMISO`,
        { a: p.clave, d: p.descripcion.slice(0, 290) }
      );
      for (const [rol, claves] of Object.entries(PANELES_POR_DEFECTO)) {
        if (!claves.includes(p.clave)) continue;
        await c.execute(
          `INSERT INTO ROL_PERMISO (id_rol, id_permiso)
           SELECT r.id_rol, pe.id_permiso FROM ROL r, PERMISO pe
            WHERE r.nombre = :rol AND pe.modulo = 'PANEL' AND pe.accion = :a`,
          { rol, a: p.clave }
        );
      }
    }
    await c.commit();
    sembrado = true;
  } finally {
    if (propia) await c.close();
  }
}

export async function clavesDeRol(nombreRol: string): Promise<string[]> {
  const conn = await getConnection();
  try {
    await asegurarPaneles(conn);
    const r = await conn.execute(
      `SELECT pe.accion AS CLAVE
         FROM ROL r
         JOIN ROL_PERMISO rp ON rp.id_rol = r.id_rol
         JOIN PERMISO pe ON pe.id_permiso = rp.id_permiso
        WHERE r.nombre = :rol AND pe.modulo = 'PANEL'`,
      { rol: nombreRol },
      { outFormat: 4002 }
    );
    return ((r.rows ?? []) as { CLAVE: string }[]).map((x) => x.CLAVE);
  } finally {
    await conn.close();
  }
}

export async function hrefsDeRol(nombreRol: string): Promise<string[]> {
  return hrefsDeClaves(await clavesDeRol(nombreRol));
}
