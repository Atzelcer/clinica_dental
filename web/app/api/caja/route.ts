import { getConnection, oracledb } from "@/lib/db";
import { exigirSesion, leerSesion } from "@/lib/session";
import { asegurarProductos } from "@/lib/productos";

export const dynamic = "force-dynamic";
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };

// GET /api/caja?fecha=YYYY-MM-DD — datos del panel de Caja (cierre del día y del mes)
export async function GET(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const fecha = new URL(req.url).searchParams.get("fecha") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return Response.json({ error: "Parámetro fecha inválido." }, { status: 400 });
  }
  const conn = await getConnection();
  try {
    await asegurarProductos(conn);
    const f = { f: fecha };
    const porMetodo = await conn.execute(
      `SELECT metodo_pago, COUNT(*) AS cantidad, NVL(SUM(total), 0) AS total
         FROM FACTURA
        WHERE estado = 'VIGENTE' AND TRUNC(fecha_emision) = TO_DATE(:f, 'YYYY-MM-DD')
        GROUP BY metodo_pago`,
      f,
      OBJ
    );
    const anuladasHoy = await conn.execute(
      `SELECT COUNT(*) AS N, NVL(SUM(total), 0) AS TOTAL FROM FACTURA
        WHERE estado = 'ANULADA' AND TRUNC(fecha_emision) = TO_DATE(:f, 'YYYY-MM-DD')`,
      f,
      OBJ
    );
    const mes = await conn.execute(
      `SELECT NVL(SUM(CASE WHEN estado = 'VIGENTE' THEN total END), 0) AS TOTAL,
              COUNT(CASE WHEN estado = 'VIGENTE' THEN 1 END) AS VIGENTES,
              COUNT(CASE WHEN estado = 'ANULADA' THEN 1 END) AS ANULADAS
         FROM FACTURA
        WHERE TRUNC(fecha_emision, 'MM') = TRUNC(TO_DATE(:f, 'YYYY-MM-DD'), 'MM')`,
      f,
      OBJ
    );
    const egresos = await conn.execute(
      `SELECT NVL(SUM(monto), 0) AS TOTAL FROM MOVIMIENTO_FINANCIERO
        WHERE tipo = 'EGRESO' AND estado = 'VIGENTE'
          AND TRUNC(fecha, 'MM') = TRUNC(TO_DATE(:f, 'YYYY-MM-DD'), 'MM')`,
      f,
      OBJ
    );
    const recientes = await conn.execute(
      `SELECT f.id_factura, f.numero_factura AS nro_factura, f.razon_social_cliente AS cliente,
              f.metodo_pago, f.total, f.estado,
              TO_CHAR(f.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha
         FROM FACTURA f ORDER BY f.id_factura DESC FETCH FIRST 8 ROWS ONLY`,
      [],
      OBJ
    );
    const pendientes = await conn.execute(
      `SELECT COUNT(*) AS N FROM TRATAMIENTO_REALIZADO WHERE estado_facturacion = 'PENDIENTE'`,
      [],
      OBJ
    );
    const clientes = await conn.execute(
      `SELECT p.id_paciente, p.nro_expediente, p.ci, p.nombres || ' ' || p.apellidos AS nombre, p.telefono,
              NVL((SELECT SUM(tr.precio_aplicado)
                     FROM TRATAMIENTO_REALIZADO tr
                     JOIN ATENCION a ON a.id_atencion = tr.id_atencion
                     JOIN CITA c ON c.id_cita = a.id_cita
                    WHERE c.id_paciente = p.id_paciente AND tr.estado_facturacion = 'PENDIENTE'), 0) AS pendiente,
              NVL((SELECT SUM(f.total) FROM FACTURA f
                    WHERE f.id_paciente = p.id_paciente AND f.estado = 'VIGENTE'), 0) AS pagado,
              (SELECT COUNT(*) FROM FACTURA f
                WHERE f.id_paciente = p.id_paciente AND f.estado = 'VIGENTE') AS facturas
         FROM PACIENTE p WHERE p.estado = 'ACTIVO'
        ORDER BY pendiente DESC, nombre`,
      [],
      OBJ
    );
    const odontologos = await conn.execute(
      `SELECT id_personal AS id, nombres || ' ' || apellidos AS nombre, especialidad
         FROM PERSONAL WHERE cargo = 'ODONTOLOGO' AND estado = 'ACTIVO' ORDER BY id_personal`,
      [],
      OBJ
    );
    const productos = await conn.execute(
      `SELECT id_producto, codigo, nombre, precio, stock_actual
         FROM PRODUCTO
        WHERE estado = 'ACTIVO' AND stock_actual > 0
          AND (fecha_vencimiento IS NULL OR fecha_vencimiento >= TRUNC(SYSDATE))
        ORDER BY nombre`,
      [],
      OBJ
    );
    return Response.json({
      clientes: clientes.rows ?? [],
      odontologos: odontologos.rows ?? [],
      productos: productos.rows ?? [],
      por_metodo: porMetodo.rows ?? [],
      anuladas_hoy: anuladasHoy.rows?.[0] ?? { N: 0, TOTAL: 0 },
      mes: mes.rows?.[0] ?? { TOTAL: 0, VIGENTES: 0, ANULADAS: 0 },
      egresos_mes: Number((egresos.rows?.[0] as { TOTAL: number })?.TOTAL ?? 0),
      recientes: recientes.rows ?? [],
      pendientes_facturar: Number((pendientes.rows?.[0] as { N: number })?.N ?? 0),
    });
  } finally {
    await conn.close();
  }
}

// POST /api/caja — acciones de cajero: cobrar (emitir factura) y registrar egreso
export async function POST(req: Request) {
  const denegado = exigirSesion();
  if (denegado) return denegado;
  const sesion = leerSesion()!;
  const b = await req.json();
  const idUsuario = sesion.id;
  const conn = await getConnection();
  try {
    if (b.accion === "egreso") {
      const monto = Number(b.monto);
      if (!(monto > 0)) throw new Error("El monto debe ser mayor a cero.");
      if (!String(b.categoria || "").trim()) throw new Error("Indica la categoría del egreso.");
      await conn.execute(
        "BEGIN PKG_FACTURACION_FINANZAS.prc_registrar_egreso(:c,:m,:d,:u); END;",
        {
          c: String(b.categoria).trim().slice(0, 80),
          m: monto,
          d: String(b.descripcion || "").slice(0, 500) || null,
          u: idUsuario,
        }
      );
      await conn.commit();
      return Response.json({ ok: true });
    }

    if (b.accion === "cobrar") {
      const idPac = Number(b.id_paciente);
      if (!idPac) throw new Error("Selecciona al cliente.");
      if (!["EFECTIVO", "TARJETA", "TRANSFERENCIA", "QR"].includes(b.metodo_pago)) {
        throw new Error("Método de pago inválido.");
      }
      if (!String(b.nit_ci_cliente || "").trim() || !String(b.razon_social || "").trim()) {
        throw new Error("NIT/CI y razón social son obligatorios.");
      }
      const trats: { id_atencion: number; nro_linea: number }[] = b.tratamientos ?? [];
      const prods: { id_producto: number; cantidad: number }[] = b.productos ?? [];
      if (trats.length + prods.length === 0) throw new Error("Agrega al menos un concepto a cobrar.");

      // Los precios y conceptos se leen siempre desde Oracle (no se confía en el navegador).
      let bloque = `DECLARE
        ln PKG_FACTURACION_FINANZAS.t_lineas_trat := PKG_FACTURACION_FINANZAS.t_lineas_trat();
        vacio DETALLE_FACTURA%ROWTYPE;
        rec DETALLE_FACTURA%ROWTYPE;
      BEGIN
`;
      const binds: Record<string, unknown> = {};
      let n = 0;
      for (const t of trats) {
        const r = await conn.execute(
          `SELECT t.nombre || CASE WHEN tr.pieza_fdi IS NOT NULL THEN ' (pieza ' || tr.pieza_fdi || ')' END AS concepto,
                  tr.precio_aplicado AS precio
             FROM TRATAMIENTO_REALIZADO tr
             JOIN TRATAMIENTO t ON t.id_tratamiento = tr.id_tratamiento
             JOIN ATENCION a ON a.id_atencion = tr.id_atencion
             JOIN CITA c ON c.id_cita = a.id_cita
            WHERE tr.id_atencion = :a AND tr.nro_linea = :n
              AND tr.estado_facturacion = 'PENDIENTE' AND c.id_paciente = :p`,
          { a: Number(t.id_atencion), n: Number(t.nro_linea), p: idPac },
          OBJ
        );
        const row = r.rows?.[0] as { CONCEPTO: string; PRECIO: number } | undefined;
        if (!row) throw new Error("Un tratamiento ya fue cobrado o no pertenece al cliente.");
        bloque += `rec := vacio; rec.tipo_item := 'TRATAMIENTO'; rec.id_atencion := :a${n}; rec.nro_trat := :t${n};
          rec.concepto := :c${n}; rec.cantidad := 1; rec.precio_unitario := :p${n};
          ln.EXTEND; ln(ln.COUNT) := rec;
`;
        binds[`a${n}`] = Number(t.id_atencion);
        binds[`t${n}`] = Number(t.nro_linea);
        binds[`c${n}`] = row.CONCEPTO;
        binds[`p${n}`] = Number(row.PRECIO);
        n++;
      }
      for (const pr of prods) {
        const cant = Number(pr.cantidad);
        if (!(cant > 0)) throw new Error("Cantidad de producto inválida.");
        const r = await conn.execute(
          "SELECT nombre, precio FROM PRODUCTO WHERE id_producto = :i AND estado = 'ACTIVO'",
          { i: Number(pr.id_producto) },
          OBJ
        );
        const row = r.rows?.[0] as { NOMBRE: string; PRECIO: number } | undefined;
        if (!row) throw new Error("Producto no disponible.");
        bloque += `rec := vacio; rec.tipo_item := 'PRODUCTO'; rec.id_producto := :i${n};
          rec.concepto := :c${n}; rec.cantidad := :q${n}; rec.precio_unitario := :p${n};
          ln.EXTEND; ln(ln.COUNT) := rec;
`;
        binds[`i${n}`] = Number(pr.id_producto);
        binds[`c${n}`] = row.NOMBRE;
        binds[`q${n}`] = cant;
        binds[`p${n}`] = Number(row.PRECIO);
        n++;
      }
      bloque += `PKG_FACTURACION_FINANZAS.prc_emitir_factura(:pac, :nit, :razon, :met, ln, :usu, :fac);
END;`;
      binds.pac = idPac;
      binds.nit = String(b.nit_ci_cliente).trim().slice(0, 20);
      binds.razon = String(b.razon_social).trim().slice(0, 150);
      binds.met = b.metodo_pago;
      binds.usu = idUsuario;
      binds.fac = { dir: oracledb.BIND_OUT, type: oracledb.NUMBER };
      const res = await conn.execute(bloque, binds as oracledb.BindParameters);
      await conn.commit();
      return Response.json({ ok: true, id_factura: (res.outBinds as { fac: number }).fac });
    }

    throw new Error("Acción no soportada.");
  } catch (e: unknown) {
    await conn.rollback().catch(() => undefined);
    const msg = (e instanceof Error ? e.message : String(e)).replace(/^ORA-\d+:\s*/, "").split("\n")[0];
    return Response.json({ error: msg }, { status: 409 });
  } finally {
    await conn.close();
  }
}
