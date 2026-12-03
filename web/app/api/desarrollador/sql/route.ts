import { NextRequest, NextResponse } from "next/server";
import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

const PALABRAS_BLOQUEADAS = /\b(DROP|TRUNCATE|ALTER|GRANT|REVOKE|CREATE|DELETE)\b/i;
const PREFIJO_PERMITIDO = /^(SELECT|WITH|INSERT|BEGIN\s+PKG_)\b/i;

function limpiarSql(raw: string): string {
  return raw.trim().replace(/;\s*$/, "").trim();
}

export async function POST(req: NextRequest) {
  const err = exigirSesion(["DESARROLLADOR"]);
  if (err) return err;

  let body: { sql?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const sqlOriginal = typeof body.sql === "string" ? body.sql : "";
  const sql = limpiarSql(sqlOriginal);

  if (!sql) {
    return NextResponse.json({ error: "Ingresa una sentencia SQL para ejecutar." }, { status: 400 });
  }

  const bloqueada = sql.match(PALABRAS_BLOQUEADAS);
  if (bloqueada) {
    return NextResponse.json(
      { error: `Operación bloqueada por seguridad: ${bloqueada[1].toUpperCase()} no está permitido.` },
      { status: 403 }
    );
  }

  if (!PREFIJO_PERMITIDO.test(sql)) {
    return NextResponse.json(
      {
        error:
          "Sentencia no permitida. Solo se aceptan consultas que inicien con SELECT, WITH, INSERT o BEGIN PKG_.",
      },
      { status: 403 }
    );
  }

  const esBloquePlsql = /^BEGIN\s+PKG_/i.test(sql);
  const sqlFinal = esBloquePlsql ? `${sql};` : sql;

  let conn: oracledb.Connection | undefined;
  const inicio = Date.now();

  try {
    conn = await getConnection();
    const res = await conn.execute<Record<string, unknown>>(sqlFinal, [], {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      autoCommit: true,
      maxRows: 500,
    });

    const tiempoMs = Date.now() - inicio;
    const filas = (res.rows ?? []) as Record<string, unknown>[];
    const columnas = (res.metaData ?? []).map((m) => m.name);
    const rowCount = res.rowsAffected ?? filas.length;

    const mensaje = esBloquePlsql
      ? `Bloque PL/SQL ejecutado correctamente (${tiempoMs} ms).`
      : /^INSERT\b/i.test(sql)
        ? `${rowCount} fila(s) insertada(s) (${tiempoMs} ms).`
        : `${filas.length} fila(s) devuelta(s) (${tiempoMs} ms).`;

    return NextResponse.json({
      columnas,
      filas,
      rowCount,
      tiempoMs,
      mensaje,
    });
  } catch (e: unknown) {
    const tiempoMs = Date.now() - inicio;
    const msg = e instanceof Error ? e.message : "Error al ejecutar la sentencia SQL.";
    return NextResponse.json({ error: msg, tiempoMs }, { status: 400 });
  } finally {
    if (conn) await conn.close();
  }
}
