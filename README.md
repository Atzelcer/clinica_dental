# Sistema Integral de Clinica Dental — SIS306 (Oracle Database 19c)

Sistema web + motor de datos Oracle para una clinica dental en Sucre, disenado
en las Fases 1-3 (`documents/`) y listo para el Examen Final (11 puntos del PDF).

## Stack

- **BD:** Oracle Database **19c** (nube: Autonomous 19c Always Free en OCI;
  local: Docker `gvenzl/oracle-free:23.26.3` compatible 19c).
- **Backend:** Next.js (Route Handlers) + driver `oracledb` (thin) → paquetes PL/SQL.
- **Frontend:** Next.js + Tailwind + shadcn/ui (base Tailwind-Admin) + odontograma FDI
  interactivo (`react-odontogram`, portado desde OpenDentist).
- Todo en **espanol**: comentarios SQL, README, pantalla e informe.

## Arranque local

```bash
docker compose up -d
docker compose logs -f oracle   # esperar "DATABASE IS READY TO USE!"
docker compose up web           # http://localhost:3000
```

Conexion Oracle local: `localhost:1521`, servicio `FREEPDB1`, usuario `clinica`.

## Despliegue OCI (S2)

1. Crear Autonomous Database 19c Always Free (2 OCPU no, 1 OCPU / 20 GB).
2. Descargar wallet ZIP (guardar `tnsnames.ora` + `ewallet.pem`, no subir al git).
3. Ejecutar `/oracle/*.sql` con SQL Developer/SQLcl (mismos scripts).
4. En la VM Ampere (2 OCPU/12 GB), levantar solo `web` con variables de wallet.
   Ver `web/lib/db.ts` (modo Thin + `walletLocation`).

## Estructura

Ver canvas `arquitectura-clinica-dental-SIS306` para el disenyo completo
(21 tablas, 7 paquetes, transacciones RT01-RT07).
