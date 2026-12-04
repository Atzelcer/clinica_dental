import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

// id_personal del usuario en sesión (solo si es odontólogo: ve únicamente sus citas).
async function personalDelOdontologo(conn: oracledb.Connection, idUsuario: number, rol: string) {
  if (rol !== "ODONTOLOGO") return null;
  const r = await conn.execute(
    "SELECT id_personal AS ID FROM USUARIO WHERE id_usuario = :u",
    { u: idUsuario },
    OBJ
  );
  return Number((r.rows?.[0] as { ID: number } | undefined)?.ID ?? 0) || null;
}

// GET /api/atenciones — citas pendientes de atender + últimas atenciones del odontólogo
export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const conn = await getConnection();
  try {
    const idPersonal = await personalDelOdontologo(conn, sesion.id, sesion.rol);
    const filtro = idPersonal ? "AND c.id_odontologo = :pers" : "";
    const bind = idPersonal ? { pers: idPersonal } : {};
    const [citas, atenciones] = await Promise.all([
      conn.execute(
        `SELECT c.id_cita, p.id_paciente, p.nombres || ' ' || p.apellidos AS paciente,
                p.nro_expediente, p.alergias,
                od.nombres || ' ' || od.apellidos AS odontologo,
                c.motivo, c.estado,
                TO_CHAR(c.fecha_hora_inicio, 'DD/MM HH24:MI') AS fecha_str
           FROM CITA c
           JOIN PACIENTE p ON p.id_paciente = c.id_paciente
           JOIN PERSONAL od ON od.id_personal = c.id_odontologo
          WHERE c.estado IN ('PROGRAMADA','CONFIRMADA','EN_ATENCION')
            AND NOT EXISTS (SELECT 1 FROM ATENCION a WHERE a.id_cita = c.id_cita)
            ${filtro}
          ORDER BY c.fecha_hora_inicio
          FETCH FIRST 30 ROWS ONLY`,
        bind,
        OBJ
      ),
      conn.execute(
        `SELECT a.id_atencion, a.id_cita, a.diagnostico,
                TO_CHAR(a.fecha_hora, 'DD/MM/YYYY HH24:MI') AS fecha,
                p.nombres || ' ' || p.apellidos AS paciente
           FROM ATENCION a
           JOIN CITA c ON c.id_cita = a.id_cita
           JOIN PACIENTE p ON p.id_paciente = c.id_paciente
          WHERE 1 = 1 ${filtro}
          ORDER BY a.id_atencion DESC FETCH FIRST 10 ROWS ONLY`,
        bind,
        OBJ
      ),
    ]);
    return Response.json({
      citas: citas.rows ?? [],
      atenciones: atenciones.rows ?? [],
    });
  } finally {
    await conn.close();
  }
}

const NOMBRE_SUPERFICIE: Record<string, string> = {
  V: "vestibular",
  L: "lingual",
  P: "palatina",
  M: "mesial",
  D: "distal",
  O: "oclusal",
  I: "incisal",
};

// POST /api/atenciones — RT02: cabecera + hallazgos FDI + certificado de la sesión (misma transacción)
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const hallazgos = (b.hallazgos ?? []) as { pieza: number; superficie: string; hallazgo: string }[];
  const conn = await getConnection();
  try {
    const result = await conn.execute(
      `DECLARE
         od PKG_ATENCION_CLINICA.t_odontograma := PKG_ATENCION_CLINICA.t_odontograma();
         tr PKG_ATENCION_CLINICA.t_tratamientos := PKG_ATENCION_CLINICA.t_tratamientos();
       BEGIN
         PKG_ATENCION_CLINICA.prc_abrir_atencion_completa(
           :cita,:motivo,:diag,:obs, od, tr, :usuario, :at);
       END;`,
      {
        cita: Number(b.id_cita),
        motivo: b.motivo_consulta || "Consulta odontológica",
        diag: b.diagnostico,
        obs: b.observaciones || null,
        usuario: sesion.id,
        at: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    const idAtencion = (result.outBinds as Record<string, unknown>)?.at as number;

    for (const h of hallazgos) {
      await conn.execute(
        "BEGIN PKG_ATENCION_CLINICA.prc_agregar_hallazgo_fdi(:at,:pieza,:sup,:hall); END;",
        { at: idAtencion, pieza: Number(h.pieza), sup: h.superficie, hall: h.hallazgo }
      );
    }

    // Datos para el certificado de asistencia de la sesión.
    const info = await conn.execute(
      `SELECT p.id_paciente, p.nombres || ' ' || p.apellidos AS paciente, p.ci, p.nro_expediente, p.alergias,
              od.nombres || ' ' || od.apellidos AS odontologo,
              TO_CHAR(a.fecha_hora, 'DD/MM/YYYY HH24:MI') AS fecha,
              TO_CHAR(a.fecha_hora, 'DD/MM/YYYY') AS fecha_corta
         FROM ATENCION a
         JOIN CITA c ON c.id_cita = a.id_cita
         JOIN PACIENTE p ON p.id_paciente = c.id_paciente
         JOIN PERSONAL od ON od.id_personal = c.id_odontologo
        WHERE a.id_atencion = :a`,
      { a: idAtencion },
      OBJ
    );
    const i = info.rows?.[0] as Record<string, string | number | null>;

    const piezas = hallazgos
      .map(
        (h) =>
          `pieza ${h.pieza}: ${h.hallazgo.replace(/\s*\(.*\)\s*$/, "").toLowerCase()} (cara ${NOMBRE_SUPERFICIE[h.superficie] ?? h.superficie})`
      )
      .join("; ");
    const contenido = [
      `Se certifica que el/la paciente ${i.PACIENTE}, con C.I. ${i.CI} y expediente ${i.NRO_EXPEDIENTE}, ` +
        `recibió atención odontológica en Alba Dental (Sucre, Bolivia) el ${i.FECHA_CORTA}, a cargo de ${i.ODONTOLOGO}.`,
      `Motivo de consulta: ${b.motivo_consulta || "Consulta odontológica"}.`,
      `Diagnóstico: ${b.diagnostico || "sin diagnóstico registrado"}.`,
      piezas ? `Hallazgos del odontograma: ${piezas}.` : "",
      b.observaciones ? `Observaciones: ${b.observaciones}.` : "",
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1990);

    const cert = await conn.execute(
      `BEGIN PKG_DOCUMENTOS_CLINICOS.prc_emitir_certificado(:at, 'ASISTENCIA', NULL, :cont, :usu, :out); END;`,
      {
        at: idAtencion,
        cont: contenido,
        usu: sesion.id,
        out: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    const idCert = (cert.outBinds as { out: number }).out;
    const num = await conn.execute(
      "SELECT numero_certificado AS N FROM CERTIFICADO WHERE id_certificado = :i",
      { i: idCert },
      OBJ
    );

    await conn.commit();
    return Response.json({
      ok: true,
      id_atencion: idAtencion,
      paciente: {
        id: i.ID_PACIENTE,
        nombre: i.PACIENTE,
        ci: i.CI,
        expediente: i.NRO_EXPEDIENTE,
        alergias: i.ALERGIAS,
      },
      odontologo: i.ODONTOLOGO,
      fecha: i.FECHA,
      certificado: {
        id: idCert,
        numero: (num.rows?.[0] as { N: string }).N,
        tipo: "ASISTENCIA",
        contenido,
      },
    });
  } catch (e: unknown) {
    await conn.rollback().catch(() => undefined);
    const msg = (e instanceof Error ? e.message : String(e)).replace(/^ORA-\d+:\s*/, "").split("\n")[0];
    return Response.json({ error: msg }, { status: 409 });
  } finally {
    await conn.close();
  }
}
