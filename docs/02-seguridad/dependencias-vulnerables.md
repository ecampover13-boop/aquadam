# Vulnerabilidades conocidas en dependencias de producción (RNF-01)

Estado al 2026-12-27: `pnpm audit --prod` informa **0 vulnerabilidades conocidas** y no queda ninguna excepción (`pnpm.auditConfig.ignoreGhsas` ya no existe en `package.json`). La puerta del CI (`pnpm audit:prod`, en `.github/workflows/ci.yml`) falla con severidad **alta o crítica**. La prueba TC-1233 hace fallar el CI si alguien vuelve a agregar una excepción sin justificarla en la tabla de abajo.

## Historial

El 2026-12-26 había 3 avisos de severidad alta aceptados por mitigación. Se corrigieron el 2026-12-27 (SC-034):

| Aviso | Paquete | Cómo se corrigió | Evidencia |
|---|---|---|---|
| GHSA-mrhx-c7xc-m3w5 | `zod` 3.25.76 (consumo de memoria al validar colecciones grandes) | Migración a Zod 4.6.7 en los 5 paquetes que lo declaran (`apps/api`, `apps/web`, `apps/mobile`, `packages/consola`, `packages/contracts`); el código no necesitó cambios | 188 de dominio, 30 de integración, 41 e2e web, 4 e2e contra la API real y la compilación de web, móvil y API pasan |
| GHSA-ggr8-5vv4-36mx | `deepmerge-ts` menor a 8.0.0 (dependencia de la CLI de Prisma) | `pnpm.overrides`: `"deepmerge-ts": ">=8.0.0 <9"` | `prisma generate` y 30 pruebas con PostgreSQL pasan |
| GHSA-7589-6fvf-x4pw | `effect` hasta 3.22.0 (dependencia de la CLI de Prisma) | `pnpm.overrides`: `"effect": ">=3.22.1 <4"`. Sin el tope `<4` pnpm elegía `effect` 4 y `prisma generate` fallaba | idem |

## Excepciones vigentes

Ninguna. Si en el futuro se agrega una a `pnpm.auditConfig.ignoreGhsas`, debe aparecer aquí con su aviso (formato `GHSA-xxxx-xxxx-xxxx`), el paquete, la ruta, por qué no se explota y la fecha de revisión.

| Aviso | Paquete y versión | Ruta | Por qué no se explota | Revisar |
|---|---|---|---|---|

## Límites

- Los overrides de `deepmerge-ts` y `effect` fuerzan versiones de herramientas de la CLI de Prisma 6 que Prisma no declaró compatibles; funcionan (`prisma generate` y las 30 pruebas de integración pasan), pero una actualización de Prisma debe revisarse y, si la nueva versión ya trae versiones corregidas, los overrides se retiran.
- `pnpm audit` solo conoce los avisos publicados; no sustituye revisar las dependencias nuevas.
