-- =====================================================================
-- 00_create_clinica_user.sql — Crear esquema CLINICA en el PDB (Oracle 19c)
-- Corre como SYS en Docker (initdb) en CDB root: primero cambia al PDB,
-- luego crea el usuario local y le otorga privilegios en el PDB.
-- =====================================================================

ALTER SESSION SET CONTAINER = FREEPDB1;

DECLARE
  v_cnt PLS_INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_cnt FROM dba_users WHERE username = 'CLINICA';
  IF v_cnt = 0 THEN
    EXECUTE IMMEDIATE 'CREATE USER CLINICA IDENTIFIED BY CHANGE_ME_AppPwd1
      DEFAULT TABLESPACE USERS QUOTA UNLIMITED ON USERS';
    EXECUTE IMMEDIATE 'GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE SEQUENCE, CREATE PROCEDURE, CREATE TRIGGER, CREATE SYNONYM TO CLINICA';
    EXECUTE IMMEDIATE 'GRANT EXECUTE ON DBMS_CRYPTO TO CLINICA';
    EXECUTE IMMEDIATE 'GRANT EXECUTE ON DBMS_UTILITY TO CLINICA';
  END IF;
END;
/

ALTER SESSION SET CURRENT_SCHEMA = CLINICA;
