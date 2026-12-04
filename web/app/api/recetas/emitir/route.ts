import { getConnection, oracledb } from "@/lib/db";
import { asegurarProductos } from "@/lib/productos";
import { asegurarRecetas } from "@/lib/recetas";
import { exigirSesion, leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

// GET /api/recetas/emitir — catálogo de medicamentos prescribibles (con stock y vencimiento)
export async function GET() {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const conn = await getConnection();
  try {
    await asegurarProductos(conn);
    const r = await conn.execute(
      `SELECT id_producto, codigo, nombre, categoria, stock_actual,
              TO_CHAR(fecha_vencimiento, 'DD/MM/YYYY') AS vencimiento,
              CASE WHEN fecha_vencimiento < TRUNC(SYSDATE) THEN 1 ELSE 0 END AS vencido
         FROM PRODUCTO
        WHERE estado = 'ACTIVO' AND codigo LIKE 'MED-%'
        ORDER BY categoria, nombre`,
      [],
      OBJ
    );
    return Response.json({ medicamentos: r.rows ?? [] });
  } finally {
    await conn.close();
  }
}

// POST /api/recetas/emitir — el odontólogo emite la receta de una atención
// body: { id_atencion, indicaciones, items: [{id_producto, dosis, frecuencia, duracion}], no_dar: string[] }
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const idAtencion = Number(b.id_atencion);
  const items = (b.items ?? []) as { id_producto: number; dosis: string; frecuencia: string; duracion?: string }[];
  const noDar = ((b.no_dar ?? []) as string[]).filter(Boolean);
  if (!idAtencion) return Response.json({ error: "Atención inválida." }, { status: 400 });
  if (items.length === 0) {
    return Response.json({ error: "Selecciona al menos un medicamento para recetar." }, { status: 400 });
  }
  if (items.some((i) => !i.id_producto || !String(i.dosis ?? "").trim() || !String(i.frecuencia ?? "").trim())) {
    return Response.json({ error: "Cada medicamento necesita dosis y frecuencia." }, { status: 400 });
  }

  const conn = await getConnection();
  try {
    await asegurarRecetas(conn);
    const prev = await conn.execute(
      "SELECT COUNT(*) AS N FROM RECETA WHERE id_atencion = :a AND estado <> 'ANULADA'",
      { a: idAtencion },
      OBJ
    );
    if (Number((prev.rows?.[0] as { N: number }).N) > 0) {
      return Response.json({ error: "Esta atención ya tiene una receta emitida." }, { status: 409 });
    }

    const binds: Record<string, unknown> = {
      at: idAtencion,
      ind: null,
      usu: sesion.id,
      out: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    };
    let indicaciones = String(b.indicaciones ?? "").trim();
    if (noDar.length > 0) {
      indicaciones += `${indicaciones ? "\n" : ""}NO ADMINISTRAR: ${noDar.join(", ")}.`;
    }
    binds.ind = indicaciones.slice(0, 1000) || null;

    let plsql = "DECLARE it PKG_DOCUMENTOS_CLINICOS.t_items_receta := PKG_DOCUMENTOS_CLINICOS.t_items_receta();\nBEGIN\n";
    plsql += `it.EXTEND(${items.length});\n`;
    items.forEach((it, k) => {
      const n = k + 1;
      plsql += `it(${n}).id_producto := :p${n}; it(${n}).dosis := :d${n}; it(${n}).frecuencia := :f${n}; it(${n}).duracion := :u${n};\n`;
      binds[`p${n}`] = Number(it.id_producto);
      binds[`d${n}`] = String(it.dosis).slice(0, 120);
      binds[`f${n}`] = String(it.frecuencia).slice(0, 120);
      binds[`u${n}`] = it.duracion ? String(it.duracion).slice(0, 120) : null;
    });
    plsql += "PKG_DOCUMENTOS_CLINICOS.prc_emitir_receta(:at, :ind, it, :usu, :out);\nEND;";

    const r = await conn.execute(plsql, binds as oracledb.BindParameters);
    const idReceta = (r.outBinds as { out: number }).out;
    await conn.commit();

    const cab = await conn.execute(
      "SELECT numero_receta AS N FROM RECETA WHERE id_receta = :i",
      { i: idReceta },
      OBJ
    );
    return Response.json({ ok: true, id_receta: idReceta, numero: (cab.rows?.[0] as { N: string }).N });
  } catch (e: unknown) {
    await conn.rollback().catch(() => undefined);
    const msg = (e instanceof Error ? e.message : String(e)).replace(/^ORA-\d+:\s*/, "").split("\n")[0];
    return Response.json({ error: msg }, { status: 400 });
  } finally {
    await conn.close();
  }
}
