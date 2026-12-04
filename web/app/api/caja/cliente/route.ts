import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

// GET /api/caja/cliente?id_paciente=N — ficha de cobro del cliente
export async function GET(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const id = Number(new URL(req.url).searchParams.get("id_paciente"));
  if (!id) return Response.json({ error: "Cliente inválido." }, { status: 400 });
  const conn = await getConnection();
  try {
    const pac = await conn.execute(
      `SELECT id_paciente, nro_expediente, ci, nombres || ' ' || apellidos AS nombre, telefono, alergias
         FROM PACIENTE WHERE id_paciente = :i`,
      { i: id },
      OBJ
    );
    if (!pac.rows?.length) return Response.json({ error: "Cliente no encontrado." }, { status: 404 });

    const pendientes = await conn.execute(
      `SELECT tr.id_atencion, tr.nro_linea, t.nombre AS tratamiento, tr.pieza_fdi,
              tr.precio_aplicado AS precio, TO_CHAR(a.fecha_hora, 'DD/MM/YYYY') AS fecha
         FROM TRATAMIENTO_REALIZADO tr
         JOIN ATENCION a ON a.id_atencion = tr.id_atencion
         JOIN CITA c ON c.id_cita = a.id_cita
         JOIN TRATAMIENTO t ON t.id_tratamiento = tr.id_tratamiento
        WHERE c.id_paciente = :i AND tr.estado_facturacion = 'PENDIENTE'
        ORDER BY a.fecha_hora, tr.nro_linea`,
      { i: id },
      OBJ
    );

    const facturas = await conn.execute(
      `SELECT f.id_factura, f.numero_factura AS nro_factura, f.nit_ci_cliente,
              f.razon_social_cliente AS razon_social, f.metodo_pago, f.total, f.estado, f.cuf,
              f.motivo_anulacion,
              TO_CHAR(f.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha,
              TO_CHAR(f.fecha_anulacion, 'DD/MM/YYYY HH24:MI') AS fecha_anulacion,
              p.nombres || ' ' || p.apellidos AS paciente, p.ci AS paciente_ci,
              p.telefono AS paciente_telefono, p.nro_expediente
         FROM FACTURA f JOIN PACIENTE p ON p.id_paciente = f.id_paciente
        WHERE f.id_paciente = :i
        ORDER BY f.id_factura DESC FETCH FIRST 15 ROWS ONLY`,
      { i: id },
      OBJ
    );
    const lista = (facturas.rows ?? []) as Record<string, unknown>[];
    if (lista.length) {
      const binds: Record<string, number> = {};
      lista.forEach((f, k) => (binds[`f${k}`] = Number(f.ID_FACTURA)));
      const det = await conn.execute(
        `SELECT id_factura, nro_linea, tipo_item, concepto, cantidad, precio_unitario, subtotal
           FROM DETALLE_FACTURA
          WHERE id_factura IN (${lista.map((_, k) => `:f${k}`).join(", ")})
          ORDER BY id_factura, nro_linea`,
        binds,
        OBJ
      );
      for (const f of lista) {
        f.ITEMS = ((det.rows ?? []) as Record<string, unknown>[])
          .filter((d) => d.ID_FACTURA === f.ID_FACTURA)
          .map((d) => ({
            NRO_LINEA: Number(d.NRO_LINEA),
            TIPO_ITEM: d.TIPO_ITEM,
            CONCEPTO: d.CONCEPTO,
            CANTIDAD: Number(d.CANTIDAD),
            PRECIO_UNITARIO: Number(d.PRECIO_UNITARIO),
            SUBTOTAL: Number(d.SUBTOTAL),
          }));
      }
    }

    const citas = await conn.execute(
      `SELECT id_cita, odontologo, motivo, estado,
              TO_CHAR(fecha_hora_inicio, 'DD/MM/YYYY HH24:MI') AS fecha
         FROM vw_agenda_diaria WHERE id_paciente = :i
        ORDER BY fecha_hora_inicio DESC FETCH FIRST 5 ROWS ONLY`,
      { i: id },
      OBJ
    );

    return Response.json({
      paciente: pac.rows[0],
      pendientes: pendientes.rows ?? [],
      facturas: lista,
      citas: citas.rows ?? [],
    });
  } finally {
    await conn.close();
  }
}
