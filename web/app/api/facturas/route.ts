import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const r = await conn.execute(
      `SELECT f.id_factura, f.numero_factura AS nro_factura, f.nit_ci_cliente,
              f.razon_social_cliente AS razon_social,
              f.metodo_pago, f.total, f.estado, f.cuf,
              f.motivo_anulacion,
              TO_CHAR(f.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha,
              TO_CHAR(f.fecha_anulacion, 'DD/MM/YYYY HH24:MI') AS fecha_anulacion,
              p.nombres || ' ' || p.apellidos AS paciente,
              p.ci AS paciente_ci,
              p.telefono AS paciente_telefono,
              p.nro_expediente
       FROM FACTURA f
       JOIN PACIENTE p ON p.id_paciente = f.id_paciente
       ORDER BY f.id_factura DESC FETCH FIRST 15 ROWS ONLY`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    const facturas = (r.rows ?? []) as Record<string, unknown>[];

    if (facturas.length > 0) {
      const ids = facturas.map((f) => Number(f.ID_FACTURA));
      const binds: Record<string, number> = {};
      ids.forEach((id, i) => {
        binds[`f${i}`] = id;
      });

      const det = await conn.execute(
        `SELECT id_factura, nro_linea, tipo_item, concepto, cantidad,
                precio_unitario, subtotal
         FROM DETALLE_FACTURA
         WHERE id_factura IN (${ids.map((_, i) => `:f${i}`).join(", ")})
         ORDER BY id_factura, nro_linea`,
        binds,
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );

      const itemsByInvoice = new Map<number, Record<string, unknown>[]>();
      for (const row of (det.rows ?? []) as Record<string, unknown>[]) {
        const id = Number(row.ID_FACTURA);
        const list = itemsByInvoice.get(id) ?? [];
        list.push({
          NRO_LINEA: Number(row.NRO_LINEA),
          TIPO_ITEM: row.TIPO_ITEM,
          CONCEPTO: row.CONCEPTO,
          CANTIDAD: Number(row.CANTIDAD),
          PRECIO_UNITARIO: Number(row.PRECIO_UNITARIO),
          SUBTOTAL: Number(row.SUBTOTAL),
        });
        itemsByInvoice.set(id, list);
      }

      for (const f of facturas) {
        f.ITEMS = itemsByInvoice.get(Number(f.ID_FACTURA)) ?? [];
      }
    }

    return Response.json({ facturas });
  } finally {
    await conn.close();
  }
}

// POST /api/facturas — RT06 emitir / RT07 anular
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const conn = await getConnection();
  try {
    if (b.accion === "ANULAR") {
      await conn.execute(
        "BEGIN PKG_FACTURACION_FINANZAS.prc_anular_factura(:fac,:mot,:usu); END;",
        {
          fac: Number(b.id_factura),
          mot: b.motivo_anulacion || "Anulación administrativa",
          usu: sesion.id,
        }
      );
      await conn.commit();
      return Response.json({ ok: true, anulada: b.id_factura });
    }

    const result = await conn.execute(
      `DECLARE
         ln PKG_FACTURACION_FINANZAS.t_lineas_trat := PKG_FACTURACION_FINANZAS.t_lineas_trat();
         rec DETALLE_FACTURA%ROWTYPE;
       BEGIN
         rec.tipo_item := 'TRATAMIENTO';
         rec.concepto := :concepto;
         rec.cantidad := :cant;
         rec.precio_unitario := :precio;
         ln.EXTEND; ln(ln.COUNT) := rec;
         PKG_FACTURACION_FINANZAS.prc_emitir_factura(:pac,:nit,:razon,:met, ln, :usu, :fac);
       END;`,
      {
        concepto: b.concepto || "Atención odontológica",
        cant: Number(b.cantidad || 1),
        precio: Number(b.precio_unitario || 180),
        pac: Number(b.id_paciente),
        nit: b.nit_ci_cliente,
        razon: b.razon_social,
        met: b.metodo_pago,
        usu: sesion.id,
        fac: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    await conn.commit();
    return Response.json({ ok: true, id_factura: (result.outBinds as Record<string, unknown>)?.fac });
  } catch (e: unknown) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  } finally {
    await conn.close();
  }
}
