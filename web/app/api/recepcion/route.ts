import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

// GET /api/recepcion?fecha=YYYY-MM-DD — datos del panel de Recepción
export async function GET(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const fecha = new URL(req.url).searchParams.get("fecha") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return Response.json({ error: "Parámetro fecha inválido." }, { status: 400 });
  }
  const conn = await getConnection();
  try {
    const cols = `id_cita, id_paciente, id_odontologo, paciente, odontologo, nro_expediente,
                  motivo, estado, duracion_minutos,
                  TO_CHAR(fecha_hora_inicio, 'HH24:MI') AS hora,
                  TO_CHAR(fecha_hora_inicio, 'DD/MM/YYYY') AS fecha`;
    const hoy = await conn.execute(
      `SELECT ${cols} FROM vw_agenda_diaria
        WHERE TRUNC(fecha_hora_inicio) = TO_DATE(:f, 'YYYY-MM-DD')
        ORDER BY fecha_hora_inicio`,
      { f: fecha },
      OBJ
    );
    const proximas = await conn.execute(
      `SELECT ${cols} FROM vw_agenda_diaria
        WHERE TRUNC(fecha_hora_inicio) > TO_DATE(:f, 'YYYY-MM-DD')
          AND estado IN ('PROGRAMADA','CONFIRMADA')
        ORDER BY fecha_hora_inicio FETCH FIRST 8 ROWS ONLY`,
      { f: fecha },
      OBJ
    );
    const pac = await conn.execute(
      `SELECT COUNT(*) AS TOTAL FROM PACIENTE WHERE estado = 'ACTIVO'`,
      [],
      OBJ
    );
    return Response.json({
      hoy: hoy.rows ?? [],
      proximas: proximas.rows ?? [],
      pacientes: Number((pac.rows?.[0] as { TOTAL: number })?.TOTAL ?? 0),
    });
  } finally {
    await conn.close();
  }
}
