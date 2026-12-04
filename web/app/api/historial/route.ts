import { getConnection, oracledb } from "@/lib/db";
import { asegurarRecetas } from "@/lib/recetas";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

// Un odontólogo solo ve a los pacientes con los que tiene citas; el resto de roles clínicos/administrativos ve todos.
async function personalDelOdontologo(conn: oracledb.Connection, idUsuario: number, rol: string) {
  if (rol !== "ODONTOLOGO") return null;
  const r = await conn.execute(
    "SELECT id_personal AS ID FROM USUARIO WHERE id_usuario = :u",
    { u: idUsuario },
    OBJ
  );
  return Number((r.rows?.[0] as { ID: number } | undefined)?.ID ?? 0) || -1;
}

// GET /api/historial            — lista de pacientes (carpetas) con contadores
// GET /api/historial?id=N       — expediente clínico dental completo del paciente
export async function GET(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const id = Number(new URL(req.url).searchParams.get("id"));
  const conn = await getConnection();
  try {
    await asegurarRecetas(conn);
    const pers = await personalDelOdontologo(conn, sesion.id, sesion.rol);

    if (!id) {
      const filtro = pers ? "AND EXISTS (SELECT 1 FROM CITA cx WHERE cx.id_paciente = p.id_paciente AND cx.id_odontologo = :pers)" : "";
      const r = await conn.execute(
        `SELECT p.id_paciente, p.nro_expediente, p.ci, p.nombres || ' ' || p.apellidos AS nombre,
                p.sexo, p.telefono, p.alergias,
                TRUNC(MONTHS_BETWEEN(SYSDATE, p.fecha_nacimiento) / 12) AS edad,
                (SELECT COUNT(*) FROM ATENCION a JOIN CITA c ON c.id_cita = a.id_cita WHERE c.id_paciente = p.id_paciente) AS atenciones,
                (SELECT COUNT(*) FROM CITA c WHERE c.id_paciente = p.id_paciente AND c.estado IN ('PROGRAMADA','CONFIRMADA','EN_ATENCION')) AS citas_pendientes,
                (SELECT TO_CHAR(MAX(a.fecha_hora), 'DD/MM/YYYY') FROM ATENCION a JOIN CITA c ON c.id_cita = a.id_cita WHERE c.id_paciente = p.id_paciente) AS ultima_visita
           FROM PACIENTE p
          WHERE p.estado = 'ACTIVO' ${filtro}
          ORDER BY p.apellidos, p.nombres`,
        pers ? { pers } : {},
        OBJ
      );
      return Response.json({ pacientes: r.rows ?? [] });
    }

    // --- Expediente de un paciente ---
    if (pers) {
      const ok = await conn.execute(
        "SELECT COUNT(*) AS N FROM CITA WHERE id_paciente = :p AND id_odontologo = :pers",
        { p: id, pers },
        OBJ
      );
      if (Number((ok.rows?.[0] as { N: number }).N) === 0) {
        return Response.json({ error: "Este paciente no pertenece a tus citas." }, { status: 403 });
      }
    }

    const [pac, citas, atenciones, hallazgos, tratamientos, recetas, certificados] = await Promise.all([
      conn.execute(
        `SELECT id_paciente, nro_expediente, ci, nombres || ' ' || apellidos AS nombre, sexo, telefono, correo, direccion,
                TO_CHAR(fecha_nacimiento, 'DD/MM/YYYY') AS fecha_nacimiento,
                TRUNC(MONTHS_BETWEEN(SYSDATE, fecha_nacimiento) / 12) AS edad,
                TO_CHAR(fecha_apertura, 'DD/MM/YYYY') AS fecha_apertura,
                antecedentes, alergias, tutor_nombre, tutor_telefono, tutor_parentesco
           FROM PACIENTE WHERE id_paciente = :p`,
        { p: id },
        OBJ
      ),
      conn.execute(
        `SELECT c.id_cita, TO_CHAR(c.fecha_hora_inicio, 'DD/MM/YYYY HH24:MI') AS fecha, c.estado, c.motivo,
                od.nombres || ' ' || od.apellidos AS odontologo
           FROM CITA c JOIN PERSONAL od ON od.id_personal = c.id_odontologo
          WHERE c.id_paciente = :p ORDER BY c.fecha_hora_inicio DESC`,
        { p: id },
        OBJ
      ),
      conn.execute(
        `SELECT a.id_atencion, TO_CHAR(a.fecha_hora, 'DD/MM/YYYY HH24:MI') AS fecha, a.motivo_consulta, a.diagnostico,
                a.observaciones, a.estado, od.nombres || ' ' || od.apellidos AS odontologo
           FROM ATENCION a
           JOIN CITA c ON c.id_cita = a.id_cita
           JOIN PERSONAL od ON od.id_personal = c.id_odontologo
          WHERE c.id_paciente = :p ORDER BY a.fecha_hora DESC`,
        { p: id },
        OBJ
      ),
      conn.execute(
        `SELECT d.id_atencion, d.nro_linea, d.pieza_fdi, d.superficie, d.hallazgo
           FROM DETALLE_ODONTOGRAMA d
           JOIN ATENCION a ON a.id_atencion = d.id_atencion
           JOIN CITA c ON c.id_cita = a.id_cita
          WHERE c.id_paciente = :p ORDER BY a.fecha_hora DESC, d.nro_linea`,
        { p: id },
        OBJ
      ),
      conn.execute(
        `SELECT tr.id_atencion, tr.nro_linea, t.nombre, tr.pieza_fdi, tr.precio_aplicado, tr.estado_facturacion,
                TO_CHAR(a.fecha_hora, 'DD/MM/YYYY') AS fecha
           FROM TRATAMIENTO_REALIZADO tr
           JOIN TRATAMIENTO t ON t.id_tratamiento = tr.id_tratamiento
           JOIN ATENCION a ON a.id_atencion = tr.id_atencion
           JOIN CITA c ON c.id_cita = a.id_cita
          WHERE c.id_paciente = :p ORDER BY a.fecha_hora DESC, tr.nro_linea`,
        { p: id },
        OBJ
      ),
      conn.execute(
        `SELECT r.id_receta, r.id_atencion, r.numero_receta, r.indicaciones, r.estado,
                TO_CHAR(r.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha,
                (SELECT LISTAGG(pr.nombre || ' — ' || dr.dosis || ', ' || dr.frecuencia ||
                          CASE WHEN dr.duracion IS NOT NULL THEN ', ' || dr.duracion END, '||')
                        WITHIN GROUP (ORDER BY dr.nro_linea)
                   FROM DETALLE_RECETA dr JOIN PRODUCTO pr ON pr.id_producto = dr.id_producto
                  WHERE dr.id_receta = r.id_receta) AS medicamentos
           FROM RECETA r
           JOIN ATENCION a ON a.id_atencion = r.id_atencion
           JOIN CITA c ON c.id_cita = a.id_cita
          WHERE c.id_paciente = :p ORDER BY r.id_receta DESC`,
        { p: id },
        OBJ
      ),
      conn.execute(
        `SELECT ce.id_certificado, ce.id_atencion, ce.numero_certificado, ce.tipo, ce.dias_reposo, ce.contenido,
                TO_CHAR(ce.fecha_emision, 'DD/MM/YYYY') AS fecha
           FROM CERTIFICADO ce
           JOIN ATENCION a ON a.id_atencion = ce.id_atencion
           JOIN CITA c ON c.id_cita = a.id_cita
          WHERE c.id_paciente = :p ORDER BY ce.id_certificado DESC`,
        { p: id },
        OBJ
      ),
    ]);

    if (!pac.rows?.length) return Response.json({ error: "Paciente no encontrado." }, { status: 404 });
    return Response.json({
      paciente: pac.rows[0],
      citas: citas.rows ?? [],
      atenciones: atenciones.rows ?? [],
      hallazgos: hallazgos.rows ?? [],
      tratamientos: tratamientos.rows ?? [],
      recetas: recetas.rows ?? [],
      certificados: certificados.rows ?? [],
    });
  } finally {
    await conn.close();
  }
}
