import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const [citas, atenciones] = await Promise.all([
      conn.execute(
        `SELECT id_cita, paciente, odontologo, motivo, estado,
                TO_CHAR(fecha_hora_inicio, 'DD/MM HH24:MI') AS fecha_str
         FROM vw_agenda_diaria
         ORDER BY id_cita DESC FETCH FIRST 20 ROWS ONLY`,
        [],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      ),
      conn.execute(
        `SELECT a.id_atencion, a.id_cita, a.diagnostico,
                TO_CHAR(a.fecha_hora, 'DD/MM/YYYY HH24:MI') AS fecha,
                p.nombres || ' ' || p.apellidos AS paciente
         FROM ATENCION a
         JOIN CITA c ON c.id_cita = a.id_cita
         JOIN PACIENTE p ON p.id_paciente = c.id_paciente
         ORDER BY a.id_atencion DESC FETCH FIRST 10 ROWS ONLY`,
        [],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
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

// POST /api/atenciones — RT02: cabecera + hallazgos FDI en la misma transaccion
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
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

    for (const h of (b.hallazgos ?? []) as { pieza: number; superficie: string; hallazgo: string }[]) {
      await conn.execute(
        "BEGIN PKG_ATENCION_CLINICA.prc_agregar_hallazgo_fdi(:at,:pieza,:sup,:hall); END;",
        { at: idAtencion, pieza: Number(h.pieza), sup: h.superficie, hall: h.hallazgo }
      );
    }
    await conn.commit();
    return Response.json({ ok: true, id_atencion: idAtencion });
  } catch (e: unknown) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  } finally {
    await conn.close();
  }
}
