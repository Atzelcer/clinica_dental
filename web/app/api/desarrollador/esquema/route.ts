import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { exigirSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

interface TablaRow {
  TABLE_NAME: string;
  NUM_ROWS: number | null;
}

interface ColumnaRow {
  TABLE_NAME: string;
  COLUMN_NAME: string;
  DATA_TYPE: string;
  DATA_LENGTH: number | null;
  DATA_PRECISION: number | null;
  DATA_SCALE: number | null;
  NULLABLE: string;
  COLUMN_ID: number;
}

interface PkRow {
  TABLE_NAME: string;
  COLUMN_NAME: string;
}

interface RelacionRow {
  CONSTRAINT_NAME: string;
  TABLA_ORIGEN: string;
  COLUMNA_ORIGEN: string;
  TABLA_DESTINO: string;
  COLUMNA_DESTINO: string;
  DELETE_RULE: string | null;
}

function formatearTipo(col: ColumnaRow): string {
  const tipo = col.DATA_TYPE;
  if (tipo === "NUMBER") {
    if (col.DATA_PRECISION != null) {
      return col.DATA_SCALE && col.DATA_SCALE > 0
        ? `NUMBER(${col.DATA_PRECISION},${col.DATA_SCALE})`
        : `NUMBER(${col.DATA_PRECISION})`;
    }
    return "NUMBER";
  }
  if (tipo === "VARCHAR2" || tipo === "CHAR" || tipo === "NVARCHAR2") {
    return col.DATA_LENGTH != null ? `${tipo}(${col.DATA_LENGTH})` : tipo;
  }
  return tipo;
}

export async function GET() {
  const err = exigirSesion(["DESARROLLADOR"]);
  if (err) return err;

  try {
    const [tablasRaw, columnasRaw, pksRaw, relacionesRaw] = await Promise.all([
      query<TablaRow>(
        `SELECT table_name, num_rows
         FROM user_tables
         ORDER BY table_name`
      ),
      query<ColumnaRow>(
        `SELECT table_name, column_name, data_type, data_length,
                data_precision, data_scale, nullable, column_id
         FROM user_tab_columns
         ORDER BY table_name, column_id`
      ),
      query<PkRow>(
        `SELECT uc.table_name, ucc.column_name
         FROM user_constraints uc
         JOIN user_cons_columns ucc
           ON uc.constraint_name = ucc.constraint_name
         WHERE uc.constraint_type = 'P'`
      ),
      query<RelacionRow>(
        `SELECT uc.constraint_name,
                uc.table_name AS tabla_origen,
                ucc.column_name AS columna_origen,
                rc.table_name AS tabla_destino,
                rcc.column_name AS columna_destino,
                uc.delete_rule
         FROM user_constraints uc
         JOIN user_cons_columns ucc
           ON uc.constraint_name = ucc.constraint_name
         JOIN user_constraints rc
           ON uc.r_constraint_name = rc.constraint_name
         JOIN user_cons_columns rcc
           ON rc.constraint_name = rcc.constraint_name
          AND ucc.position = rcc.position
         WHERE uc.constraint_type = 'R'
         ORDER BY uc.table_name, uc.constraint_name, ucc.position`
      ),
    ]);

    const pkSet = new Set(pksRaw.map((p) => `${p.TABLE_NAME}.${p.COLUMN_NAME}`));
    const fkMap = new Map<string, { tabla: string; columna: string; constraint: string }>();
    for (const r of relacionesRaw) {
      fkMap.set(`${r.TABLA_ORIGEN}.${r.COLUMNA_ORIGEN}`, {
        tabla: r.TABLA_DESTINO,
        columna: r.COLUMNA_DESTINO,
        constraint: r.CONSTRAINT_NAME,
      });
    }

    const columnasPorTabla = new Map<
      string,
      Array<{
        nombre: string;
        tipo: string;
        nullable: boolean;
        pk: boolean;
        fk: { tabla: string; columna: string; constraint: string } | null;
      }>
    >();

    for (const c of columnasRaw) {
      const clave = `${c.TABLE_NAME}.${c.COLUMN_NAME}`;
      const lista = columnasPorTabla.get(c.TABLE_NAME) ?? [];
      lista.push({
        nombre: c.COLUMN_NAME,
        tipo: formatearTipo(c),
        nullable: c.NULLABLE === "Y",
        pk: pkSet.has(clave),
        fk: fkMap.get(clave) ?? null,
      });
      columnasPorTabla.set(c.TABLE_NAME, lista);
    }

    const tablas = tablasRaw.map((t) => ({
      nombre: t.TABLE_NAME,
      filasAprox: t.NUM_ROWS ?? 0,
      columnas: columnasPorTabla.get(t.TABLE_NAME) ?? [],
    }));

    const relaciones = relacionesRaw.map((r) => ({
      nombre: r.CONSTRAINT_NAME,
      tablaOrigen: r.TABLA_ORIGEN,
      columnaOrigen: r.COLUMNA_ORIGEN,
      tablaDestino: r.TABLA_DESTINO,
      columnaDestino: r.COLUMNA_DESTINO,
      deleteRule: r.DELETE_RULE ?? "NO ACTION",
    }));

    return NextResponse.json({ tablas, relaciones });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error al consultar el esquema Oracle";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
