-- 10_rol_desarrollador.sql
-- Crea el rol DESARROLLADOR, su permiso de panel exclusivo y un usuario semilla 'dev'.
-- Idempotente: se puede ejecutar múltiples veces sin duplicar registros.
-- Credenciales de prueba: usuario = dev | contraseña = Dev12345!
ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;

DECLARE
    v_id_rol      NUMBER;
    v_id_permiso  NUMBER;
    v_id_personal NUMBER;
    v_id_usuario  NUMBER;
    v_n           NUMBER;
BEGIN
    -- 1. Rol DESARROLLADOR
    SELECT COUNT(*) INTO v_n FROM ROL WHERE nombre = 'DESARROLLADOR';
    IF v_n = 0 THEN
        SELECT NVL(MAX(id_rol), 0) + 1 INTO v_id_rol FROM ROL;
        INSERT INTO ROL (id_rol, nombre, descripcion)
        VALUES (v_id_rol, 'DESARROLLADOR', 'Inspección de esquema Oracle y consola SQL controlada');
    ELSE
        SELECT id_rol INTO v_id_rol FROM ROL WHERE nombre = 'DESARROLLADOR';
    END IF;

    -- 2. Permiso PANEL / DESARROLLADOR
    SELECT COUNT(*) INTO v_n FROM PERMISO WHERE modulo = 'PANEL' AND accion = 'DESARROLLADOR';
    IF v_n = 0 THEN
        SELECT NVL(MAX(id_permiso), 100) + 1 INTO v_id_permiso FROM PERMISO;
        INSERT INTO PERMISO (id_permiso, modulo, accion, descripcion)
        VALUES (v_id_permiso, 'PANEL', 'DESARROLLADOR', 'Panel de desarrollador: esquema ER y consola SQL');
    ELSE
        SELECT id_permiso INTO v_id_permiso FROM PERMISO WHERE modulo = 'PANEL' AND accion = 'DESARROLLADOR';
    END IF;

    -- 3. Asignar permiso únicamente a DESARROLLADOR (NO a ADMINISTRADOR)
    SELECT COUNT(*) INTO v_n
    FROM ROL_PERMISO
    WHERE id_rol = v_id_rol AND id_permiso = v_id_permiso;

    IF v_n = 0 THEN
        INSERT INTO ROL_PERMISO (id_rol, id_permiso)
        VALUES (v_id_rol, v_id_permiso);
    END IF;

    -- 4. Usuario semilla 'dev' (personal + usuario con hash)
    SELECT COUNT(*) INTO v_n FROM USUARIO WHERE nombre_usuario = 'dev';
    IF v_n = 0 THEN
        SELECT COUNT(*) INTO v_n FROM PERSONAL WHERE ci = '9999999';
        IF v_n = 0 THEN
            PKG_SEGURIDAD_RBAC.prc_registrar_personal(
                p_ci           => '9999999',
                p_nombres      => 'Desarrollador',
                p_apellidos    => 'Sistema',
                p_cargo        => 'ADMINISTRADOR',
                p_especialidad => NULL,
                p_matricula    => NULL,
                p_telefono     => '70000000',
                p_correo       => 'dev@albadental.bo',
                o_id_personal  => v_id_personal
            );
        ELSE
            SELECT id_personal INTO v_id_personal FROM PERSONAL WHERE ci = '9999999';
        END IF;

        PKG_SEGURIDAD_RBAC.prc_crear_usuario(
            p_id_personal    => v_id_personal,
            p_id_rol         => v_id_rol,
            p_username       => 'dev',
            p_password_plano => 'Dev12345!',
            o_id_usuario     => v_id_usuario
        );
    END IF;

    COMMIT;
END;
/
