import { getConnection, oracledb } from "@/lib/db";
import { exigirAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };
const CARGOS = ["ODONTOLOGO", "ASISTENTE", "RECEPCIONISTA", "CAJERO", "FARMACEUTICO", "ADMINISTRADOR"];

function limpiar(v: unknown, max: number) {
  const t = String(v ?? "").trim();
  return t ? t.slice(0, max) : null;
}

function validar(b: Record<string, unknown>) {
  const ci = limpiar(b.ci, 20);
  const nombres = limpiar(b.nombres, 80);
  const apellidos = limpiar(b.apellidos, 80);
  const cargo = String(b.cargo ?? "");
  if (!ci || !nombres || !apellidos) throw new Error("CI, nombres y apellidos son obligatorios.");
  if (!CARGOS.includes(cargo)) throw new Error("Cargo inválido.");
  const correo = limpiar(b.correo, 120);
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Error("Correo electrónico inválido.");
  return {
    ci,
    nombres,
    apellidos,
    cargo,
    especialidad: limpiar(b.especialidad, 80),
    matricula: limpiar(b.matricula, 30),
    telefono: limpiar(b.telefono, 30),
    correo,
  };
}

// GET /api/personal — todo el personal con su acceso al sistema
export async function GET() {
  const denegado = exigirAdmin();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const personal = await conn.execute(
      `SELECT per.id_personal, per.ci, per.nombres, per.apellidos, per.cargo, per.especialidad,
              per.matricula_profesional AS matricula, per.telefono, per.correo, per.estado,
              u.id_usuario, u.nombre_usuario AS username, u.estado AS estado_usuario,
              r.id_rol, r.nombre AS rol
         FROM PERSONAL per
         LEFT JOIN USUARIO u ON u.id_personal = per.id_personal
         LEFT JOIN ROL r ON r.id_rol = u.id_rol
        ORDER BY per.id_personal`,
      [],
      OBJ
    );
    const roles = await conn.execute("SELECT id_rol, nombre FROM ROL ORDER BY id_rol", [], OBJ);
    return Response.json({ personal: personal.rows ?? [], roles: roles.rows ?? [], cargos: CARGOS });
  } finally {
    await conn.close();
  }
}

// POST /api/personal — crear, editar, cambiar estado, eliminar y dar acceso
export async function POST(req: Request) {
  const denegado = exigirAdmin();
  if (denegado) return denegado;
  const b = await req.json();
  const conn = await getConnection();
  try {
    switch (b.accion) {
      case "crear": {
        const d = validar(b);
        await conn.execute(
          `BEGIN PKG_SEGURIDAD_RBAC.prc_registrar_personal(:ci,:nom,:ape,:cargo,:esp,:mat,:tel,:cor,:id); END;`,
          {
            ci: d.ci,
            nom: d.nombres,
            ape: d.apellidos,
            cargo: d.cargo,
            esp: d.especialidad,
            mat: d.matricula,
            tel: d.telefono,
            cor: d.correo,
            id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        break;
      }

      case "editar": {
        const d = validar(b);
        const dup = await conn.execute(
          "SELECT COUNT(*) AS N FROM PERSONAL WHERE ci = :ci AND id_personal <> :i",
          { ci: d.ci, i: Number(b.id_personal) },
          OBJ
        );
        if (Number((dup.rows?.[0] as { N: number }).N) > 0) throw new Error("Ya existe otra persona con ese CI.");
        const r = await conn.execute(
          `UPDATE PERSONAL SET ci = :ci, nombres = :nom, apellidos = :ape, cargo = :cargo,
                  especialidad = :esp, matricula_profesional = :mat, telefono = :tel, correo = :cor
            WHERE id_personal = :i`,
          {
            ci: d.ci,
            nom: d.nombres,
            ape: d.apellidos,
            cargo: d.cargo,
            esp: d.especialidad,
            mat: d.matricula,
            tel: d.telefono,
            cor: d.correo,
            i: Number(b.id_personal),
          }
        );
        if (!r.rowsAffected) throw new Error("Persona no encontrada.");
        break;
      }

      case "estado": {
        if (!["ACTIVO", "INACTIVO"].includes(b.estado)) throw new Error("Estado inválido.");
        const u = await conn.execute(
          "SELECT nombre_usuario AS USERNAME FROM USUARIO WHERE id_personal = :i",
          { i: Number(b.id_personal) },
          OBJ
        );
        const username = (u.rows?.[0] as { USERNAME?: string } | undefined)?.USERNAME;
        if (username === "admin" && b.estado === "INACTIVO") {
          throw new Error("No se puede desactivar al administrador principal.");
        }
        await conn.execute("UPDATE PERSONAL SET estado = :e WHERE id_personal = :i", {
          e: b.estado,
          i: Number(b.id_personal),
        });
        // El acceso al sistema sigue al estado de la persona.
        if (b.estado === "INACTIVO") {
          await conn.execute("UPDATE USUARIO SET estado = 'INACTIVO' WHERE id_personal = :i", {
            i: Number(b.id_personal),
          });
        } else {
          await conn.execute(
            "UPDATE USUARIO SET estado = 'ACTIVO', intentos_fallidos = 0 WHERE id_personal = :i AND estado = 'INACTIVO'",
            { i: Number(b.id_personal) }
          );
        }
        break;
      }

      case "eliminar": {
        const u = await conn.execute(
          "SELECT id_usuario, nombre_usuario AS USERNAME FROM USUARIO WHERE id_personal = :i",
          { i: Number(b.id_personal) },
          OBJ
        );
        const fila = u.rows?.[0] as { USERNAME?: string } | undefined;
        if (fila?.USERNAME === "admin") throw new Error("No se puede eliminar al administrador principal.");
        try {
          await conn.execute("DELETE FROM USUARIO WHERE id_personal = :i", { i: Number(b.id_personal) });
          const r = await conn.execute("DELETE FROM PERSONAL WHERE id_personal = :i", { i: Number(b.id_personal) });
          if (!r.rowsAffected) throw new Error("Persona no encontrada.");
        } catch (e) {
          const m = e instanceof Error ? e.message : String(e);
          if (m.includes("ORA-02292")) {
            throw new Error(
              "No se puede eliminar: tiene citas, atenciones o facturas asociadas. Desactívalo en su lugar."
            );
          }
          throw e;
        }
        break;
      }

      case "dar_acceso": {
        const username = String(b.username ?? "").trim().toLowerCase();
        const password = String(b.password ?? "");
        if (!/^[a-z0-9_.]{3,30}$/.test(username)) throw new Error("Usuario inválido (3-30 caracteres: letras, números, punto o guion bajo).");
        if (password.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
        await conn.execute(
          `BEGIN PKG_SEGURIDAD_RBAC.prc_crear_usuario(:p,:r,:u,:pw,:id); END;`,
          {
            p: Number(b.id_personal),
            r: Number(b.id_rol),
            u: username,
            pw: password,
            id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        break;
      }

      default:
        throw new Error("Acción no soportada.");
    }
    await conn.commit();
    return Response.json({ ok: true });
  } catch (e: unknown) {
    await conn.rollback().catch(() => undefined);
    let msg = (e instanceof Error ? e.message : String(e)).replace(/^ORA-\d+:\s*/, "").split("\n")[0];
    if (/ORA-00001/.test(String(e)) || /unique constraint/i.test(msg)) {
      msg = /USERNAME/i.test(msg) ? "Ese nombre de usuario ya existe." : /PERSONAL/i.test(msg) && /CI/i.test(msg) ? "Ya existe una persona con ese CI." : "Ya existe un registro con esos datos únicos (CI o usuario).";
    }
    return Response.json({ error: msg }, { status: 400 });
  } finally {
    await conn.close();
  }
}
