-- =====================================================================
-- 08_ejercicios_integradores.sql — 4 ejercicios (Oracle 19c) + solucion
-- Ejercicio 1: consulta odontopediatrica de menor con tutor (RN03).
-- Ejercicio 2: compra y alerta de vencimiento (RT04, RF19).
-- Ejercicio 3: facturacion mixta y anulacion auditada (RT06, RT07).
-- Ejercicio 4: reporte de utilidad por mes (vw_resumen_financiero).
-- =====================================================================

ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;


-- EJERCICIO 1: Registrar paciente menor sin tutor debe fallar (-20022 o -20030)
-- Descomenta para verificar:
-- DECLARE v_id NUMBER; v_exp VARCHAR2(30);
-- BEGIN
--   PKG_PACIENTES_CITAS.prc_registrar_paciente('2000009','Test','Menor', DATE '2017-01-01','M',NULL,NULL,NULL,NULL,'','Ninguna','O+',
--     v_id, v_exp);
-- EXCEPTION WHEN OTHERS THEN DBMS_OUTPUT.PUT_LINE(SQLERRM); ROLLBACK;
-- END;
-- /

-- EJERCICIO 2: Alertas de stock y vencimiento
SELECT * FROM vw_stock_vencimiento
 WHERE estado_vencimiento <> 'OK' OR estado_stock = 'STOCK_BAJO';

-- EJERCICIO 3: Ver facturas y su ingreso 1:1 (RN14)
SELECT f.numero_factura, f.estado, f.total, m.tipo, m.monto, m.estado AS mov_estado
  FROM FACTURA f LEFT JOIN MOVIMIENTO_FINANCIERO m ON m.id_factura=f.id_factura
 ORDER BY f.fecha_emision DESC;

-- EJERCICIO 4: Reporte financiero mensual (RF23)
SELECT * FROM vw_resumen_financiero ORDER BY mes;

-- Comprobacion de compilacion (Seccion 8)
SELECT COUNT(*) AS paquetes_validos FROM user_objects
 WHERE object_type LIKE 'PACKAGE%' AND status='VALID';
SELECT COUNT(*) AS errores_reales FROM user_errors WHERE type IN ('PACKAGE','PACKAGE BODY','TRIGGER');
