-- 09_paneles_acceso.sql
-- Permisos de PANEL por rol (se editan luego desde Administración en la web).
-- Idempotente: la web también siembra estos mismos valores la primera vez que se usa.
ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;

DECLARE
    TYPE t_par IS TABLE OF VARCHAR2(200);
    v_paneles t_par := t_par(
        'INICIO|Resumen general de la clínica',
        'RECEPCION|Citas del día, llegada de pacientes y atención al público',
        'AGENDA|Agenda multi-odontólogo y programación de citas',
        'PACIENTES|Expedientes y datos de pacientes',
        'ODONTOGRAMA|Atención clínica y odontograma FDI',
        'CAJA|Cobros, cierre de caja y resumen financiero',
        'FARMACIA|Inventario, compras y salidas',
        'FACTURACION|Emisión y anulación de facturas',
        'REPORTES|Reportes en Excel, PDF y Word',
        'PERSONAL|Gestión del personal de la clínica (solo administración)',
        'SEGURIDAD|Usuarios, roles y paneles (solo administración)');
    v_clave VARCHAR2(40);
    v_desc  VARCHAR2(200);
    v_n     NUMBER;

    FUNCTION por_defecto(p_rol VARCHAR2, p_clave VARCHAR2) RETURN BOOLEAN IS
    BEGIN
        RETURN CASE p_rol
            WHEN 'ADMINISTRADOR' THEN TRUE
            WHEN 'ODONTOLOGO'    THEN p_clave IN ('INICIO','AGENDA','PACIENTES','ODONTOGRAMA','REPORTES')
            WHEN 'RECEPCIONISTA' THEN p_clave IN ('RECEPCION','AGENDA','PACIENTES','REPORTES')
            WHEN 'CAJERO'        THEN p_clave IN ('CAJA','FACTURACION','REPORTES')
            WHEN 'FARMACEUTICO'  THEN p_clave IN ('INICIO','FARMACIA','REPORTES')
            ELSE FALSE END;
    END;
BEGIN
    FOR i IN 1 .. v_paneles.COUNT LOOP
        v_clave := SUBSTR(v_paneles(i), 1, INSTR(v_paneles(i), '|') - 1);
        v_desc  := SUBSTR(v_paneles(i), INSTR(v_paneles(i), '|') + 1);
        SELECT COUNT(*) INTO v_n FROM PERMISO WHERE modulo = 'PANEL' AND accion = v_clave;
        IF v_n = 0 THEN
            INSERT INTO PERMISO (id_permiso, modulo, accion, descripcion)
            SELECT NVL(MAX(id_permiso), 100) + 1, 'PANEL', v_clave, v_desc FROM PERMISO;
            FOR r IN (SELECT id_rol, nombre FROM ROL) LOOP
                IF por_defecto(r.nombre, v_clave) THEN
                    INSERT INTO ROL_PERMISO (id_rol, id_permiso)
                    SELECT r.id_rol, id_permiso FROM PERMISO WHERE modulo = 'PANEL' AND accion = v_clave;
                END IF;
            END LOOP;
        END IF;
    END LOOP;
    COMMIT;
END;
/
