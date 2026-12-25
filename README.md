# AquaDam Control

Monitoreo de represas, operación de compuertas y alerta temprana de inundaciones.
Misión crítica: seguridad, confiabilidad, verificación formal,
gestión de configuración y métricas sobre un sistema real (web + móvil + API).

> Embalses, zonas y personas de este repositorio son **ficticios**.

## Arquitectura en una frase

Un backend **hexagonal** (NestJS) donde las reglas del proceso crítico viven en un dominio de TypeScript puro;
una web **Angular** que solo conoce *puertos*; y un simulador de campo que genera datos y fallos reproducibles.
Detalle: [docs/00-arquitectura/arquitectura.md](docs/00-arquitectura/arquitectura.md).

```
apps/
  api/         NestJS · dominio + casos de uso + adaptadores (Prisma, HTTP, WebSocket, actuador HMAC)
  web/         Angular 20 · consola SCADA + portal público · adaptadores http y demo
  simulator/   Node sin dependencias · sensores con ruido y fallos + actuador de compuertas
  mobile/      (fase 2) Expo · ciudadano y operador de campo
packages/
  contracts/   enums, permisos, catálogo de errores, esquemas Zod y DTOs (compartidos)
docs/          expediente por fases + evidencias por línea base
infra/         Docker Compose por ambiente (dev / test / eval) y Dockerfiles
scripts/       trace-matrix.ts (matriz de trazabilidad generada desde el código)
tests/e2e-web  Playwright (Chromium, Firefox y móvil) con evidencias por requisito
```

## Puesta en marcha

Requisitos: Node 22, pnpm 9, Docker.

```bash
pnpm install
pnpm --filter @aquadam/contracts build
```

### Opción A — Solo la web, en modo demostración (sin backend)

```bash
pnpm --filter @aquadam/web dev          # http://localhost:4200
```

La web corre con adaptadores en memoria que ejecutan **el mismo dominio y los mismos casos de uso de la API**
(se importan desde `apps/api/src/modules/*/domain|application`). Las reglas RN-02, RN-06, RN-11… se comportan igual.
Usuarios demo (contraseña `AquaDam-demo-2026`):

| Usuario | Rol |
|---|---|
| admin@aquadam.local | Administrador |
| mvera@aquadam.local | Ingeniero hidrólogo |
| lparedes@aquadam.local | Ingeniero hidrólogo |
| dchavez@aquadam.local | Operador de campo |

El botón **Fallos simulados** (abajo a la izquierda) fuerza la caída del actuador para demostrar la apertura manual de respaldo.

### Opción B — Sistema completo

```bash
cp .env.example .env        # completar secretos (openssl rand -base64 48)
docker compose -f infra/compose.dev.yml --env-file .env up -d db
cd apps/api
pnpm prisma migrate dev --create-only --name init
cat prisma/restricciones.sql >> prisma/migrations/*_init/migration.sql
pnpm prisma migrate dev
SEED_PASSWORD='una-clave-larga-de-prueba' pnpm prisma:seed
pnpm dev                                    # API en :3000, Swagger en /docs
pnpm --filter @aquadam/simulator start      # en otra terminal: sensores + actuador en :4100
pnpm --filter @aquadam/web dev:api          # web contra la API real
```

## Pruebas y evidencia

| Comando | Qué verifica | Evidencia |
|---|---|---|
| `pnpm test:domain` | Dominio y casos de uso (71 pruebas, sin BD) | `apps/api/reports/junit-dominio.xml` |
| `pnpm --filter @aquadam/simulator test` | Reproducibilidad y modelo de fallos | salida de consola |
| `pnpm --filter @aquadam/web test:ci` | Unitarias web (sesión, modo demo, SHA-256) | `apps/web/coverage` |
| `pnpm test:e2e` | Flujos completos en Chromium, Firefox y móvil | `docs/evidencias/e2e/<versión>/` + `indice.jsonl` |
| `pnpm arch:check` | Reglas hexagonales (dependency-cruiser) | `reports-arch.txt` en CI |
| `pnpm trace:matrix` | Matriz requisito → código → prueba; lista huecos | `reports/trace/matriz.md` |

Cada prueba lleva en su nombre el caso y el requisito: `[TC-110][RN-02][REQ-C01] …`.
En la interfaz, **Alt+Shift+R** muestra sobre cada panel los requisitos que implementa.

## Convenciones de configuración

- Ramas: `main` (solo líneas base), `develop`, `feature/RF-xx-…`, `hotfix/RFC-xxx-…`.
- Commits: `tipo(módulo): descripción [ID]` — p. ej. `feat(gate-control): verificar evacuación al ejecutar [RN-02]`.
- Tags: `vX.Y.Z`; las líneas base son `v1.0.0` (LB-1) y `v2.0.0` (LB-2, tras RFC-001 MFA).
- Inventario de elementos de configuración: [docs/07-scm/inventario-ci.md](docs/07-scm/inventario-ci.md).

## Estado

Fase web lista para LB-1. Pendiente antes de etiquetar `v1.0.0`: app móvil (citizen-reports, field-ops),
módulo `emergency`, pruebas de carga k6 (RNF-06), evaluación de usabilidad (RNF-07) y pruebas de integración
de adaptadores Prisma. `pnpm trace:matrix` lista los huecos actuales.
