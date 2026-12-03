import { getConnection, oracledb } from "@/lib/db";
import { asegurarPaneles } from "@/lib/paneles";
import { leerSesion } from "@/lib/session";
import { PANELES } from "@/lib/roles";

export const dynamic = "force-dynamic";

const CARGOS = ["ODONTOLOGO", "ASISTENTE", "RECEPCIONISTA", "CAJERO", "FARMACEUTICO", "ADMINISTRADOR"];
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

function exigirAdmin() {
  const s = leerSesion();
  if (!s) return Response.json({ error: "Sesión no válida. Inicia sesión nuevamente." }, { status: 401 });
  if (s.rol !== "ADMINISTRADOR") {
    return Response.json({ error: "Solo el administrador puede configurar el sistema." }, { status: 403 });
  }
  return null;
}

// GET /api/seguridad — roles, matriz rol×panel y usuarios
export async function GET() {
  const denegado = exigirAdmin();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    await asegurarPaneles(conn);
    const roles = await conn.execute(
      `SELECT r.id_rol, r.nombre, r.descripcion, r.estado,
              (SELECT COUNT(*) FROM USUARIO u WHERE u.id_rol = r.id_rol) AS usuarios
         FROM ROL r ORDER BY r.id_rol`,
      [],
      OBJ
    );
    const matriz = await conn.execute(
      `SELECT rp.id_rol, pe.accion AS panel
         FROM ROL_PERMISO rp JOIN PERMISO pe ON pe.id_permiso = rp.id_permiso
        WHERE pe.modulo = 'PANEL'`,
      [],
      OBJ
    );
    const usuarios = await conn.execute(
      `SELECT u.id_usuario, u.nombre_usuario AS username, u.estado, u.intentos_fallidos,
              u.id_rol, r.nombre AS rol,
              per.nombres || ' ' || per.apellidos AS nombre, per.ci, per.correo, per.telefono,
              TO_CHAR(u.fecha_alta, 'DD/MM/YYYY') AS fecha_alta
         FROM USUARIO u
         JOIN ROL r ON r.id_rol = u.id_rol
         JOIN PERSONAL per ON per.id_personal = u.id_personal
        ORDER BY u.id_usuario`,
      [],
      OBJ
    );
    return Response.json({
      paneles: PANELES.map((p) => ({ clave: p.clave, label: p.label, descripcion: p.descripcion, href: p.href })),
      roles: roles.rows ?? [],
      matriz: matriz.rows ?? [],
      usuarios: usuarios.rows ?? [],
    });
  } finally {
    await conn.close();
  }
}

// POST /api/seguridad — acciones de administración
export async function POST(req: Request) {
  const denegado = exigirAdmin();
  if (denegado) return denegado;
  const b = await req.json();
  const conn = await getConnection();
  try {
    switch (b.accion) {
      case "toggle_permiso": {
        const rol = await conn.execute(
          "SELECT nombre FROM ROL WHERE id_rol = :r",
          { r: Number(b.id_rol) },
          OBJ
        );
        const nombreRol = (rol.rows?.[0] as { NOMBRE?: string })?.NOMBRE;
        if (!nombreRol) throw new Error("Rol no encontrado.");
        if (nombreRol === "ADMINISTRADOR" && b.panel === "SEGURIDAD" && !b.activo) {
          throw new Error("El administrador no puede perder el acceso al panel de Administración.");
        }
        if (!PANELES.some((p) => p.clave === b.panel)) throw new Error("Panel desconocido.");
        const params = { r: Number(b.id_rol), a: String(b.panel) };
        if (b.activo) {
          await conn.execute(
            `INSERT INTO ROL_PERMISO (id_rol, id_permiso)
             SELECT :r, pe.id_permiso FROM PERMISO pe
              WHERE pe.modulo = 'PANEL' AND pe.accion = :a
                AND NOT EXISTS (SELECT 1 FROM ROL_PERMISO x WHERE x.id_rol = :r AND x.id_permiso = pe.id_permiso)`,
            params
          );
        } else {
          await conn.execute(
            `DELETE FROM ROL_PERMISO
              WHERE id_rol = :r
                AND id_permiso = (SELECT id_permiso FROM PERMISO WHERE modulo = 'PANEL' AND accion = :a)`,
            params
          );
        }
        break;
      }

      case "crear_rol": {
        const nombre = String(b.nombre ?? "")
          .trim()
          .toUpperCase()
          .replace(/\s+/g, "_");
        if (!/^[A-Z0-9_]{3,40}$/.test(nombre)) throw new Error("Nombre de rol inválido (3-40 letras, números o guion bajo).");
        const dup = await conn.execute("SELECT COUNT(*) AS N FROM ROL WHERE nombre = :n", { n: nombre }, OBJ);
        if (Number((dup.rows?.[0] as { N: number }).N) > 0) throw new Error("Ya existe un rol con ese nombre.");
        await conn.execute(
          `INSERT INTO ROL (id_rol, nombre, descripcion)
           SELECT NVL(MAX(id_rol), 0) + 1, :n, :d FROM ROL`,
          { n: nombre, d: String(b.descripcion ?? "").slice(0, 290) || null }
        );
        break;
      }

      case "editar_rol": {
        await conn.execute(
          "UPDATE ROL SET descripcion = :d WHERE id_rol = :r",
          { d: String(b.descripcion ?? "").slice(0, 290) || null, r: Number(b.id_rol) }
        );
        break;
      }

      case "crear_usuario": {
        const username = String(b.username ?? "").trim().toLowerCase();
        const password = String(b.password ?? "");
        if (!/^[a-z0-9_.]{3,30}$/.test(username)) throw new Error("Usuario inválido (3-30 caracteres: letras, números, punto o guion bajo).");
        if (password.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
        if (!b.ci || !b.nombres || !b.apellidos) throw new Error("CI, nombres y apellidos son obligatorios.");
        const rol = await conn.execute(
          "SELECT nombre FROM ROL WHERE id_rol = :r",
          { r: Number(b.id_rol) },
          OBJ
        );
        const nombreRol = (rol.rows?.[0] as { NOMBRE?: string })?.NOMBRE;
        if (!nombreRol) throw new Error("Rol no encontrado.");
        const cargo = CARGOS.includes(nombreRol) ? nombreRol : "ASISTENTE";
        const per = await conn.execute(
          `BEGIN PKG_SEGURIDAD_RBAC.prc_registrar_personal(:ci,:nom,:ape,:cargo,:esp,:mat,:tel,:cor,:id); END;`,
          {
            ci: String(b.ci).trim(),
            nom: String(b.nombres).trim(),
            ape: String(b.apellidos).trim(),
            cargo,
            esp: b.especialidad || null,
            mat: b.matricula || null,
            tel: b.telefono || null,
            cor: b.correo || null,
            id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        const idPersonal = (per.outBinds as { id: number }).id;
        await conn.execute(
          `BEGIN PKG_SEGURIDAD_RBAC.prc_crear_usuario(:p,:r,:u,:pw,:id); END;`,
          {
            p: idPersonal,
            r: Number(b.id_rol),
            u: username,
            pw: password,
            id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        break;
      }

      case "actualizar_usuario": {
        const u = await conn.execute(
          "SELECT nombre_usuario AS USERNAME FROM USUARIO WHERE id_usuario = :i",
          { i: Number(b.id_usuario) },
          OBJ
        );
        const username = (u.rows?.[0] as { USERNAME?: string })?.USERNAME;
        if (!username) throw new Error("Usuario no encontrado.");
        const esAdminPrincipal = username === "admin";
        if (b.id_rol !== undefined) {
          if (esAdminPrincipal) throw new Error("No se puede cambiar el rol del administrador principal.");
          await conn.execute("UPDATE USUARIO SET id_rol = :r WHERE id_usuario = :i", {
            r: Number(b.id_rol),
            i: Number(b.id_usuario),
          });
        }
        if (b.estado !== undefined) {
          if (!["ACTIVO", "INACTIVO", "BLOQUEADO"].includes(b.estado)) throw new Error("Estado inválido.");
          if (esAdminPrincipal && b.estado !== "ACTIVO") throw new Error("No se puede desactivar al administrador principal.");
          await conn.execute(
            `UPDATE USUARIO SET estado = :e,
                    intentos_fallidos = CASE WHEN :e = 'ACTIVO' THEN 0 ELSE intentos_fallidos END
              WHERE id_usuario = :i`,
            { e: b.estado, i: Number(b.id_usuario) }
          );
        }
        break;
      }

      case "reset_password": {
        const password = String(b.password ?? "");
        if (password.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
        const r = await conn.execute(
          `UPDATE USUARIO
              SET password_hash = RAWTOHEX(SYS.DBMS_CRYPTO.HASH(SYS.UTL_RAW.CAST_TO_RAW(nombre_usuario || ':' || :p), 8)),
                  intentos_fallidos = 0,
                  estado = CASE WHEN estado = 'BLOQUEADO' THEN 'ACTIVO' ELSE estado END
            WHERE id_usuario = :i`,
          { p: password, i: Number(b.id_usuario) }
        );
        if (!r.rowsAffected) throw new Error("Usuario no encontrado.");
        break;
      }

      default:
        throw new Error("Acción no soportada.");
    }
    await conn.commit();
    return Response.json({ ok: true });
  } catch (e: unknown) {
    await conn.rollback().catch(() => undefined);
    const msg = (e instanceof Error ? e.message : String(e)).replace(/^ORA-\d+:\s*/, "").split("\n")[0];
    return Response.json({ error: msg }, { status: 400 });
  } finally {
    await conn.close();
  }
}
