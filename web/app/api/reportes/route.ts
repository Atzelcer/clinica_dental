import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/reportes — RF23/RF24: resumen financiero + agenda
export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const fin = await conn.execute("SELECT * FROM vw_resumen_financiero ORDER BY mes", [], {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });
    const agenda = await conn.execute(
      "SELECT * FROM vw_agenda_diaria WHERE ROWNUM<=50 ORDER BY fecha_hora_inicio",
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return Response.json({ financiero: fin.rows ?? [], agenda: agenda.rows ?? [] });
  } finally { await conn.close(); }
}
