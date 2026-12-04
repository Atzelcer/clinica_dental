import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

// GET /api/certificados — certificados emitidos
export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const r = await conn.execute(
      `SELECT ce.id_certificado, ce.numero_certificado, ce.tipo, ce.dias_reposo,
              TO_CHAR(ce.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha_emision,
              ce.contenido,
              p.nombres || ' ' || p.apellidos AS paciente, p.nro_expediente,
              od.nombres || ' ' || od.apellidos AS odontologo
         FROM CERTIFICADO ce
         JOIN ATENCION a ON a.id_atencion = ce.id_atencion
         JOIN CITA ci ON ci.id_cita = a.id_cita
         JOIN PACIENTE p ON p.id_paciente = ci.id_paciente
         JOIN USUARIO u ON u.id_usuario = ce.id_usuario
         JOIN PERSONAL od ON od.id_personal = u.id_personal
        ORDER BY ce.id_certificado DESC`,
      [],
      OBJ
    );
    return Response.json({ certificados: r.rows ?? [] });
  } finally {
    await conn.close();
  }
}

// POST /api/certificados — emitir (PKG_DOCUMENTOS_CLINICOS.prc_emitir_certificado)
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const idAtencion = Number(b.id_atencion);
  if (!idAtencion) return Response.json({ error: "Selecciona la atención." }, { status: 400 });
  if (!["SALUD_BUCAL", "REPOSO", "ASISTENCIA"].includes(b.tipo)) {
    return Response.json({ error: "Tipo de certificado inválido." }, { status: 400 });
  }
  const idUsuario = sesion.id;
  const conn = await getConnection();
  try {
    const r = await conn.execute(
      `BEGIN PKG_DOCUMENTOS_CLINICOS.prc_emitir_certificado(:at, :tipo, :dias, :cont, :usu, :out); END;`,
      {
        at: idAtencion,
        tipo: b.tipo,
        dias: b.tipo === "REPOSO" ? Number(b.dias ?? 1) : null,
        cont: b.contenido || "Se certifica la atención odontológica recibida por el paciente.",
        usu: idUsuario,
        out: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    await conn.commit();
    return Response.json({ ok: true, id_certificado: (r.outBinds as { out: number }).out });
  } catch (e: unknown) {
    await conn.rollback().catch(() => undefined);
    const msg = (e instanceof Error ? e.message : String(e)).replace(/^ORA-\d+:\s*/, "").split("\n")[0];
    return Response.json({ error: msg }, { status: 400 });
  } finally {
    await conn.close();
  }
}
