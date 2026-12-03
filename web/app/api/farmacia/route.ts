import { getConnection, oracledb } from "@/lib/db";
import { asegurarRecetas } from "@/lib/recetas";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    const r = await conn.execute("SELECT * FROM vw_stock_vencimiento ORDER BY id_producto", [], {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });
    return Response.json({ stock: r.rows ?? [] });
  } finally {
    await conn.close();
  }
}

// POST /api/farmacia — RT04 compra / RT05 salida
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const conn = await getConnection();
  try {
    if (b.tipo === "ENTRADA") {
      await conn.execute(
        "BEGIN PKG_FARMACIA_INVENTARIO.prc_registrar_entrada_compra(:prod,:prov,:cant,:costo,:venc,:usu); END;",
        {
          prod: Number(b.id_producto),
          prov: Number(b.id_proveedor || 1),
          cant: Number(b.cantidad),
          costo: Number(b.costo_unitario),
          venc: b.fecha_vencimiento ? new Date(b.fecha_vencimiento) : null,
          usu: sesion.id,
        }
      );
    } else {
      await conn.execute(
        "BEGIN PKG_FARMACIA_INVENTARIO.prc_registrar_salida(:prod,:cant,:mot,:usu); END;",
        {
          prod: Number(b.id_producto),
          cant: Number(b.cantidad),
          mot: b.motivo || "Uso en consulta",
          usu: sesion.id,
        }
      );
    }
    await asegurarRecetas(conn);
    await conn.commit();
    return Response.json({ ok: true });
  } catch (e: unknown) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  } finally {
    await conn.close();
  }
}
