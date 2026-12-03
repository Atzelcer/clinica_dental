import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const r = await conn.execute(
      "SELECT * FROM vw_agenda_diaria ORDER BY fecha_hora_inicio DESC FETCH FIRST 50 ROWS ONLY",
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return Response.json({ citas: r.rows ?? [] });
  } finally {
    await conn.close();
  }
}

// PUT /api/citas — cambiar estado (confirmar, llegada, cancelar...) desde Recepción
export async function PUT(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const validos = ["PROGRAMADA", "CONFIRMADA", "EN_ATENCION", "ATENDIDA", "CANCELADA", "NO_ASISTIO"];
  if (!validos.includes(b.estado)) {
    return Response.json({ error: "Estado inválido." }, { status: 400 });
  }
  const conn = await getConnection();
  try {
    await conn.execute(
      `BEGIN PKG_PACIENTES_CITAS.prc_cambiar_estado_cita(:c,:e,:u); END;`,
      { c: Number(b.id_cita), e: b.estado, u: sesion.id }
    );
    await conn.commit();
    return Response.json({ ok: true });
  } catch (e: unknown) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  } finally {
    await conn.close();
  }
}

// POST /api/citas — RT01: programar cita sin solapamiento (RN04)
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const conn = await getConnection();
  try {
    const result = await conn.execute(
      `BEGIN PKG_PACIENTES_CITAS.prc_programar_cita(:pac,:odo,:ini,:dur,:mot,:usu,:out); END;`,
      {
        pac: Number(b.id_paciente),
        odo: Number(b.id_odontologo),
        ini: new Date(b.inicio),
        dur: Number(b.duracion),
        mot: b.motivo,
        usu: sesion.id,
        out: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    await conn.commit();
    return Response.json({ ok: true, id_cita: (result.outBinds as Record<string, unknown>)?.out });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return Response.json({ error: msg }, { status: 409 });
  } finally {
    await conn.close();
  }
}
