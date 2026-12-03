import { getConnection, oracledb } from "@/lib/db";
import { hrefsDeRol } from "@/lib/paneles";
import { crearSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST /api/login — PKG_SEGURIDAD_RBAC.fn_autenticar (RN16: bloqueo a los 5 intentos)
export async function POST(req: Request) {
  const b = await req.json();
  const conn = await getConnection();
  try {
    const result = await conn.execute(
      "BEGIN :id := PKG_SEGURIDAD_RBAC.fn_autenticar(:u,:p); END;",
      {
        u: b.username,
        p: b.password,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    const idUsuario = (result.outBinds as Record<string, unknown>)?.id as number;
    const info = await conn.execute(
      `SELECT u.nombre_usuario AS username, r.nombre AS rol,
              per.nombres || ' ' || per.apellidos AS nombre,
              per.correo, per.telefono
       FROM USUARIO u
       JOIN ROL r ON r.id_rol = u.id_rol
       JOIN PERSONAL per ON per.id_personal = u.id_personal
       WHERE u.id_usuario = :id`,
      { id: idUsuario },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    await conn.commit();
    const row = (info.rows?.[0] ?? {}) as {
      USERNAME?: string;
      ROL?: string;
      NOMBRE?: string;
      CORREO?: string;
      TELEFONO?: string;
    };
    const rol = row.ROL ?? "";
    const paneles = await hrefsDeRol(rol);
    crearSesion({ id: idUsuario, u: row.USERNAME ?? "", rol });
    return Response.json({
      ok: true,
      id_usuario: idUsuario,
      username: row.USERNAME,
      rol,
      nombre: row.NOMBRE,
      correo: row.CORREO,
      telefono: row.TELEFONO,
      paneles,
    });
  } catch (e: unknown) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 401 });
  } finally {
    await conn.close();
  }
}
