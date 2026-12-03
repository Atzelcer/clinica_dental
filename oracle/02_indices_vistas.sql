-- =====================================================================
-- 02_indices_vistas.sql — Indices y vistas (Oracle 19c)
-- Justificacion segun dimensionamiento (Tabla 3): DETALLE_ODONTOGRAMA
-- 110.400 filas y ATENCION 53,9 MB exigen indices por paciente/fecha.
-- =====================================================================

ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;

-- Seguracion (RN15, RNF02)
CREATE INDEX idx_usuario_rol ON USUARIO(id_rol);

-- Pacientes / citas (RNF09: agenda y busqueda < 2 s)
CREATE INDEX idx_paciente_apellidos ON PACIENTE(apellidos, nombres);
CREATE INDEX idx_cita_odontologo_inicio ON CITA(id_odontologo, fecha_hora_inicio);
CREATE INDEX idx_cita_paciente_fecha ON CITA(id_paciente, fecha_hora_inicio);
CREATE INDEX idx_cita_estado ON CITA(estado, fecha_hora_inicio);

-- Atenciones y odontogramas (tablas mas pesadas)
CREATE INDEX idx_atencion_fecha ON ATENCION(fecha_hora);
CREATE INDEX idx_odontograma_pieza ON DETALLE_ODONTOGRAMA(pieza_fdi, id_atencion);

-- Tratamientos pendientes de facturar (RN11, RT02/RT06)
CREATE INDEX idx_trat_real_pendiente ON TRATAMIENTO_REALIZADO(estado_facturacion, id_atencion);
CREATE INDEX idx_trat_real_tratamiento ON TRATAMIENTO_REALIZADO(id_tratamiento);

-- Farmacia (RF19 alertas, RN13)
CREATE INDEX idx_producto_vencimiento ON PRODUCTO(fecha_vencimiento, estado);
CREATE INDEX idx_producto_stock ON PRODUCTO(stock_actual, stock_minimo);
CREATE INDEX idx_movinv_producto_fecha ON MOVIMIENTO_INVENTARIO(id_producto, fecha_hora);
CREATE INDEX idx_movinv_proveedor ON MOVIMIENTO_INVENTARIO(id_proveedor);

-- Facturacion y finanzas (RF23/RF24 reportes)
CREATE INDEX idx_factura_paciente_fecha ON FACTURA(id_paciente, fecha_emision);
CREATE INDEX idx_factura_estado_fecha ON FACTURA(estado, fecha_emision);
CREATE INDEX idx_detfac_trat ON DETALLE_FACTURA(id_atencion, nro_trat);
CREATE INDEX idx_detfac_producto ON DETALLE_FACTURA(id_producto);
CREATE INDEX idx_movfin_fecha_tipo ON MOVIMIENTO_FINANCIERO(fecha, tipo);
-- idx_movfin_factura omitido: id_factura ya tiene UNIQUE (1:1) -> indice automatico

-- Documentos
CREATE INDEX idx_receta_atencion ON RECETA(id_atencion);
CREATE INDEX idx_certificado_atencion ON CERTIFICADO(id_atencion);
CREATE INDEX idx_det_receta_producto ON DETALLE_RECETA(id_producto);
CREATE INDEX idx_bitacora_fecha ON BITACORA_ERROR_SISTEMA(fecha_hora DESC);

-- Vistas para la capa web (solo lectura, sin logica duplicada)
CREATE OR REPLACE VIEW vw_agenda_diaria AS
SELECT c.id_cita, c.id_paciente, c.id_odontologo, c.fecha_hora_inicio,
       c.duracion_minutos, c.motivo, c.estado,
       p.nombres || ' ' || p.apellidos AS paciente,
       per.nombres || ' ' || per.apellidos AS odontologo,
       p.nro_expediente
  FROM CITA c
  JOIN PACIENTE p ON p.id_paciente = c.id_paciente
  JOIN PERSONAL per ON per.id_personal = c.id_odontologo;

CREATE OR REPLACE VIEW vw_historial_paciente AS
SELECT p.id_paciente, p.nombres, p.apellidos, p.nro_expediente,
       a.id_atencion, a.fecha_hora, a.diagnostico, c.id_cita
  FROM PACIENTE p
  LEFT JOIN CITA c ON c.id_paciente = p.id_paciente
  LEFT JOIN ATENCION a ON a.id_cita = c.id_cita;

CREATE OR REPLACE VIEW vw_stock_vencimiento AS
SELECT id_producto, codigo, nombre, stock_actual, stock_minimo, fecha_vencimiento,
       CASE WHEN fecha_vencimiento < SYSDATE THEN 'VENCIDO'
            WHEN fecha_vencimiento <= SYSDATE + 30 THEN 'VENCE_PRONTO'
            ELSE 'OK' END AS estado_vencimiento,
       CASE WHEN stock_actual <= stock_minimo THEN 'STOCK_BAJO' ELSE 'OK' END AS estado_stock
  FROM PRODUCTO;

CREATE OR REPLACE VIEW vw_resumen_financiero AS
SELECT TRUNC(fecha,'MM') AS mes,
       SUM(CASE WHEN tipo='INGRESO' THEN monto ELSE 0 END) AS ingresos,
       SUM(CASE WHEN tipo='EGRESO' THEN monto ELSE 0 END) AS egresos,
       SUM(CASE WHEN tipo='INGRESO' THEN monto ELSE -monto END) AS utilidad
  FROM MOVIMIENTO_FINANCIERO WHERE estado='VIGENTE'
 GROUP BY TRUNC(fecha,'MM');
