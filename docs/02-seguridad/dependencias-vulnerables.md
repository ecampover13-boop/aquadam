# Vulnerabilidades conocidas en dependencias de producción (RNF-01)

Origen: `pnpm audit --prod --json` del 2026-12-26 (versión de pnpm 9.15.9). La puerta del CI (`pnpm audit:prod`, en `.github/workflows/ci.yml`) falla con severidad **alta o crítica**. Las tres excepciones de abajo están declaradas en `package.json`, bloque `pnpm.auditConfig.ignoreGhsas`, y cada una se justifica aquí. Una excepción sin justificación en este archivo hace fallar la prueba TC-1233 (`infra/ci/audit-excepciones.test.mjs`).

| Aviso | Paquete y versión | Ruta de la dependencia | Qué afecta | Por qué no se explota aquí | Corrección real | Revisar |
|---|---|---|---|---|---|---|
| GHSA-mrhx-c7xc-m3w5 | `zod` 3.25.76 (corrige en 4.6.6) | `apps/api`, `packages/contracts` (validación de entradas) | Consumo de memoria al validar colecciones muy grandes con límites | Las colecciones de entrada llevan `.max(...)` en los esquemas de `packages/contracts` y nginx limita el cuerpo con `client_max_body_size 1m` (`infra/docker/nginx.servidor.conf`). Una petición mayor a 1 MiB no llega a Zod | Migrar a Zod 4: cambio mayor, con riesgo de regresión en los 3 clientes que comparten los contratos | Antes de cualquier despliegue con tráfico público |
| GHSA-ggr8-5vv4-36mx | `deepmerge-ts` menor a 8.0.0 | `apps/api` > `@prisma/client` > `prisma` (CLI) | Agotamiento de pila al fusionar objetos recursivos | Solo lo usa la herramienta de línea de comandos de Prisma al generar el cliente; el servidor no lo ejecuta ni recibe datos de usuarios hacia él | Actualizar Prisma a una versión que lo corrija (Prisma 7: cambio mayor) | Al migrar Prisma |
| GHSA-7589-6fvf-x4pw | `effect` hasta 3.22.0 (corrige en 3.22.1) | `apps/api` > `@prisma/client` > `prisma` > `@prisma/config` | ReDoS en una expresión regular de `Schema.TemplateLiteral` | Mismo caso: dependencia de la CLI de Prisma, no del servidor, y sin entradas externas | Actualizar Prisma | Al migrar Prisma |

**Límite honesto:** estas tres siguen existiendo. Se aceptan por mitigación, no por corrección. El riesgo residual lo acepta el responsable del proyecto.
