# Ruta de la Información y Funcionamiento del Sistema — Clínica Dental (SIS306)

Este documento describe cómo viaja la información a través de las distintas capas del sistema (**Frontend Next.js → API Routes → Paquetes PL/SQL / Vistas → Tablas y Triggers en Oracle**) y verifica que cada módulo mantenga su dominio separado sin mezclar responsabilidades.

---

## 1. Arquitectura por Capas

```mermaid
flowchart LR
    UI["Frontend Next.js<br/>(web/app/(dashboard)/*)"] -->|"fetch JSON"| API["API Route Handlers<br/>(web/app/api/*)"]
    API -->|"Pool oracledb Thin<br/>(web/lib/db.ts)"| PLSQL["Paquetes PL/SQL y Vistas<br/>(PKG_* / vw_*)"]
    PLSQL -->|"DML Atómico"| TABLAS["22 Tablas Oracle<br/>+ 8 Triggers"]
    TABLAS -.->|"Errores autónomos"| BIT["BITACORA_ERROR_SISTEMA"]
```

1. **Capa de Presentación (`web/app/(dashboard)/`, `web/components/`)**: Páginas React/Next.js organizadas por módulo (`citas`, `pacientes`, `atenciones`, `recepcion`, `farmacia`, `caja`, `facturas`, `reportes`, `personal`, `seguridad`).
2. **Capa de Transporte (`web/app/api/`)**: Route Handlers que reciben peticiones HTTP/JSON, validan parámetros y ejecutan consultas SQL o bloques PL/SQL mediante el pool singleton de `web/lib/db.ts`.
3. **Capa de Negocio (`oracle/03_packages_spec.sql`, `oracle/04_packages_body.sql`)**: **7 paquetes PL/SQL** que encapsulan las reglas de negocio y transacciones (`RT01`–`RT07`).
4. **Capa de Datos y Reglas Reactivas (`oracle/01_ddl_estructura.sql`, `02_indices_vistas.sql`, `05_triggers.sql`)**: **22 tablas**, **4 vistas** analíticas y **8 triggers** que garantizan integridad e inmutabilidad (prohibición de `DELETE` físicos en historial clínico y facturas).

---

## 2. Mapa de Módulos (Separación de Dominios)

| Módulo | Pantalla (`web/app`) | API (`web/app/api`) | Paquete / Vista Oracle | Tablas Principales |
| :--- | :--- | :--- | :--- | :--- |
| **Seguridad y RBAC** | `/login`, `/seguridad`, `/personal` | `/api/login`, `/api/logout`, `/api/seguridad`, `/api/personal`, `/api/mis-paneles` | `PKG_SEGURIDAD_RBAC` | `USUARIO`, `ROL`, `PERMISO`, `ROL_PERMISO`, `PERSONAL` |
| **Pacientes y Agenda** | `/pacientes`, `/citas`, `/recepcion` | `/api/pacientes`, `/api/citas`, `/api/recepcion` | `PKG_PACIENTES_CITAS`, `vw_agenda_diaria`, `vw_historial_paciente` | `PACIENTE`, `CITA` |
| **Atención Clínica** | `/atenciones` | `/api/atenciones` | `PKG_ATENCION_CLINICA`, `vw_agenda_diaria` | `ATENCION`, `DETALLE_ODONTOGRAMA`, `TRATAMIENTO`, `TRATAMIENTO_REALIZADO` |
| **Documentos Clínicos** | (Desde `/atenciones`) | `/api/recetas`, `/api/certificados` | `PKG_DOCUMENTOS_CLINICOS` | `RECETA`, `DETALLE_RECETA`, `CERTIFICADO` |
| **Farmacia e Inventario** | `/farmacia` | `/api/farmacia` | `PKG_FARMACIA_INVENTARIO`, `vw_stock_vencimiento` | `PRODUCTO`, `PROVEEDOR`, `MOVIMIENTO_INVENTARIO` |
| **Facturación y Caja** | `/facturas`, `/caja` | `/api/facturas`, `/api/caja`, `/api/caja/cliente` | `PKG_FACTURACION_FINANZAS` | `FACTURA`, `DETALLE_FACTURA`, `MOVIMIENTO_FINANCIERO` |
| **Reportes** | `/reportes`, `/dashboard` | `/api/reportes` | `vw_resumen_financiero`, `vw_agenda_diaria` | Vistas consolidadas |
| **Auditoría Técnica** | — | — | `PKG_CORE_AUDITORIA` | `BITACORA_ERROR_SISTEMA` |

---

## 3. Ruta Detallada de la Información por Flujo

### A. Autenticación y Sesión (`Login → RBAC`)
1. El usuario envía credenciales desde `/login` hacia `POST /api/login`.
2. El handler invoca `PKG_SEGURIDAD_RBAC.fn_autenticar(:u, :p)` (bloquea la cuenta tras 5 intentos fallidos según `RN16`).
3. Si es válido, consulta `USUARIO`, `ROL` y `PERSONAL`, y genera una cookie `httpOnly` firmada con HMAC-SHA256 (`alba_sesion` en `web/lib/session.ts`).
4. El menú lateral consulta `/api/mis-paneles` para mostrar únicamente los paneles autorizados al rol.

### B. Flujo Clínico (`RT01` → `RT02` → `RT03`)
1. **Registro de Paciente y Cita (`RT01`)**:
   - `/pacientes` y `/citas` envían datos a `/api/pacientes` y `/api/citas`.
   - `PKG_PACIENTES_CITAS` valida tutor obligatorio en menores de 18 años (`RN03` / `TRG_PACIENTE_VALIDAR_TUTOR`) y evita solapamiento horario por odontólogo (`RN04`).
2. **Atención y Odontograma FDI (`RT02`, `RT03`)**:
   - Desde `/atenciones`, el odontólogo abre una atención sobre una cita existente (`POST /api/atenciones`).
   - Se invoca `PKG_ATENCION_CLINICA.prc_abrir_atencion_completa` (o `prc_agregar_hallazgo_fdi`), registrando `ATENCION`, hallazgos por pieza dental en `DETALLE_ODONTOGRAMA` y procedimientos en `TRATAMIENTO_REALIZADO` (con estado inicial `PENDIENTE` de facturación).
3. **Recetas y Certificados**:
   - `POST /api/certificados` → `PKG_DOCUMENTOS_CLINICOS.prc_emitir_certificado` → `CERTIFICADO`.
   - `POST /api/recetas` → `RECETA` + `DETALLE_RECETA`. Cuando se dispensa la receta, `/api/recetas` invoca `PKG_FARMACIA_INVENTARIO.prc_registrar_salida` para descontar el stock del producto.

### C. Flujo de Farmacia e Inventario (`RT04`, `RT05`)
1. `/farmacia` consulta `vw_stock_vencimiento` vía `GET /api/farmacia` para ver stock actual, stock mínimo y alertas de vencimiento.
2. **Compra (`RT04`)**: `POST /api/farmacia` llama a `PKG_FARMACIA_INVENTARIO.prc_registrar_entrada_compra`, que registra la entrada en `MOVIMIENTO_INVENTARIO`, actualiza el stock en `PRODUCTO` y genera automáticamente el egreso en `MOVIMIENTO_FINANCIERO`.
3. **Salida (`RT05`)**: `PKG_FARMACIA_INVENTARIO.prc_registrar_salida` valida stock suficiente antes de descontar.

### D. Flujo de Facturación y Caja (`RT06`, `RT07`)
1. `/caja` y `/facturas` consultan tratamientos pendientes (`TRATAMIENTO_REALIZADO` con `estado_facturacion = 'PENDIENTE'`) y facturas emitidas.
2. **Emisión (`RT06`)**: `POST /api/facturas` invoca `PKG_FACTURACION_FINANZAS.prc_emitir_factura`, que:
   - Inserta `FACTURA` y `DETALLE_FACTURA` (congelando precios históricos).
   - Marca los `TRATAMIENTO_REALIZADO` incluidos como facturados.
   - Descuenta stock si se facturan productos de farmacia.
   - Registra el ingreso 1:1 en `MOVIMIENTO_FINANCIERO`.
3. **Anulación (`RT07`)**: `PKG_FACTURACION_FINANZAS.prc_anular_factura` anula la factura de forma auditada y revierte tanto el stock como el movimiento financiero (el trigger `TRG_FACTURA_INMUTABLE` impide borrar o alterar facturas manualmente).

---

## 4. Resultado de la Revisión del Flujo

- **Separación de módulos correcta**: No hay lógica mezclada ni cruces indebidos entre módulos. Cada ruta de API llama únicamente al paquete PL/SQL y vistas de su dominio, y las únicas integraciones transversales (dispensación de receta → salida de farmacia; compra de farmacia → egreso financiero; emisión/anulación de factura → stock + ingreso financiero + estado de tratamiento) están centralizadas en los paquetes PL/SQL.
- **Integridad garantizada en Oracle**: Los triggers `TRG_PROTEGER_HISTORIAL*` y `TRG_FACTURA_INMUTABLE` aseguran que el historial clínico y financiero no pueda ser eliminado físicamente desde ninguna capa.
- **Observación de seguridad pendiente**: En `web/app/api/`, varias rutas (`citas`, `facturas`, `farmacia`, `caja`, `recetas`, `certificados`, `pacientes`, `atenciones`, `recepcion`, `reportes`) aún no exigen sesión obligatoria (`401`) al inicio del handler; se recomienda añadir un helper `exigirSesion()` en `web/lib/session.ts` para bloquear accesos directos sin cookie válida.
