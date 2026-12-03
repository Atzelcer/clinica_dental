// Catálogo de productos seed (se inserta en Oracle solo si falta, por código).
import type oracledb from "oracledb";
import { getConnection } from "@/lib/db";

interface ProductoSeed {
  codigo: string;
  nombre: string;
  categoria: string;
  precio: number;
  stock: number;
  minimo: number;
  vencimiento: string; // YYYY-MM-DD
}

export const PRODUCTOS_SEED: ProductoSeed[] = [
  { codigo: "MED-AMOX", nombre: "Amoxicilina 500mg", categoria: "Antibioticos", precio: 85, stock: 120, minimo: 30, vencimiento: "2026-09-30" },
  { codigo: "INS-FLUOR", nombre: "Fluor gel 2%", categoria: "Insumos", precio: 45, stock: 200, minimo: 50, vencimiento: "2026-08-15" },
  { codigo: "MED-IBUPRO", nombre: "Ibuprofeno 400mg", categoria: "Analgésicos", precio: 45, stock: 150, minimo: 25, vencimiento: "2027-05-31" },
  { codigo: "MED-PARA", nombre: "Paracetamol 500mg", categoria: "Analgésicos", precio: 35, stock: 180, minimo: 25, vencimiento: "2027-03-31" },
  { codigo: "MED-CETI", nombre: "Cetirizina 10mg", categoria: "Antialérgicos", precio: 40, stock: 90, minimo: 20, vencimiento: "2026-11-30" },
  { codigo: "INS-ANES", nombre: "Anestesia lidocaína 2%", categoria: "Insumos", precio: 120, stock: 60, minimo: 10, vencimiento: "2027-01-31" },
  { codigo: "INS-COMP", nombre: "Composite universal A2", categoria: "Insumos", precio: 220, stock: 40, minimo: 8, vencimiento: "2027-08-31" },
  { codigo: "INS-CEMENT", nombre: "Cemento dental", categoria: "Insumos", precio: 95, stock: 55, minimo: 12, vencimiento: "2027-02-28" },
  { codigo: "MED-CLOR", nombre: "Clorhexidina 0.12%", categoria: "Antisépticos", precio: 38, stock: 110, minimo: 20, vencimiento: "2026-12-31" },
  { codigo: "MED-DICLO", nombre: "Diclofenaco gel", categoria: "Analgésicos", precio: 48, stock: 80, minimo: 20, vencimiento: "2027-06-30" },
  { codigo: "INS-GUAN", nombre: "Guantes nitrilo (caja x50)", categoria: "Insumos", precio: 140, stock: 100, minimo: 20, vencimiento: "2028-01-31" },
  { codigo: "INS-MASC", nombre: "Barbijo quirúrgico", categoria: "Insumos", precio: 55, stock: 200, minimo: 30, vencimiento: "2028-06-30" },
];

let sembrado = false;

// Siembra idempotente de los productos que falten (mismo patrón que asegurarPaneles).
export async function asegurarProductos(conn?: oracledb.Connection) {
  if (sembrado) return;
  const propia = !conn;
  const c = conn ?? (await getConnection());
  try {
    for (const p of PRODUCTOS_SEED) {
      const r = await c.execute(
        "SELECT COUNT(*) AS N FROM PRODUCTO WHERE codigo = :cod",
        { cod: p.codigo },
        { outFormat: 4002 }
      );
      if (Number((r.rows?.[0] as { N: number })?.N ?? 0) > 0) continue;
      await c.execute(
        `INSERT INTO PRODUCTO (id_producto, codigo, nombre, categoria, precio, stock_actual, stock_minimo, fecha_vencimiento, estado)
         SELECT NVL(MAX(id_producto), 0) + 1, :cod, :nom, :cat, :pre, :sto, :min, TO_DATE(:ven, 'YYYY-MM-DD'), 'ACTIVO' FROM PRODUCTO`,
        {
          cod: p.codigo,
          nom: p.nombre,
          cat: p.categoria,
          pre: p.precio,
          sto: p.stock,
          min: p.minimo,
          ven: p.vencimiento,
        }
      );
    }
    await c.commit();
    sembrado = true;
  } finally {
    if (propia) await c.close();
  }
}
