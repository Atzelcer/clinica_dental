# Informe de Implementación en Oracle Database — Clínica Dental (SIS306)

Documento de respuesta integral a los 11 puntos de **REQUERIMIENTOS PARA LA IMPLEMENTACION DEL PROYECTO**, contrastado y verificado contra el esquema desplegado en Oracle Database (`oracle/*.sql`).

---

## 1. Reglas de diseño aplicadas

El sistema implementa una arquitectura modular en Oracle Database 19c (compatible en contenedor local `gvenzl/oracle-free:23.26.3`) siguiendo principios de separación de responsabilidades, integridad referencial estricta y atomicidad transaccional:

- **Integridad de datos en el motor**: restricciones `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE` y `CHECK` directamente en DDL (`oracle/01_ddl_estructura.sql`), evitando que la capa web pueda insertar estados inválidos.
- **Inmutabilidad y eliminación lógica**: los registros clínicos (`ATENCION`, `DETALLE_ODONTOGRAMA`, `TRATAMIENTO_REALIZADO`, `RECETA`, `CERTIFICADO`) y financieros (`FACTURA`) están protegidos por triggers que impiden `DELETE` físicos o alteraciones indebidas (`TRG_PROTEGER_HISTORIAL*`, `TRG_FACTURA_INMUTABLE`).
- **Valores históricos congelados**: en `DETALLE_FACTURA` y `DETALLE_RECETA` se almacena el precio/dosis vigente al momento de la operación para que cambios posteriores en el catálogo no alteren documentos ya emitidos.
- **Lógica de negocio encapsulada en paquetes PL/SQL**: las operaciones críticas (`RT01`–`RT07`) se ejecutan dentro de procedimientos transaccionales con validación previa y manejo centralizado de excepciones.

---

## 2. Escenario funcional del módulo: operación y funcionalidad

El sistema cubre el ciclo operativo completo de una clínica dental:

1. **Seguridad y RBAC**: inicio de sesión, bloqueo por intentos fallidos y asignación de permisos granulares por rol y panel (`ADMINISTRADOR`, `ODONTOLOGO`, `RECEPCIONISTA`, `CAJERO`, `FARMACEUTICO`).
2. **Pacientes y Agenda (`RT01`)**: registro de expedientes (con validación obligatoria de tutor para menores de 18 años) y programación de citas sin solapamiento horario por odontólogo.
3. **Atención Clínica y Odontograma FDI (`RT02`, `RT03`)**: apertura de atención vinculada a una cita, registro de hallazgos por pieza dental (notación ISO 3950 / FDI) y superficie, aplicación de tratamientos del catálogo, emisión de recetas y certificados médicos.
4. **Farmacia e Inventario (`RT04`, `RT05`)**: control de stock actual vs mínimo, alertas de vencimiento, registro de compras con generación automática de egreso financiero y salidas validadas.
5. **Facturación y Finanzas (`RT06`, `RT07`)**: emisión de facturas mixtas (tratamientos + productos de farmacia) con descuento de stock y registro 1:1 de ingreso financiero; anulación auditada que revierte stock e ingreso.

---

## 3. Preparación de la estructura de datos (tablas, índices y vistas)

### Tablas (`oracle/01_ddl_estructura.sql`)
Se implementaron **22 tablas** (las 20 entidades del diseño conceptual, la tabla intermedia `ROL_PERMISO` y la tabla de soporte `BITACORA_ERROR_SISTEMA` para control de errores):

| Módulo | Tablas |
| :--- | :--- |
| Configuración y Personal | `CLINICA`, `PERSONAL` |
| Seguridad (RBAC) | `ROL`, `PERMISO`, `ROL_PERMISO`, `USUARIO` |
| Pacientes y Citas | `PACIENTE`, `CITA` |
| Atención Clínica | `ATENCION`, `DETALLE_ODONTOGRAMA`, `TRATAMIENTO`, `TRATAMIENTO_REALIZADO` |
| Documentos Clínicos | `RECETA`, `DETALLE_RECETA`, `CERTIFICADO` |
| Farmacia e Inventario | `PRODUCTO`, `PROVEEDOR`, `MOVIMIENTO_INVENTARIO` |
| Facturación y Finanzas | `FACTURA`, `DETALLE_FACTURA`, `MOVIMIENTO_FINANCIERO` |
| Auditoría Técnica | `BITACORA_ERROR_SISTEMA` |

### Secuencias, Índices y Vistas (`oracle/02_indices_vistas.sql`)
- **9 secuencias** para generación de claves primarias.
- **61 índices** totales (incluyendo 22 índices explícitos de consulta en `02_indices_vistas.sql` como `idx_cita_odontologo_inicio`, `idx_odontograma_pieza`, `idx_producto_vencimiento`, `idx_factura_paciente_fecha`, `idx_bitacora_fecha`, más los índices de PK/UK).
- **4 vistas** analíticas y operativas:
  - `vw_agenda_diaria`
  - `vw_historial_paciente`
  - `vw_stock_vencimiento`
  - `vw_resumen_financiero`

---

## 4. Diseño del módulo principal

En lugar de un bloque monolítico, el diseño se dividió en **7 paquetes PL/SQL** (`03_packages_spec.sql` y `04_packages_body.sql`), separando la interfaz pública (especificación) de la implementación (cuerpo):

1. `PKG_CORE_AUDITORIA`: utilidades transversales y registro autónomo de errores en `BITACORA_ERROR_SISTEMA`.
2. `PKG_SEGURIDAD_RBAC`: autenticación, control de usuarios, roles y permisos por módulo/panel.
3. `PKG_PACIENTES_CITAS`: alta/actualización de pacientes (validando tutor en menores) y agenda sin solapamientos (`RT01`).
4. `PKG_ATENCION_CLINICA`: apertura de atención, registro de hallazgos FDI y tratamientos realizados (`RT02`, `RT03`).
5. `PKG_DOCUMENTOS_CLINICOS`: generación de recetas (`RECETA`, `DETALLE_RECETA`) y certificados (`CERTIFICADO`).
6. `PKG_FARMACIA_INVENTARIO`: entradas por compra con egreso financiero (`RT04`) y salidas validadas (`RT05`).
7. `PKG_FACTURACION_FINANZAS`: emisión de facturas mixtas (`RT06`) y anulación con reversión atómica (`RT07`).

---

## 5. Explicación de la arquitectura y de cada componente

- **Capa de Datos (`01_ddl_estructura.sql`, `02_indices_vistas.sql`)**: define el esquema relacional, restricciones de dominio/integridad, secuencias, índices para consultas frecuentes y vistas de reporte.
- **Capa de Reglas Reactivas (`05_triggers.sql`)**: **8 triggers** que actúan como última línea de defensa en la BD (`TRG_PACIENTE_VALIDAR_TUTOR`, `TRG_ATENCION_VALIDAR_ODONTOLOGO`, `TRG_FACTURA_INMUTABLE` y `TRG_PROTEGER_HISTORIAL` 1 al 5).
- **Capa de Negocio (`03_packages_spec.sql`, `04_packages_body.sql`)**: expone APIs transaccionales limpias para que tanto SQL*Plus como la aplicación web Next.js (`node-oracledb`) ejecuten procesos complejos de forma atómica.
- **Capa de Inicialización y Seguridad Web (`06_seed_sucre.sql`, `09_paneles_acceso.sql`)**: siembra datos iniciales de clínica, personal, usuarios con hash de contraseña, catálogo y permisos de paneles.
- **Capa de Presentación (`web/`)**: aplicación Next.js 14 (App Router) que consume las vistas y paquetes de Oracle mediante un pool de conexiones (`web/lib/db.ts`), detrás de Nginx en producción (`nginx/default.conf`).

---

## 6. Ejecución práctica del módulo

El script `oracle/07_pruebas_RT01-RT07.sql` valida el flujo completo de las transacciones `RT01` a `RT07` y casos negativos controlados.

Durante la verificación en vivo contra el contenedor `clinica-oracle` (`FREEPDB1`, esquema `CLINICA`), se ejecutaron pruebas transaccionales con `ROLLBACK` final (para no alterar los datos semilla):

- **Prueba `RT01` (cita válida + solapamiento)**:
  - Se creó la cita `2` mediante `PKG_PACIENTES_CITAS.prc_programar_cita`.
  - Al intentar programar otra cita en el mismo horario para el mismo odontólogo, el paquete rechazó la operación controladamente con:
    `ORA-20023: Horario solapado para este odontologo (RN04).`
- **Prueba de regla de negocio `RN03` (menor sin tutor)**:
  - Al invocar `PKG_PACIENTES_CITAS.prc_registrar_paciente` para un paciente menor de 18 años sin tutor, se rechazó con:
    `ORA-20022: Menor de 18 exige tutor (RN03).`

---

## 7. Integración de buenas prácticas profesionales

### a. Modularidad
- Separación estricta en `PACKAGE` (especificación pública) y `PACKAGE BODY` (implementación privada).
- División por dominios de negocio (Seguridad, Pacientes/Citas, Atención, Documentos, Farmacia, Facturación y Auditoría).
- Reutilización de vistas (`vw_*`) para consultas complejas desde reportes y dashboards.

### b. Control de errores
- Uso de códigos de error de aplicación estandarizados (`-20001` a `-20099` con `RAISE_APPLICATION_ERROR`).
- Tabla dedicada `BITACORA_ERROR_SISTEMA` + paquete `PKG_CORE_AUDITORIA` para registrar errores con fecha/hora (`idx_bitacora_fecha`) sin perder el rastro cuando ocurre un `ROLLBACK` de la transacción principal.
- Manejo de excepciones en bloques PL/SQL para garantizar consistencia transaccional (`COMMIT` solo si todo el proceso concluye bien, `ROLLBACK` ante fallo).

---

## 8. Administración y comprobación

Se ejecutó la verificación directa sobre `user_objects` y `user_errors` en Oracle (`clinica@//localhost:1521/FREEPDB1`):

| Tipo de Objeto | Estado | Cantidad |
| :--- | :--- | :---: |
| `TABLE` | `VALID` | 22 |
| `INDEX` | `VALID` | 61 |
| `SEQUENCE` | `VALID` | 9 |
| `VIEW` | `VALID` | 4 |
| `PACKAGE` | `VALID` | 7 |
| `PACKAGE BODY` | `VALID` | 7 |
| `TRIGGER` | `VALID` | 8 |

- **Objetos inválidos (`status <> 'VALID'`)**: `0` (`no rows selected`).
- **Errores de compilación (`user_errors` para `PACKAGE`, `PACKAGE BODY`, `TRIGGER`)**: `0`.

---

## 9. Ejercicios integradores de aprendizaje

El archivo `oracle/08_ejercicios_integradores.sql` implementa 4 ejercicios integradores sobre la arquitectura construida:

1. **Ejercicio 1 (`RN03`)**: validación de registro de paciente menor de edad sin tutor (error controlado `ORA-20022`).
2. **Ejercicio 2 (`RT04`, `RF19`)**: consulta de alertas de stock bajo y próximo vencimiento mediante `vw_stock_vencimiento` (verificado en vivo: `3` alertas activas en datos semilla).
3. **Ejercicio 3 (`RT06`, `RT07`, `RN14`)**: auditoría de relación 1:1 entre `FACTURA` y `MOVIMIENTO_FINANCIERO`.
4. **Ejercicio 4 (`RF23`)**: reporte financiero mensual consolidado mediante `vw_resumen_financiero` (verificado en vivo: `1` mes resumido en datos semilla).

---

## 10. Resultado esperado de la unidad integradora

Al finalizar la implementación y verificación, el sistema cuenta con una base de datos Oracle modular, transaccional y auditable que:
- Centraliza las reglas críticas del negocio en 7 paquetes PL/SQL y 8 triggers.
- Garantiza la integridad clínica (odontograma FDI, historial inmutable) y financiera (facturación y stock atómicos).
- Compila al 100% sin objetos inválidos ni errores de compilación, lista para operar tanto en entorno local Docker como en producción detrás de Nginx.

---

## 11. Conclusión

La implementación en `oracle/` cumple de forma íntegra con el diseño conceptual de la Fase 1 (`Clinica_Dental_Fase1_SIS306.docx`) y con todos los lineamientos técnicos de arquitectura, modularidad, control de errores, verificación y ejercicios integradores exigidos en `REQUERIMIENTOS PARA LA IMPLEMENTACION DEL PROYECTO.pdf`. Todos los objetos (tablas, índices, secuencias, vistas, paquetes y triggers) se encuentran compilados en estado `VALID` y con `0` errores en Oracle.
