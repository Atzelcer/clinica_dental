-- =====================================================================
-- 05_triggers.sql — Triggers estrategicos (Oracle 19c)
-- Reglas que el CHECK no puede cubrir (SYSDATE, borrado fisico, inmutabilidad).
-- =====================================================================

ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;

-- RN03: menor de 18 exige tutor (SYSDATE no permitido en CHECK -> ORA-02436)
CREATE OR REPLACE TRIGGER TRG_PACIENTE_VALIDAR_TUTOR
BEFORE INSERT OR UPDATE ON PACIENTE
FOR EACH ROW
BEGIN
    IF :NEW.fecha_nacimiento IS NOT NULL
       AND MONTHS_BETWEEN(SYSDATE, :NEW.fecha_nacimiento) / 12 < 18 THEN
        IF :NEW.tutor_nombre IS NULL OR :NEW.tutor_telefono IS NULL THEN
            RAISE_APPLICATION_ERROR(-20030, 'Menor de 18 anos requiere tutor (RN03).');
        END IF;
    END IF;
END;
/

-- RN08 / RNF10: prohibir borrado fisico del historial clinico
CREATE OR REPLACE TRIGGER TRG_PROTEGER_HISTORIAL
BEFORE DELETE ON ATENCION
FOR EACH ROW
BEGIN
    RAISE_APPLICATION_ERROR(-20038, 'No se borra el historico clinico (RN08). Use baja logica.');
END;
/

CREATE OR REPLACE TRIGGER TRG_PROTEGER_HISTORIAL2
BEFORE DELETE ON DETALLE_ODONTOGRAMA
FOR EACH ROW
BEGIN
    RAISE_APPLICATION_ERROR(-20038, 'No se borra el odontograma (RN08).');
END;
/

CREATE OR REPLACE TRIGGER TRG_PROTEGER_HISTORIAL3
BEFORE DELETE ON TRATAMIENTO_REALIZADO
FOR EACH ROW
BEGIN
    RAISE_APPLICATION_ERROR(-20038, 'No se borra el tratamiento realizado (RN08).');
END;
/

CREATE OR REPLACE TRIGGER TRG_PROTEGER_HISTORIAL4
BEFORE DELETE ON RECETA
FOR EACH ROW
BEGIN
    RAISE_APPLICATION_ERROR(-20038, 'No se borra la receta emitida (RN08, RN09).');
END;
/

CREATE OR REPLACE TRIGGER TRG_PROTEGER_HISTORIAL5
BEFORE DELETE ON CERTIFICADO
FOR EACH ROW
BEGIN
    RAISE_APPLICATION_ERROR(-20038, 'No se borra el certificado emitido (RN08, RN09).');
END;
/

-- RN12: factura anulada es inmutable
CREATE OR REPLACE TRIGGER TRG_FACTURA_INMUTABLE
BEFORE UPDATE OR DELETE ON FACTURA
FOR EACH ROW
BEGIN
    IF :OLD.estado = 'ANULADA' THEN
        RAISE_APPLICATION_ERROR(-20084, 'Factura anulada inmutable (RN12).');
    END IF;
    IF DELETING THEN
        RAISE_APPLICATION_ERROR(-20084, 'No se borra facturas; anular con motivo (RN12).');
    END IF;
END;
/

-- RN06 red de seguridad: solo odontologo registra atencion
CREATE OR REPLACE TRIGGER TRG_ATENCION_VALIDAR_ODONTOLOGO
BEFORE INSERT ON ATENCION
FOR EACH ROW
DECLARE
    v_odo NUMBER;
BEGIN
    PKG_SEGURIDAD_RBAC.prc_exigir_odontologo(:NEW.id_usuario, v_odo);
END;
/
