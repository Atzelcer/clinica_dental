-- =====================================================================
-- 07_pruebas_RT01-RT07.sql — Ejecucion practica (Oracle 19c)
-- Prueba las 7 transacciones y casos negativos controlados.
-- Ejecutar con SQL*Plus / SQL Developer. Usa DBMS_OUTPUT.
-- NOTA: t_odontograma es TABLE OF DETALLE_ODONTOGRAMA%ROWTYPE (5 columnas).
-- Para demos rapidas abrimos la atencion con colecciones vacias y luego
-- insertamos hallazgos con prc_agregar_hallazgo_fdi (misma transaccion).
-- =====================================================================

ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;


SET SERVEROUTPUT ON;

-- RT01: programar cita sin conflicto (ok) y solapada (error -20023)
DECLARE
  v_id NUMBER; v_ini TIMESTAMP := TO_TIMESTAMP('2026-12-03 09:00:00','YYYY-MM-DD HH24:MI:SS');
BEGIN
  DBMS_OUTPUT.PUT_LINE('--- RT01 cita valida ---');
  PKG_PACIENTES_CITAS.prc_programar_cita(1, 2, v_ini, 40, 'Dolor pieza 36', 3, v_id);
  DBMS_OUTPUT.PUT_LINE('Cita creada: '||v_id);
  COMMIT;
  DBMS_OUTPUT.PUT_LINE('--- RT01 cita solapada (debe fallar -20023) ---');
  PKG_PACIENTES_CITAS.prc_programar_cita(1, 2, v_ini, 40, 'Control', 3, v_id);
EXCEPTION WHEN OTHERS THEN
  DBMS_OUTPUT.PUT_LINE('Esperado: '||SQLERRM);
  ROLLBACK;
END;
/

-- RT02: atencion completa (cabecera) + hallazgos FDI + tratamiento
DECLARE
  v_cita NUMBER; v_at NUMBER; v_linea NUMBER;
  od PKG_ATENCION_CLINICA.t_odontograma := PKG_ATENCION_CLINICA.t_odontograma();
  tr PKG_ATENCION_CLINICA.t_tratamientos := PKG_ATENCION_CLINICA.t_tratamientos();
BEGIN
  DBMS_OUTPUT.PUT_LINE('--- RT02 atencion completa ---');
  SELECT id_cita INTO v_cita FROM CITA WHERE estado='PROGRAMADA' AND ROWNUM=1;
  PKG_ATENCION_CLINICA.prc_abrir_atencion_completa(v_cita, 'Dolor', 'Caries 36', 'Se indica obturacion', od, tr, 2, v_at);
  DBMS_OUTPUT.PUT_LINE('Atencion: '||v_at);
  PKG_ATENCION_CLINICA.prc_agregar_hallazgo_fdi(v_at, 36, 'O', 'Caries oclusal');
  PKG_ATENCION_CLINICA.prc_agregar_hallazgo_fdi(v_at, 36, 'V', 'Sano');
  PKG_ATENCION_CLINICA.prc_aplicar_tratamiento(v_at, 2, 36, v_linea);
  DBMS_OUTPUT.PUT_LINE('Odontograma FDI (36/O, 36/V) + tratamiento aplicado.');
  COMMIT;
END;
/

-- RT04 / RT05: compra con egreso y salida validada
DECLARE
BEGIN
  DBMS_OUTPUT.PUT_LINE('--- RT04 compra y RT05 salida validada ---');
  PKG_FARMACIA_INVENTARIO.prc_registrar_entrada_compra(1, 1, 100, 60, DATE '2027-01-31', 4);
  DBMS_OUTPUT.PUT_LINE('Entrada + egreso registrados.');
  COMMIT;
  PKG_FARMACIA_INVENTARIO.prc_registrar_salida(1, 10, 'USO_CONSULTORIO', 4);
  DBMS_OUTPUT.PUT_LINE('Salida de 10 unidades registrada.');
  COMMIT;
END;
/

-- RT06 / RT07: facturacion mixta y anulacion (plantilla interactiva)
DECLARE
  v_at NUMBER; v_fac NUMBER;
  ln PKG_FACTURACION_FINANZAS.t_lineas_trat := PKG_FACTURACION_FINANZAS.t_lineas_trat();
  r DETALLE_FACTURA%ROWTYPE;
BEGIN
  DBMS_OUTPUT.PUT_LINE('--- RT06 emitir factura ---');
  SELECT id_atencion INTO v_at FROM ATENCION WHERE ROWNUM=1;
  ln.EXTEND;
  r := ln(1);
  r.tipo_item := 'TRATAMIENTO'; r.concepto := 'Obturacion 36'; r.cantidad := 1; r.precio_unitario := 650;
  r.id_atencion := v_at; r.nro_trat := 1; r.id_producto := NULL;
  ln(1) := r;
  PKG_FACTURACION_FINANZAS.prc_emitir_factura(1, '2000001', 'Maria Condori', 'EFECTIVO', ln, 4, v_fac);
  DBMS_OUTPUT.PUT_LINE('Factura: '||v_fac);
  COMMIT;
  DBMS_OUTPUT.PUT_LINE('--- RT07 anular factura ---');
  PKG_FACTURACION_FINANZAS.prc_anular_factura(v_fac, 'Error de digitacion', 4);
  DBMS_OUTPUT.PUT_LINE('Factura anulada, stock e ingreso revertidos.');
  COMMIT;
END;
/

-- Verificacion de objetos (Seccion 8 del PDF)
SELECT object_name, object_type, status
  FROM user_objects
 WHERE object_name LIKE 'PKG_%' OR object_name LIKE 'TRG_%'
 ORDER BY object_name;

SELECT name, line, position, text FROM user_errors WHERE type IN ('PACKAGE','PACKAGE BODY','TRIGGER');
