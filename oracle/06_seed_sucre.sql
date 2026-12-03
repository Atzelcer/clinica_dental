-- =====================================================================
-- 06_seed_sucre.sql — Datos de ejemplo realistas (Sucre, Bolivia) — 19c
-- Clave: contrasena inicial "Sillon123" (hash SHA-256 con sal=username).
-- Ejecutar despues de 01-05. Los IDs se insertan explicitos para pruebas.
-- =====================================================================

ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;

-- Clinica (identidad visual que luego manda en la UI y en documentos, RN17)
MERGE INTO CLINICA c USING (SELECT 1 AS id FROM dual) s ON (c.id_clinica=s.id)
WHEN MATCHED THEN UPDATE SET
  razon_social='Clinica Odontologica Alba Dental S.R.L.',
  nombre_comercial='Alba Dental',
  nit='1012345678',
  direccion='Av. Hernando Siles 320, Sucre, Bolivia',
  telefono='+591-4-64-12345',
  correo='contacto@albadental.bo',
  logotipo='/logo-clinica.webp',
  color_primario='#0D7A72',
  color_secundario='#F0FDFA',
  pie_documento='Alba Dental — Av. Hernando Siles 320, Sucre | Tel. (4) 64-12345 | contacto@albadental.bo'
WHEN NOT MATCHED THEN INSERT (id_clinica, razon_social, nombre_comercial, nit, direccion, telefono, correo, logotipo, color_primario, color_secundario, pie_documento)
VALUES (1,'Clinica Odontologica Alba Dental S.R.L.','Alba Dental','1012345678','Av. Hernando Siles 320, Sucre, Bolivia','+591-4-64-12345','contacto@albadental.bo','/logo-clinica.webp','#0D7A72','#F0FDFA','Alba Dental — Av. Hernando Siles 320, Sucre | Tel. (4) 64-12345 | contacto@albadental.bo');

-- Roles y permisos
MERGE INTO ROL r USING (SELECT 1 AS id FROM dual) s ON (r.id_rol=s.id)
WHEN NOT MATCHED THEN INSERT (id_rol, nombre, descripcion) VALUES (1,'ADMINISTRADOR','Acceso total');
MERGE INTO ROL r USING (SELECT 2 AS id FROM dual) s ON (r.id_rol=s.id)
WHEN NOT MATCHED THEN INSERT (id_rol, nombre, descripcion) VALUES (2,'ODONTOLOGO','Clinica');
MERGE INTO ROL r USING (SELECT 3 AS id FROM dual) s ON (r.id_rol=s.id)
WHEN NOT MATCHED THEN INSERT (id_rol, nombre, descripcion) VALUES (3,'RECEPCIONISTA','Agenda y pacientes');
MERGE INTO ROL r USING (SELECT 4 AS id FROM dual) s ON (r.id_rol=s.id)
WHEN NOT MATCHED THEN INSERT (id_rol, nombre, descripcion) VALUES (4,'CAJERO','Facturacion y finanzas');
MERGE INTO ROL r USING (SELECT 5 AS id FROM dual) s ON (r.id_rol=s.id)
WHEN NOT MATCHED THEN INSERT (id_rol, nombre, descripcion) VALUES (5,'FARMACEUTICO','Inventario');

MERGE INTO PERMISO p USING (SELECT 11 AS id, 'CITAS' AS m, 'CREATE' AS a FROM dual) s ON (p.id_permiso=s.id)
WHEN NOT MATCHED THEN INSERT (id_permiso, modulo, accion) VALUES (11,'CITAS','CREATE');
MERGE INTO PERMISO p USING (SELECT 21 AS id, 'FACTURAS' AS m, 'CREATE' AS a FROM dual) s ON (p.id_permiso=s.id)
WHEN NOT MATCHED THEN INSERT (id_permiso, modulo, accion) VALUES (21,'FACTURAS','CREATE');

-- Personal (4 odontologos + apoyo, segun dimensionamiento Seccion 7)
INSERT INTO PERSONAL VALUES (1,1,'1000001','Valeria','Rojas','ODONTOLOGO','Ortodoncia','MAT-12345','70001001','valeria@sonrisaviva.bo','ACTIVO');
INSERT INTO PERSONAL VALUES (2,1,'1000002','Diego','Torres','ODONTOLOGO','Endodoncia','MAT-12346','70001002','diego@sonrisaviva.bo','ACTIVO');
INSERT INTO PERSONAL VALUES (3,1,'1000003','Ana','Paredes','ODONTOLOGO','Odontopediatria','MAT-12347','70001003','ana@sonrisaviva.bo','ACTIVO');
INSERT INTO PERSONAL VALUES (4,1,'1000004','Miguel','Flores','ODONTOLOGO','Cirugia bucal','MAT-12348','70001004','miguel@sonrisaviva.bo','ACTIVO');
INSERT INTO PERSONAL VALUES (5,1,'1000005','Lucia','Quispe','RECEPCIONISTA',NULL,NULL,'70001005','recepcion@sonrisaviva.bo','ACTIVO');
INSERT INTO PERSONAL VALUES (6,1,'1000006','Jorge','Mamani','CAJERO',NULL,NULL,'70001006','caja@sonrisaviva.bo','ACTIVO');

-- Usuarios (password Sillon123) — hash SHA-256(username:password) via PL/SQL
DECLARE
  v_admin VARCHAR2(256); v_torres VARCHAR2(256); v_recepcion VARCHAR2(256); v_caja VARCHAR2(256);
  FUNCTION h(p_u VARCHAR2, p_p VARCHAR2) RETURN VARCHAR2 IS
  BEGIN RETURN RAWTOHEX(SYS.DBMS_CRYPTO.HASH(SYS.UTL_RAW.CAST_TO_RAW(p_u||':'||p_p), 8)); END;
BEGIN
  v_admin := h('admin','Sillon123'); v_torres := h('dr_torres','Sillon123');
  v_recepcion := h('recepcion','Sillon123'); v_caja := h('caja','Sillon123');
  INSERT INTO USUARIO VALUES (1,1,1,'admin', v_admin,'ACTIVO',0,SYSDATE);
  INSERT INTO USUARIO VALUES (2,2,2,'dr_torres', v_torres,'ACTIVO',0,SYSDATE);
  INSERT INTO USUARIO VALUES (3,5,3,'recepcion', v_recepcion,'ACTIVO',0,SYSDATE);
  INSERT INTO USUARIO VALUES (4,6,4,'caja', v_caja,'ACTIVO',0,SYSDATE);
END;
/

-- Pacientes de ejemplo (uno menor con tutor para probar RN03)
INSERT INTO PACIENTE (id_paciente, ci, nro_expediente, nombres, apellidos, fecha_nacimiento, sexo, telefono, tutor_nombre, tutor_telefono, antecedentes, alergias, grupo_sanguineo)
VALUES (1,'2000001','EXP-000001','Maria','Condori', DATE '1995-03-14','F','70010001', NULL, NULL, 'Apendicitis 2015','Penicilina','O+');
INSERT INTO PACIENTE (id_paciente, ci, nro_expediente, nombres, apellidos, fecha_nacimiento, sexo, telefono, tutor_nombre, tutor_telefono, tutor_parentesco, antecedentes, alergias, grupo_sanguineo)
VALUES (2,'2000002','EXP-000002','Bruno','Apaza', DATE '2016-07-02','M','70010002','Rosa Apaza','70020002','Madre','Asma leve','Latex','A-');

-- Catalogos
INSERT INTO TRATAMIENTO VALUES (1,'LIM-01','Limpieza Profilactica', 280, 'ACTIVO');
INSERT INTO TRATAMIENTO VALUES (2,'OBT-01','Obturacion Composite', 650, 'ACTIVO');
INSERT INTO TRATAMIENTO VALUES (3,'ORT-01','Ortodoncia fija (mes)', 1800, 'ACTIVO');
INSERT INTO PROVEEDOR VALUES (1,'Farmaceutica Sucre S.A.','1011112222','64-12346','ventas@farsucre.bo','Zona El Pasaje','ACTIVO');
INSERT INTO PRODUCTO VALUES (1,'MED-AMOX','Amoxicilina 500mg','Antibioticos', 85, 120, 30, DATE '2026-09-30','ACTIVO');
INSERT INTO PRODUCTO VALUES (2,'INS-FLUOR','Fluor gel 2%','Insumos', 45, 200, 50, DATE '2026-08-15','ACTIVO');

COMMIT;
INSERT INTO PRODUCTO VALUES (3,'MED-IBUPRO','Ibuprofeno 400mg','Analgésicos', 45, 150, 25, DATE '2027-05-31','ACTIVO');
INSERT INTO PRODUCTO VALUES (4,'MED-PARA','Paracetamol 500mg','Analgésicos', 35, 180, 25, DATE '2027-03-31','ACTIVO');
INSERT INTO PRODUCTO VALUES (5,'MED-CETI','Cetirizina 10mg','Antialérgicos', 40, 90, 20, DATE '2026-11-30','ACTIVO');
INSERT INTO PRODUCTO VALUES (6,'INS-ANES','Anestesia lidocaína 2%','Insumos', 120, 60, 10, DATE '2027-01-31','ACTIVO');
INSERT INTO PRODUCTO VALUES (7,'INS-COMP','Composite universal A2','Insumos', 220, 40, 8, DATE '2027-08-31','ACTIVO');
INSERT INTO PRODUCTO VALUES (8,'INS-CEMENT','Cemento dental','Insumos', 95, 55, 12, DATE '2027-02-28','ACTIVO');
INSERT INTO PRODUCTO VALUES (9,'MED-CLOR','Clorhexidina 0.12%','Antisépticos', 38, 110, 20, DATE '2026-12-31','ACTIVO');
INSERT INTO PRODUCTO VALUES (10,'MED-DICLO','Diclofenaco gel','Analgésicos', 48, 80, 20, DATE '2027-06-30','ACTIVO');
INSERT INTO PRODUCTO VALUES (11,'INS-GUAN','Guantes nitrilo (caja x50)','Insumos', 140, 100, 20, DATE '2028-01-31','ACTIVO');
INSERT INTO PRODUCTO VALUES (12,'INS-MASC','Barbijo quirúrgico','Insumos', 55, 200, 30, DATE '2028-06-30','ACTIVO');
