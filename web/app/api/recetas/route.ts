import { getConnection, oracledb } from "@/lib/db";
import { asegurarRecetas } from "@/lib/recetas";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

const CABECERA = `r.id_receta, r.numero_receta, r.indicaciones, r.estado,
  TO_CHAR(r.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha_emision,
  TO_CHAR(r.fecha_dispensacion, 'DD/MM/YYYY HH24:MI') AS fecha_dispensacion,
  p.nro_expediente, p.ci AS ci_paciente, p.nombres || ' ' || p.apellidos AS paciente,
  od.nombres || ' ' || od.apellidos AS odontologo,
  (SELECT COUNT(*) FROM DETALLE_RECETA d WHERE d.id_receta = r.id_receta) AS items`;

// GET /api/recetas — lista de recetas electrónicas / GET /api/recetas?id=N — detalle con stock
export async function GET(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const id = Number(new URL(req.url).searchParams.get("id"));
  const conn = await getConnection();
  try {
    await asegurarRecetas(conn);
    if (id) {
      const cab = await conn.execute(
        `SELECT ${CABECERA}
           FROM RECETA r
           JOIN ATENCION a ON a.id_atencion = r.id_atencion
           JOIN CITA ci ON ci.id_cita = a.id_cita
           JOIN PACIENTE p ON p.id_paciente = ci.id_paciente
           JOIN USUARIO u ON u.id_usuario = r.id_usuario
           JOIN PERSONAL od ON od.id_personal = u.id_personal
          WHERE r.id_receta = :i`,
        { i: id },
        OBJ
      );
      if (!cab.rows?.length) return Response.json({ error: "Receta no encontrada." }, { status: 404 });
      const det = await conn.execute(
        `SELECT dr.id_receta, dr.nro_linea, dr.id_producto, pr.codigo, pr.nombre, pr.categoria,
                dr.dosis, dr.frecuencia, dr.duracion,
                pr.stock_actual,
                TO_CHAR(pr.fecha_vencimiento, 'DD/MM/YYYY') AS vencimiento,
                CASE WHEN pr.fecha_vencimiento < TRUNC(SYSDATE) THEN 'VENCIDO'
                     WHEN pr.fecha_vencimiento <= SYSDATE + 30 THEN 'VENCE_PRONTO'
                     ELSE 'OK' END AS estado_vencimiento,
                CASE WHEN pr.stock_actual <= pr.stock_minimo THEN 'STOCK_BAJO' ELSE 'OK' END AS estado_stock
           FROM DETALLE_RECETA dr
           JOIN PRODUCTO pr ON pr.id_producto = dr.id_producto
          WHERE dr.id_receta = :i
          ORDER BY dr.nro_linea`,
        { i: id },
        OBJ
      );
      return Response.json({ receta: cab.rows[0], items: det.rows ?? [] });
    }
    const r = await conn.execute(
      `SELECT ${CABECERA}
         FROM RECETA r
         JOIN ATENCION a ON a.id_atencion = r.id_atencion
         JOIN CITA ci ON ci.id_cita = a.id_cita
         JOIN PACIENTE p ON p.id_paciente = ci.id_paciente
         JOIN USUARIO u ON u.id_usuario = r.id_usuario
         JOIN PERSONAL od ON od.id_personal = u.id_personal
        ORDER BY r.id_receta DESC`,
      [],
      OBJ
    );
    return Response.json({ recetas: r.rows ?? [] });
  } finally {
    await conn.close();
  }
}

// POST /api/recetas — entregar (descuenta stock) / anular
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const id = Number(b.id_receta);
  if (!id) return Response.json({ error: "Receta inválida." }, { status: 400 });
  const idUsuario = sesion.id;
  const conn = await getConnection();
  try {
    await asegurarRecetas(conn);
    const r = await conn.execute(
      "SELECT numero_receta AS NUM, estado AS EST FROM RECETA WHERE id_receta = :i",
      { i: id },
      OBJ
    );
    const cab = r.rows?.[0] as { NUM: string; EST: string } | undefined;
    if (!cab) return Response.json({ error: "Receta no encontrada." }, { status: 404 });

    if (b.accion === "anular") {
      if (cab.EST !== "EMITIDA") throw new Error("Solo se pueden anular recetas emitidas.");
      await conn.execute("UPDATE RECETA SET estado = 'ANULADA' WHERE id_receta = :i", { i: id });
    } else if (b.accion === "entregar") {
      if (cab.EST !== "EMITIDA") throw new Error("La receta ya fue entregada o anulada.");
      const det = await conn.execute(
        "SELECT id_producto AS ID, nro_linea AS N FROM DETALLE_RECETA WHERE id_receta = :i ORDER BY nro_linea",
        { i: id },
        OBJ
      );
      const items = (det.rows ?? []) as { ID: number; N: number }[];
      if (items.length === 0) throw new Error("La receta no tiene medicamentos.");
      // 1 unidad por medicamento; prc_registrar_salida valida stock y caducidad.
      for (const it of items) {
        await conn.execute(
          "BEGIN PKG_FARMACIA_INVENTARIO.prc_registrar_salida(:p, 1, :mot, :u); END;",
          { p: it.ID, mot: "VENTA", u: idUsuario }
        );
      }
      await conn.execute(
        `UPDATE RECETA SET estado = 'ENTREGADA', fecha_dispensacion = SYSDATE, id_usuario_dispensacion = :u
          WHERE id_receta = :i`,
        { u: idUsuario, i: id }
      );
    } else {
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
