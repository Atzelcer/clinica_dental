-- =====================================================================
-- 01_ddl_estructura.sql — Estructura de datos (Oracle Database 19c)
-- Sistema Integral de Clinica Dental - SIS306
-- 21 tablas del Modelo Relacional (Fase 3) + BITACORA_ERROR_SISTEMA.
-- Todo compatible con Oracle 19c (sin features 23ai).
-- Ejecutar como usuario CLINICA (creado por APP_USER en Docker).
-- =====================================================================

-- En Docker los scripts corren como SYS: fijar esquema para que los objetos
-- queden en CLINICA y asi triggers/paquetes no fallen con ORA-04089/OA-00942.
ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = CLINICA;

-- Secuencias para numeracion correlativa (RN09) y PKs
CREATE SEQUENCE seq_paciente            START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_cita                START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_atencion            START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_receta              START WITH 1001 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_certificado         START WITH 5001 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_factura             START WITH 2001 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_mov_inventario      START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_mov_financiero      START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_error_sistema       START WITH 1 INCREMENT BY 1 NOCACHE;

-- 1) CLINICA (configuracion + identidad visual, RN17)
CREATE TABLE CLINICA (
    id_clinica NUMBER(10) PRIMARY KEY,
    razon_social VARCHAR2(120) NOT NULL,
    nombre_comercial VARCHAR2(120) NOT NULL,
    nit VARCHAR2(20) NOT NULL CONSTRAINT uk_clinica_nit UNIQUE,
    direccion VARCHAR2(200),
    telefono VARCHAR2(30),
    correo VARCHAR2(120),
    logotipo VARCHAR2(400),              -- ruta o URL
    color_primario VARCHAR2(7) DEFAULT '#0F766E' NOT NULL,
    color_secundario VARCHAR2(7) DEFAULT '#FFFFFF' NOT NULL,
    pie_documento VARCHAR2(500),
    estado VARCHAR2(20) DEFAULT 'ACTIVA' NOT NULL
        CONSTRAINT clinica_estado_ck CHECK (estado IN ('ACTIVA','INACTIVA'))
);

-- 2) PERSONAL
CREATE TABLE PERSONAL (
    id_personal NUMBER(10) PRIMARY KEY,
    id_clinica NUMBER(10) DEFAULT 1 NOT NULL,
    ci VARCHAR2(20) NOT NULL CONSTRAINT uk_personal_ci UNIQUE,
    nombres VARCHAR2(80) NOT NULL,
    apellidos VARCHAR2(80) NOT NULL,
    cargo VARCHAR2(40) NOT NULL
        CONSTRAINT personal_cargo_ck CHECK (cargo IN ('ODONTOLOGO','ASISTENTE','RECEPCIONISTA','CAJERO','FARMACEUTICO','ADMINISTRADOR')),
    especialidad VARCHAR2(80),
    matricula_profesional VARCHAR2(30),
    telefono VARCHAR2(30),
    correo VARCHAR2(120),
    estado VARCHAR2(20) DEFAULT 'ACTIVO' NOT NULL
        CONSTRAINT personal_estado_ck CHECK (estado IN ('ACTIVO','INACTIVO')),
    CONSTRAINT fk_personal_clinica FOREIGN KEY (id_clinica) REFERENCES CLINICA(id_clinica)
);

-- 3) ROL / 4) PERMISO / 5) ROL_PERMISO (RBAC, RN15)
CREATE TABLE ROL (
    id_rol NUMBER(10) PRIMARY KEY,
    nombre VARCHAR2(60) NOT NULL CONSTRAINT uk_rol_nombre UNIQUE,
    descripcion VARCHAR2(300),
    estado VARCHAR2(20) DEFAULT 'ACTIVO' NOT NULL
        CONSTRAINT rol_estado_ck CHECK (estado IN ('ACTIVO','INACTIVO'))
);
CREATE TABLE PERMISO (
    id_permiso NUMBER(10) PRIMARY KEY,
    modulo VARCHAR2(60) NOT NULL,
    accion VARCHAR2(40) NOT NULL,
    descripcion VARCHAR2(300),
    CONSTRAINT uk_permiso_modulo_accion UNIQUE (modulo, accion)
);
CREATE TABLE ROL_PERMISO (
    id_rol NUMBER(10) NOT NULL,
    id_permiso NUMBER(10) NOT NULL,
    CONSTRAINT pk_rol_permiso PRIMARY KEY (id_rol, id_permiso),
    CONSTRAINT fk_rolperm_rol FOREIGN KEY (id_rol) REFERENCES ROL(id_rol),
    CONSTRAINT fk_rolperm_permiso FOREIGN KEY (id_permiso) REFERENCES PERMISO(id_permiso)
);

-- 6) USUARIO (1:1 con PERSONAL, N:1 con ROL)
CREATE TABLE USUARIO (
    id_usuario NUMBER(10) PRIMARY KEY,
    id_personal NUMBER(10) NOT NULL CONSTRAINT uk_usuario_personal UNIQUE,
    id_rol NUMBER(10) NOT NULL,
    nombre_usuario VARCHAR2(80) NOT NULL CONSTRAINT uk_usuario_username UNIQUE,
    password_hash VARCHAR2(256) NOT NULL,   -- SHA-256 con sal (RNF01)
    estado VARCHAR2(20) DEFAULT 'ACTIVO' NOT NULL
        CONSTRAINT usuario_estado_ck CHECK (estado IN ('ACTIVO','BLOQUEADO','INACTIVO')),
    intentos_fallidos NUMBER(3) DEFAULT 0 NOT NULL
        CONSTRAINT usuario_intentos_ck CHECK (intentos_fallidos BETWEEN 0 AND 99),
    fecha_alta DATE DEFAULT SYSDATE NOT NULL,
    CONSTRAINT fk_usuario_personal FOREIGN KEY (id_personal) REFERENCES PERSONAL(id_personal),
    CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol) REFERENCES ROL(id_rol)
);

-- 7) PACIENTE (RN01, RN02, RN03; alergias multivaluadas como texto)
CREATE TABLE PACIENTE (
    id_paciente NUMBER(10) PRIMARY KEY,
    ci VARCHAR2(20) NOT NULL CONSTRAINT uk_paciente_ci UNIQUE,
    nro_expediente VARCHAR2(30) NOT NULL CONSTRAINT uk_paciente_expediente UNIQUE,
    nombres VARCHAR2(80) NOT NULL,
    apellidos VARCHAR2(80) NOT NULL,
    fecha_nacimiento DATE,
    sexo VARCHAR2(1) CONSTRAINT paciente_sexo_ck CHECK (sexo IN ('M','F')),
    telefono VARCHAR2(30),
    correo VARCHAR2(120),
    direccion VARCHAR2(200),
    tutor_nombre VARCHAR2(120),
    tutor_telefono VARCHAR2(30),
    tutor_parentesco VARCHAR2(60),
    fecha_apertura DATE DEFAULT SYSDATE,
    antecedentes VARCHAR2(2000),
    alergias VARCHAR2(1000),            -- lista separada por coma
    grupo_sanguineo VARCHAR2(10),
    estado VARCHAR2(20) DEFAULT 'ACTIVO' NOT NULL
        CONSTRAINT paciente_estado_ck CHECK (estado IN ('ACTIVO','INACTIVO'))
);

-- 8) CITA (RN04, RD01)
CREATE TABLE CITA (
    id_cita NUMBER(10) PRIMARY KEY,
    id_paciente NUMBER(10) NOT NULL,
    id_odontologo NUMBER(10) NOT NULL,
    id_usuario NUMBER(10) NOT NULL,
    fecha_hora_inicio TIMESTAMP NOT NULL,
    duracion_minutos NUMBER(4) DEFAULT 40 NOT NULL
        CONSTRAINT cita_duracion_ck CHECK (duracion_minutos > 0 AND duracion_minutos <= 480),
    motivo VARCHAR2(500),
    estado VARCHAR2(25) DEFAULT 'PROGRAMADA' NOT NULL
        CONSTRAINT cita_estado_ck CHECK (estado IN ('PROGRAMADA','CONFIRMADA','EN_ATENCION','ATENDIDA','CANCELADA','NO_ASISTIO')),
    CONSTRAINT fk_cita_paciente FOREIGN KEY (id_paciente) REFERENCES PACIENTE(id_paciente),
    CONSTRAINT fk_cita_odontologo FOREIGN KEY (id_odontologo) REFERENCES PERSONAL(id_personal),
    CONSTRAINT fk_cita_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario)
);

-- 9) ATENCION (1:1 con CITA, RN05)
CREATE TABLE ATENCION (
    id_atencion NUMBER(10) PRIMARY KEY,
    id_cita NUMBER(10) NOT NULL CONSTRAINT uk_atencion_cita UNIQUE,
    id_usuario NUMBER(10) NOT NULL,
    fecha_hora TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    motivo_consulta VARCHAR2(800),
    diagnostico VARCHAR2(2000),
    observaciones VARCHAR2(2000),
    estado VARCHAR2(25) DEFAULT 'REGISTRADA' NOT NULL
        CONSTRAINT atencion_estado_ck CHECK (estado IN ('REGISTRADA','CERRADA')),
    CONSTRAINT fk_atencion_cita FOREIGN KEY (id_cita) REFERENCES CITA(id_cita),
    CONSTRAINT fk_atencion_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario)
);

-- 10) DETALLE_ODONTOGRAMA (debil, RN07 FDI exacto + superficies)
CREATE TABLE DETALLE_ODONTOGRAMA (
    id_atencion NUMBER(10) NOT NULL,
    nro_linea NUMBER(6) NOT NULL,
    pieza_fdi NUMBER(3) NOT NULL CONSTRAINT odontograma_fdi_ck CHECK (
        (pieza_fdi BETWEEN 11 AND 18) OR (pieza_fdi BETWEEN 21 AND 28)
        OR (pieza_fdi BETWEEN 31 AND 38) OR (pieza_fdi BETWEEN 41 AND 48)
        OR (pieza_fdi BETWEEN 51 AND 55) OR (pieza_fdi BETWEEN 61 AND 65)
        OR (pieza_fdi BETWEEN 71 AND 75) OR (pieza_fdi BETWEEN 81 AND 85)
    ),
    superficie VARCHAR2(2) NOT NULL
        CONSTRAINT odontograma_superficie_ck CHECK (superficie IN ('V','L','P','M','D','O','I')),
    hallazgo VARCHAR2(120) NOT NULL,   -- caries, fractura, corona, sana, ausente...
    CONSTRAINT pk_odontograma PRIMARY KEY (id_atencion, nro_linea),
    CONSTRAINT fk_odontograma_atencion FOREIGN KEY (id_atencion) REFERENCES ATENCION(id_atencion) ON DELETE CASCADE
);

-- 11) TRATAMIENTO (catalogo)
CREATE TABLE TRATAMIENTO (
    id_tratamiento NUMBER(10) PRIMARY KEY,
    codigo VARCHAR2(20) NOT NULL CONSTRAINT uk_tratamiento_codigo UNIQUE,
    nombre VARCHAR2(120) NOT NULL,
    precio_vigente NUMBER(12,2) NOT NULL CONSTRAINT trat_precio_ck CHECK (precio_vigente >= 0),
    estado VARCHAR2(20) DEFAULT 'ACTIVO' NOT NULL
        CONSTRAINT trat_estado_ck CHECK (estado IN ('ACTIVO','INACTIVO'))
);

-- 12) TRATAMIENTO_REALIZADO (debil, RN10 copia precio, RN11 estado)
CREATE TABLE TRATAMIENTO_REALIZADO (
    id_atencion NUMBER(10) NOT NULL,
    nro_linea NUMBER(6) NOT NULL,
    id_tratamiento NUMBER(10) NOT NULL,
    pieza_fdi NUMBER(3) CONSTRAINT tratreal_fdi_ck CHECK (
        pieza_fdi IS NULL OR (
            (pieza_fdi BETWEEN 11 AND 18) OR (pieza_fdi BETWEEN 21 AND 28)
            OR (pieza_fdi BETWEEN 31 AND 38) OR (pieza_fdi BETWEEN 41 AND 48)
            OR (pieza_fdi BETWEEN 51 AND 55) OR (pieza_fdi BETWEEN 61 AND 65)
            OR (pieza_fdi BETWEEN 71 AND 75) OR (pieza_fdi BETWEEN 81 AND 85)
        )
    ),
    precio_aplicado NUMBER(12,2) NOT NULL CONSTRAINT tratreal_precio_ck CHECK (precio_aplicado >= 0),
    estado_facturacion VARCHAR2(20) DEFAULT 'PENDIENTE' NOT NULL
        CONSTRAINT tratreal_estado_ck CHECK (estado_facturacion IN ('PENDIENTE','FACTURADO')),
    CONSTRAINT pk_trat_realizado PRIMARY KEY (id_atencion, nro_linea),
    CONSTRAINT fk_tratreal_atencion FOREIGN KEY (id_atencion) REFERENCES ATENCION(id_atencion) ON DELETE CASCADE,
    CONSTRAINT fk_tratreal_trat FOREIGN KEY (id_tratamiento) REFERENCES TRATAMIENTO(id_tratamiento)
);

-- 15) PRODUCTO / 16) PROVEEDOR / 17) MOVIMIENTO_INVENTARIO (RN13, RT04, RT05)
CREATE TABLE PRODUCTO (
    id_producto NUMBER(10) PRIMARY KEY,
    codigo VARCHAR2(30) NOT NULL CONSTRAINT uk_producto_codigo UNIQUE,
    nombre VARCHAR2(150) NOT NULL,
    categoria VARCHAR2(60),
    precio NUMBER(12,2) NOT NULL CONSTRAINT producto_precio_ck CHECK (precio >= 0),
    stock_actual NUMBER(10,2) DEFAULT 0 NOT NULL CONSTRAINT producto_stock_ck CHECK (stock_actual >= 0),
    stock_minimo NUMBER(10,2) DEFAULT 0 NOT NULL CONSTRAINT producto_minimo_ck CHECK (stock_minimo >= 0),
    fecha_vencimiento DATE,
    estado VARCHAR2(20) DEFAULT 'ACTIVO' NOT NULL
        CONSTRAINT producto_estado_ck CHECK (estado IN ('ACTIVO','INACTIVO'))
);
CREATE TABLE PROVEEDOR (
    id_proveedor NUMBER(10) PRIMARY KEY,
    razon_social VARCHAR2(120) NOT NULL,
    nit VARCHAR2(20) NOT NULL CONSTRAINT uk_proveedor_nit UNIQUE,
    telefono VARCHAR2(30),
    correo VARCHAR2(120),
    direccion VARCHAR2(200),
    estado VARCHAR2(20) DEFAULT 'ACTIVO' NOT NULL
        CONSTRAINT prov_estado_ck CHECK (estado IN ('ACTIVO','INACTIVO'))
);
CREATE TABLE MOVIMIENTO_INVENTARIO (
    id_movimiento NUMBER(10) PRIMARY KEY,
    id_producto NUMBER(10) NOT NULL,
    id_proveedor NUMBER(10),
    id_usuario NUMBER(10) NOT NULL,
    tipo VARCHAR2(15) NOT NULL CONSTRAINT movinv_tipo_ck CHECK (tipo IN ('ENTRADA','SALIDA')),
    cantidad NUMBER(10,2) NOT NULL CONSTRAINT movinv_cantidad_ck CHECK (cantidad > 0),
    costo_unitario NUMBER(12,2) CONSTRAINT movinv_costo_ck CHECK (costo_unitario IS NULL OR costo_unitario >= 0),
    fecha_hora TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    motivo VARCHAR2(120) NOT NULL
        CONSTRAINT movinv_motivo_ck CHECK (motivo IN ('COMPRA','VENTA','USO_CONSULTORIO','BAJA_VENCIMIENTO','AJUSTE','DEVOLUCION')),
    -- RT04: toda COMPRA necesita costo para generar el egreso financiero
    CONSTRAINT movinv_compra_costo_ck CHECK (motivo <> 'COMPRA' OR costo_unitario IS NOT NULL),
    CONSTRAINT fk_movinv_producto FOREIGN KEY (id_producto) REFERENCES PRODUCTO(id_producto),
    CONSTRAINT fk_movinv_proveedor FOREIGN KEY (id_proveedor) REFERENCES PROVEEDOR(id_proveedor),
    CONSTRAINT fk_movinv_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario)
);

-- 13) RECETA (RN09) / 14) DETALLE_RECETA
CREATE TABLE RECETA (
    id_receta NUMBER(10) PRIMARY KEY,
    numero_receta VARCHAR2(20) NOT NULL CONSTRAINT uk_receta_numero UNIQUE,
    id_atencion NUMBER(10) NOT NULL,
    id_usuario NUMBER(10) NOT NULL,
    fecha_emision DATE DEFAULT SYSDATE NOT NULL,
    indicaciones VARCHAR2(2000),
    -- Control de dispensa en farmacia
    estado VARCHAR2(20) DEFAULT 'EMITIDA' NOT NULL
        CONSTRAINT receta_estado_ck CHECK (estado IN ('EMITIDA','ENTREGADA','ANULADA')),
    fecha_dispensacion DATE,
    id_usuario_dispensacion NUMBER(10),
    CONSTRAINT fk_receta_atencion FOREIGN KEY (id_atencion) REFERENCES ATENCION(id_atencion),
    CONSTRAINT fk_receta_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario),
    CONSTRAINT fk_receta_usudisp FOREIGN KEY (id_usuario_dispensacion) REFERENCES USUARIO(id_usuario)
);
CREATE TABLE DETALLE_RECETA (
    id_receta NUMBER(10) NOT NULL,
    nro_linea NUMBER(6) NOT NULL,
    id_producto NUMBER(10) NOT NULL,
    dosis VARCHAR2(120) NOT NULL,
    frecuencia VARCHAR2(120) NOT NULL,
    duracion VARCHAR2(120),
    CONSTRAINT pk_detalle_receta PRIMARY KEY (id_receta, nro_linea),
    CONSTRAINT fk_detreceta_receta FOREIGN KEY (id_receta) REFERENCES RECETA(id_receta) ON DELETE CASCADE,
    CONSTRAINT fk_detreceta_producto FOREIGN KEY (id_producto) REFERENCES PRODUCTO(id_producto)
);

-- 18) CERTIFICADO
CREATE TABLE CERTIFICADO (
    id_certificado NUMBER(10) PRIMARY KEY,
    numero_certificado VARCHAR2(20) NOT NULL CONSTRAINT uk_certificado_numero UNIQUE,
    id_atencion NUMBER(10) NOT NULL,
    id_usuario NUMBER(10) NOT NULL,
    tipo VARCHAR2(30) NOT NULL
        CONSTRAINT cert_tipo_ck CHECK (tipo IN ('SALUD_BUCAL','REPOSO','ASISTENCIA')),
    dias_reposo NUMBER(4) CONSTRAINT cert_dias_ck CHECK (dias_reposo IS NULL OR dias_reposo >= 0),
    fecha_emision DATE DEFAULT SYSDATE NOT NULL,
    contenido VARCHAR2(2000),
    CONSTRAINT fk_cert_atencion FOREIGN KEY (id_atencion) REFERENCES ATENCION(id_atencion),
    CONSTRAINT fk_cert_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario)
);

-- 19) FACTURA / 20) DETALLE_FACTURA
CREATE TABLE FACTURA (
    id_factura NUMBER(10) PRIMARY KEY,
    numero_factura VARCHAR2(20) NOT NULL CONSTRAINT uk_factura_numero UNIQUE,
    id_paciente NUMBER(10) NOT NULL,
    id_usuario NUMBER(10) NOT NULL,
    id_usuario_anulacion NUMBER(10),
    fecha_emision DATE DEFAULT SYSDATE NOT NULL,
    nit_ci_cliente VARCHAR2(20) NOT NULL,
    razon_social_cliente VARCHAR2(150) NOT NULL,
    total NUMBER(12,2) NOT NULL CONSTRAINT factura_total_ck CHECK (total >= 0),
    metodo_pago VARCHAR2(40) NOT NULL
        CONSTRAINT factura_pago_ck CHECK (metodo_pago IN ('EFECTIVO','TARJETA','TRANSFERENCIA','QR')),
    estado VARCHAR2(20) DEFAULT 'VIGENTE' NOT NULL
        CONSTRAINT factura_estado_ck CHECK (estado IN ('VIGENTE','ANULADA')),
    cuf VARCHAR2(60) CONSTRAINT uk_factura_cuf UNIQUE,
    motivo_anulacion VARCHAR2(500),
    fecha_anulacion DATE,
    CONSTRAINT fk_factura_paciente FOREIGN KEY (id_paciente) REFERENCES PACIENTE(id_paciente),
    CONSTRAINT fk_factura_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario),
    CONSTRAINT fk_factura_anulacion FOREIGN KEY (id_usuario_anulacion) REFERENCES USUARIO(id_usuario)
);
CREATE TABLE DETALLE_FACTURA (
    id_factura NUMBER(10) NOT NULL,
    nro_linea NUMBER(6) NOT NULL,
    id_atencion NUMBER(10),
    nro_trat NUMBER(6),
    id_producto NUMBER(10),
    tipo_item VARCHAR2(15) NOT NULL CONSTRAINT detfac_tipo_ck CHECK (tipo_item IN ('TRATAMIENTO','PRODUCTO')),
    concepto VARCHAR2(200) NOT NULL,
    cantidad NUMBER(10,2) NOT NULL CONSTRAINT detfac_cantidad_ck CHECK (cantidad > 0),
    precio_unitario NUMBER(12,2) NOT NULL CONSTRAINT detfac_precio_ck CHECK (precio_unitario >= 0),
    subtotal NUMBER(12,2) NOT NULL CONSTRAINT detfac_subtotal_ck CHECK (subtotal >= 0),
    CONSTRAINT pk_detalle_factura PRIMARY KEY (id_factura, nro_linea),
    CONSTRAINT fk_detfac_factura FOREIGN KEY (id_factura) REFERENCES FACTURA(id_factura) ON DELETE CASCADE,
    CONSTRAINT fk_detfac_trat FOREIGN KEY (id_atencion, nro_trat) REFERENCES TRATAMIENTO_REALIZADO(id_atencion, nro_linea),
    CONSTRAINT fk_detfac_producto FOREIGN KEY (id_producto) REFERENCES PRODUCTO(id_producto),
    -- Arco exclusivo XOR: cobra tratamiento O vende producto, nunca ambos ni ninguno
    CONSTRAINT detfac_xor_ck CHECK (
        (tipo_item = 'TRATAMIENTO' AND id_atencion IS NOT NULL AND nro_trat IS NOT NULL AND id_producto IS NULL)
        OR
        (tipo_item = 'PRODUCTO' AND id_producto IS NOT NULL AND id_atencion IS NULL AND nro_trat IS NULL)
    )
);

-- 21) MOVIMIENTO_FINANCIERO (RN14: 1:1 con FACTURA vigente)
CREATE TABLE MOVIMIENTO_FINANCIERO (
    id_movimiento NUMBER(10) PRIMARY KEY,
    id_factura NUMBER(10) CONSTRAINT uk_movfin_factura UNIQUE,
    id_usuario NUMBER(10) NOT NULL,
    tipo VARCHAR2(15) NOT NULL CONSTRAINT movfin_tipo_ck CHECK (tipo IN ('INGRESO','EGRESO')),
    categoria VARCHAR2(80) NOT NULL,
    fecha DATE DEFAULT SYSDATE NOT NULL,
    monto NUMBER(12,2) NOT NULL CONSTRAINT movfin_monto_ck CHECK (monto > 0),
    descripcion VARCHAR2(500),
    estado VARCHAR2(20) DEFAULT 'VIGENTE' NOT NULL
        CONSTRAINT movfin_estado_ck CHECK (estado IN ('VIGENTE','ANULADO')),
    CONSTRAINT fk_movfin_factura FOREIGN KEY (id_factura) REFERENCES FACTURA(id_factura),
    CONSTRAINT fk_movfin_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario)
);

-- Transversal: bitacora de errores del sistema (con transaccion autonoma)
CREATE TABLE BITACORA_ERROR_SISTEMA (
    id_error NUMBER(10) PRIMARY KEY,
    fecha_hora TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    id_usuario NUMBER(10),
    modulo VARCHAR2(60) NOT NULL,
    subprograma VARCHAR2(120),
    codigo_sql VARCHAR2(30),
    mensaje VARCHAR2(2000),
    backtrace VARCHAR2(4000),
    contexto VARCHAR2(2000)
);
