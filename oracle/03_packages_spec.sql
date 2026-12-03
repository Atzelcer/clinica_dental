-- =====================================================================
-- 03_packages_spec.sql — Especificaciones (cabeceras) de los 7 paquetes
-- Oracle 19c · Todo en espanol · Numeracion de errores -20000 a -20089
-- Verificado: solo usa subtipos y colecciones compatibles 19c.
-- =====================================================================

ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;

-- Tipos para paso de detalles en bloque (PKG_ATENCION / DOCUMENTOS / FACTURACION)
CREATE OR REPLACE PACKAGE PKG_CORE_AUDITORIA AS
    -- Carga la identidad visual de la clinica (RN17) para documentos y UI
    FUNCTION fn_obtener_datos_clinica RETURN SYS_REFCURSOR;
    -- Registra error con transaccion autonoma (persiste pese a ROLLBACK)
    PROCEDURE prc_registrar_error_sl (p_modulo VARCHAR2, p_subprograma VARCHAR2,
        p_codigo_sql VARCHAR2, p_mensaje VARCHAR2, p_id_usuario NUMBER,
        p_contexto VARCHAR2 DEFAULT NULL);
    PROCEDURE prc_configurar_clinica (p_razon VARCHAR2, p_comercial VARCHAR2,
        p_nit VARCHAR2, p_direccion VARCHAR2, p_telefono VARCHAR2, p_correo VARCHAR2,
        p_logotipo VARCHAR2, p_color_pri VARCHAR2, p_color_sec VARCHAR2, p_pie VARCHAR2);
END PKG_CORE_AUDITORIA;
/

CREATE OR REPLACE PACKAGE PKG_SEGURIDAD_RBAC AS
    FUNCTION fn_hash(p_password_plano VARCHAR2, p_salt VARCHAR2) RETURN VARCHAR2;
    FUNCTION fn_autenticar (p_username VARCHAR2, p_password_plano VARCHAR2) RETURN NUMBER;
    FUNCTION fn_tiene_permiso (p_id_usuario NUMBER, p_modulo VARCHAR2, p_accion VARCHAR2) RETURN BOOLEAN;
    PROCEDURE prc_exigir_odontologo (p_id_usuario NUMBER, o_id_odontologo OUT NUMBER);
    PROCEDURE prc_registrar_personal (p_ci VARCHAR2, p_nombres VARCHAR2, p_apellidos VARCHAR2,
        p_cargo VARCHAR2, p_especialidad VARCHAR2, p_matricula VARCHAR2, p_telefono VARCHAR2, p_correo VARCHAR2,
        o_id_personal OUT NUMBER);
    PROCEDURE prc_crear_usuario (p_id_personal NUMBER, p_id_rol NUMBER,
        p_username VARCHAR2, p_password_plano VARCHAR2, o_id_usuario OUT NUMBER);
END PKG_SEGURIDAD_RBAC;
/

CREATE OR REPLACE PACKAGE PKG_PACIENTES_CITAS AS
    PROCEDURE prc_registrar_paciente (p_ci VARCHAR2, p_nombres VARCHAR2, p_apellidos VARCHAR2,
        p_fecha_nac DATE, p_sexo VARCHAR2, p_telefono VARCHAR2, p_tutor_nombre VARCHAR2,
        p_tutor_telefono VARCHAR2, p_tutor_parentesco VARCHAR2, p_antecedentes VARCHAR2,
        p_alergias VARCHAR2, p_grupo VARCHAR2, o_id_paciente OUT NUMBER, o_nro_exp OUT VARCHAR2);
    PROCEDURE prc_programar_cita (p_id_paciente NUMBER, p_id_odontologo NUMBER,
        p_inicio TIMESTAMP, p_duracion NUMBER, p_motivo VARCHAR2, p_id_usuario NUMBER, o_id_cita OUT NUMBER);
    PROCEDURE prc_cambiar_estado_cita (p_id_cita NUMBER, p_nuevo_estado VARCHAR2, p_id_usuario NUMBER);
    FUNCTION fn_agenda_odontologo (p_id_odontologo NUMBER, p_desde TIMESTAMP, p_hasta TIMESTAMP) RETURN SYS_REFCURSOR;
END PKG_PACIENTES_CITAS;
/

CREATE OR REPLACE PACKAGE PKG_ATENCION_CLINICA AS
    TYPE t_odontograma IS TABLE OF DETALLE_ODONTOGRAMA%ROWTYPE;
    TYPE t_tratamientos IS TABLE OF TRATAMIENTO_REALIZADO%ROWTYPE;
    PROCEDURE prc_abrir_atencion_completa (p_id_cita NUMBER, p_motivo VARCHAR2, p_diagnostico VARCHAR2,
        p_obs VARCHAR2, p_odontograma t_odontograma, p_tratamientos t_tratamientos,
        p_id_usuario NUMBER, o_id_atencion OUT NUMBER);
    PROCEDURE prc_agregar_hallazgo_fdi (p_id_atencion NUMBER, p_pieza NUMBER, p_superficie VARCHAR2, p_hallazgo VARCHAR2);
    PROCEDURE prc_aplicar_tratamiento (p_id_atencion NUMBER, p_id_trat NUMBER, p_pieza NUMBER, o_nro_linea OUT NUMBER);
    FUNCTION fn_evolucion_odontograma (p_id_paciente NUMBER) RETURN SYS_REFCURSOR;
END PKG_ATENCION_CLINICA;
/

CREATE OR REPLACE PACKAGE PKG_DOCUMENTOS_CLINICOS AS
    TYPE t_items_receta IS TABLE OF DETALLE_RECETA%ROWTYPE;
    PROCEDURE prc_emitir_receta (p_id_atencion NUMBER, p_indicaciones VARCHAR2,
        p_items t_items_receta, p_id_usuario NUMBER, o_id_receta OUT NUMBER);
    PROCEDURE prc_emitir_certificado (p_id_atencion NUMBER, p_tipo VARCHAR2, p_dias NUMBER,
        p_contenido VARCHAR2, p_id_usuario NUMBER, o_id_cert OUT NUMBER);
    FUNCTION fn_imprimir_documento (p_tipo VARCHAR2, p_id NUMBER) RETURN SYS_REFCURSOR;
END PKG_DOCUMENTOS_CLINICOS;
/

CREATE OR REPLACE PACKAGE PKG_FARMACIA_INVENTARIO AS
    PROCEDURE prc_registrar_entrada_compra (p_id_producto NUMBER, p_id_proveedor NUMBER,
        p_cantidad NUMBER, p_costo_unit NUMBER, p_nueva_venc DATE, p_id_usuario NUMBER);
    PROCEDURE prc_registrar_salida (p_id_producto NUMBER, p_cantidad NUMBER,
        p_motivo VARCHAR2, p_id_usuario NUMBER);
    FUNCTION fn_alertas_stock (p_dias NUMBER DEFAULT 30) RETURN SYS_REFCURSOR;
END PKG_FARMACIA_INVENTARIO;
/

CREATE OR REPLACE PACKAGE PKG_FACTURACION_FINANZAS AS
    TYPE t_lineas_trat IS TABLE OF DETALLE_FACTURA%ROWTYPE;
    PROCEDURE prc_emitir_factura (p_id_paciente NUMBER, p_nit_ci VARCHAR2, p_razon VARCHAR2,
        p_metodo VARCHAR2, p_lineas t_lineas_trat, p_id_usuario NUMBER, o_id_factura OUT NUMBER);
    PROCEDURE prc_anular_factura (p_id_factura NUMBER, p_motivo VARCHAR2, p_id_usuario NUMBER);
    PROCEDURE prc_registrar_egreso (p_categoria VARCHAR2, p_monto NUMBER, p_descripcion VARCHAR2, p_id_usuario NUMBER);
    FUNCTION fn_reporte_financiero (p_desde DATE, p_hasta DATE) RETURN SYS_REFCURSOR;
END PKG_FACTURACION_FINANZAS;
/
