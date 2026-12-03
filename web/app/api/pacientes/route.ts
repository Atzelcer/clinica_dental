import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST /api/pacientes — PKG_PACIENTES_CITAS.prc_registrar_paciente (RN01-RN03)
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const b = await req.json();
  const conn = await getConnection();
  try {
    const result = await conn.execute(
      `BEGIN PKG_PACIENTES_CITAS.prc_registrar_paciente(
        :ci,:nombres,:apellidos,:fnac,:sexo,:tel,:tnom,:ttel,:tpar,:antec,:alerg,:grupo,:idp,:exp);
      END;`,
      {
        ci: b.ci,
        nombres: b.nombres,
        apellidos: b.apellidos,
        fnac: b.fecha_nacimiento ? new Date(b.fecha_nacimiento) : new Date("1995-01-01"),
        sexo: b.sexo || "F",
        tel: b.telefono || null,
        tnom: b.tutor_nombre || null,
        ttel: b.tutor_telefono || null,
        tpar: b.tutor_parentesco || null,
        antec: b.antecedentes || null,
        alerg: b.alergias || null,
        grupo: b.grupo_sanguineo || null,
        idp: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        exp: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 30 },
      }
    );
    await conn.commit();
    return Response.json({ ok: true, paciente: result.outBinds as Record<string, unknown> });
  } catch (e: unknown) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  } finally {
    await conn.close();
  }
}

export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const r = await conn.execute(
      `SELECT id_paciente, nro_expediente, ci, nombres, apellidos,
              nombres || ' ' || apellidos AS nombre_completo,
              sexo, telefono, alergias, tutor_nombre, estado,
              TO_CHAR(fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento
       FROM PACIENTE
       ORDER BY id_paciente DESC`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return Response.json({ pacientes: r.rows ?? [] });
  } finally {
    await conn.close();
  }
}
