// Receta electrónica: migración idempotente (columnas de dispensa) y datos de prueba.
import type oracledb from "oracledb";
import { getConnection } from "@/lib/db";

let sembrado = false;

async function tieneColumna(c: oracledb.Connection, col: string): Promise<boolean> {
  const r = await c.execute(
    "SELECT COUNT(*) AS N FROM USER_TAB_COLUMNS WHERE table_name = 'RECETA' AND column_name = :c",
    { c: col },
    { outFormat: 4002 }
  );
  return Number((r.rows?.[0] as { N: number })?.N ?? 0) > 0;
}

export async function asegurarRecetas(conn?: oracledb.Connection) {
  if (sembrado) return;
  const propia = !conn;
  const c = conn ?? (await getConnection());
  try {
    if (!(await tieneColumna(c, "ESTADO"))) {
      await c.execute("ALTER TABLE RECETA ADD (estado VARCHAR2(20) DEFAULT 'EMITIDA')");
    }
    if (!(await tieneColumna(c, "FECHA_DISPENSACION"))) {
      await c.execute("ALTER TABLE RECETA ADD (fecha_dispensacion DATE)");
    }
    if (!(await tieneColumna(c, "ID_USUARIO_DISPENSACION"))) {
      await c.execute("ALTER TABLE RECETA ADD (id_usuario_dispensacion NUMBER(10))");
    }
    await c.execute("UPDATE RECETA SET estado = 'EMITIDA' WHERE estado IS NULL");

    // Datos de prueba solo si aún no hay recetas.
    const n = await c.execute("SELECT COUNT(*) AS N FROM RECETA", [], { outFormat: 4002 });
    if (Number((n.rows?.[0] as { N: number })?.N ?? 0) === 0) {
      const at = await c.execute(
        "SELECT id_atencion AS ID, id_usuario AS U FROM ATENCION ORDER BY id_atencion FETCH FIRST 1 ROWS ONLY",
        [],
        { outFormat: 4002 }
      );
      const fila = at.rows?.[0] as { ID: number; U: number } | undefined;
      if (fila) {
        const prods = await c.execute(
          `SELECT id_producto AS ID, codigo AS CODIGO FROM PRODUCTO
            WHERE estado = 'ACTIVO' AND stock_actual > 0
            ORDER BY CASE WHEN codigo IN ('MED-AMOX','MED-IBUPRO','MED-PARA','INS-FLUOR') THEN 0 ELSE 1 END, id_producto
            FETCH FIRST 4 ROWS ONLY`,
          [],
          { outFormat: 4002 }
        );
        const lista = (prods.rows ?? []) as { ID: number; CODIGO: string }[];
        const recetas: { numero: string; indicaciones: string; items: { id: number; dosis: string; frec: string }[] }[] = [];
        const uno = lista.filter((p) => p.CODIGO !== "INS-FLUOR").slice(0, 2);
        const dos = lista.filter((p) => p.CODIGO !== "INS-FLUOR").slice(2);
        if (uno.length >= 2) {
          recetas.push({
            numero: "REC-000001",
            indicaciones: "Tomar después de las comidas. No exceder la dosis indicajada.",
            items: [
              { id: uno[0].ID, dosis: "1 cáp. cada 8 h", frec: "Cada 8 horas" },
              { id: uno[1].ID, dosis: "1 tab. cada 6 h", frec: "Cada 6 horas" },
            ],
          });
        }
        if (dos.length >= 1) {
          recetas.push({
            numero: "REC-000002",
            indicaciones: "Completar el tratamiento hasta el control.",
            items: [{ id: dos[0].ID, dosis: "1 tab. al día", frec: "Al día" }],
          });
        }
        for (const r of recetas) {
          await c.execute(
            `INSERT INTO RECETA (id_receta, numero_receta, id_atencion, id_usuario, indicaciones, estado)
             SELECT NVL(MAX(id_receta), 0) + 1, :num, :at, :u, :ind, 'EMITIDA' FROM RECETA`,
            { num: r.numero, at: fila.ID, u: fila.U, ind: r.indicaciones }
          );
          const idRec = await c.execute(
            "SELECT id_receta AS ID FROM RECETA WHERE numero_receta = :n",
            { n: r.numero },
            { outFormat: 4002 }
          );
          const id = (idRec.rows?.[0] as { ID: number }).ID;
          for (let i = 0; i < r.items.length; i++) {
            const it = r.items[i];
            await c.execute(
              "INSERT INTO DETALLE_RECETA (id_receta, nro_linea, id_producto, dosis, frecuencia) VALUES (:r, :n, :p, :d, :f)",
              { r: id, n: i + 1, p: it.id, d: it.dosis, f: it.frec }
            );
          }
        }
      }
    }
    await c.commit();
    sembrado = true;
  } finally {
    if (propia) await c.close();
  }
}
