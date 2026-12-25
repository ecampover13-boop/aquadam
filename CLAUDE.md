# AquaDam Control — instrucciones para Claude Code

Proyecto final universitario de software de misión crítica: monitoreo de represas, compuertas y alerta temprana.
Idioma del proyecto: **español** (código de dominio, mensajes, commits, documentación).
Principio del curso: «lo que no tiene evidencia, no existe». Todo cambio debe quedar trazado a un requisito.

**Estado, versiones, qué sigue y dónde está cada cosa: `docs/CONTEXTO.md`** (leerlo al empezar; actualizarlo al cerrar cada tarea).

## Estructura (monorepo pnpm + Turborepo, Windows / PowerShell)

- `apps/api` — NestJS 11, arquitectura **hexagonal**. Cada módulo: `domain/` (TS puro), `application/ports/{in,out}.ts` + `use-cases/`, `infrastructure/{in,out}/`, `<modulo>.module.ts` (cableado).
- `packages/consola` — `@aquadam/consola` (ADR-09): TODA la consola Angular (core, application, infrastructure http/mock/providers, shared, features, rutas, estilos y tema noche), sin Ionic. El modo demo (`mock`) ejecuta el dominio y los casos de uso REALES de la API (alias `@dominio/*`, `@kernel/*`). Cada app le pasa `proveerConsola(environment)` (token `CONFIG_CONSOLA`). Sin build propio; sus pruebas corren con las de la web. El diseño < 600 px vive aquí.
- `apps/web` — Angular 20 (standalone, signals, zoneless). **Marco delgado**: `app.config.ts`, `app.routes.ts` y `layout/` de escritorio.
- `apps/mobile` — Ionic 8 + Angular + Capacitor 8 (ADR-08). Marco Ionic (`layout/shell-movil`, `layout/marco-publico`) que monta toda la consola. Propio del teléfono: `core/dispositivo.ports.ts` (adaptadores `infrastructure/mock`), `core/cola-sin-conexion.ts`, `infrastructure/http/auth-movil.adapter.ts`. Usa Zone.js. `android/` = proyecto Capacitor (minSdk 29, Gradle 9.2.1 por el JDK 25); el APK se compila en modo demo.
- `apps/simulator` — Node sin dependencias: sensores + actuador con fallos (HMAC).
- `packages/contracts` — enums, permisos, catálogo de errores, esquemas Zod, DTOs. Compilar tras cambiarlo: `pnpm --filter @aquadam/contracts build`.
- `apps/api/database/*.sql` — creación de la BD (PostgreSQL + PostGIS). La BD NO se crea con `prisma migrate`; solo `prisma generate`.
- `docs/` — expediente por fases. `docs/01-requisitos/catalogo-requisitos.md` es la fuente de IDs.

## Reglas que no se rompen

1. `domain/` no importa nada externo; `application/` no importa infraestructura ni frameworks (`pnpm arch:check`).
2. Un módulo solo usa de otro su `application/ports/in.ts`. Las apps solo usan la consola por `@aquadam/consola` (su `index.ts`); una pantalla nueva va en `packages/consola`, no en una app.
3. Las reglas de negocio (RN-xx) viven en el dominio; la web nunca las replica: muestra `accionesPermitidas` y los errores del catálogo.
4. Todo código de error nuevo se agrega a `packages/contracts/src/errores.ts` (hay un test que lo verifica).
5. Nunca secretos en el repo; `.env` está en `.gitignore` y `.claude/settings.json` prohíbe leerlo.
6. La MFA (RFC-001, TOTP, tabla `mfa_tokens`, `05_mfa.sql`) ya está implementada y es obligatoria en solicitar, autorizar y ejecutar maniobras y declarar emergencias: `ExigirMfa.exigirVerificado` justo después de `exigirPermiso`. No se quita de una operación crítica sin RFC. El modo demo no tiene MFA real.
7. La apertura de emergencia al 80 % (REQ-C02) ya está implementada (incidente posterior a LB-1): `exigirAperturaSegura`, `EmergenciaEstructural`, `04_emergencia.sql`. No se debilita sin RFC; las decisiones D-1 a D-4 están en `docs/05-modelo-formal/incidente-req-c02.md`.

## Convenciones de trazabilidad

- Tests: el nombre empieza con `[TC-nnn][ID-REQ]`, p. ej. `[TC-110][RN-02][REQ-C01] …`.
- Código: comentario `@req RN-02` en la función que implementa la regla.
- UI: `appReq="RF-06 RN-02"` o `data-req` en el panel.
- Commits: `tipo(módulo): descripción [ID]` (Conventional Commits en español).
- Ramas: `feature/RF-xx-…`, `hotfix/RFC-xxx-…`. Tags `vX.Y.Z` = líneas base.

## Ramas (flujo de trabajo; skill `nueva-feature`)

- **Nunca** commit directo en `main` ni en `develop`.
- Una rama `feature/<ID>-<tema>` por tarea, creada desde `develop`.
- Commits pequeños y separados por tema, con el formato de commits de arriba.
- Al terminar: merge a `develop` con `git merge --no-ff` y borrar la rama `feature/…`.
- **Solo el responsable del proyecto** hace merge a `main` y crea los tags `vX.Y.Z`. Claude Code no toca `main` ni crea tags.

## Comandos (desde la raíz)

Por defecto usar las variantes **breve** (solo resumen y fallos). Las completas, solo para generar evidencia.

| Qué | Breve (por defecto) | Completo (evidencia) |
|---|---|---|
| **Todo** (skill `verificar-todo`) | `pnpm verificar` · sin e2e: `pnpm verificar:rapido` | — |
| Dominio (71) | `pnpm test:domain:breve` | `pnpm test:domain` (JUnit en `apps/api/reports/`) |
| Simulador | `pnpm test:sim:breve` | `pnpm --filter @aquadam/simulator test` |
| Web unitarias | `pnpm test:web:breve` | `pnpm --filter @aquadam/web test:ci` |
| App móvil unitarias | `pnpm mobile:test:breve` | `pnpm mobile:test` |
| E2E web (Chromium, Firefox, móvil) | `pnpm test:e2e:breve` (un archivo: `pnpm test:e2e:breve maniobra`) | `pnpm test:e2e` |
| E2E app móvil (Pixel 7) | `pnpm test:e2e:movil:breve` | `E2E_VERSION=vX.Y.Z pnpm test:e2e:movil` |
| Arquitectura (4 árboles) | `pnpm arch:check` | — |
| Matriz de trazabilidad | `pnpm trace:matrix` | — |
| Matriz maestra de evidencia (10 columnas, generada) | `pnpm matriz:maestra` (regenerar) · `pnpm matriz:maestra:verificar` | — |
| Auditoría de configuración (inventario de CI) | `pnpm scm:auditar` · huellas de una versión: `pnpm scm:manifiesto <tag>` · diferencias: `pnpm scm:comparar <a> <b>` | — |
| Métricas del producto (15, con resultados en `docs/09-metricas/resultados/`) | `pnpm metricas:calcular --etiqueta <nombre>` · comparar: `pnpm metricas:comparar <antes.json> <despues.json>` | — |
| Modelo formal TLA+ (TLC) | `pnpm modelo:verificar` (`modelo:instalar` la primera vez) | `pnpm modelo:verificar:completo` |

| Qué | Comando |
|---|---|
| Web demo (sin BD) / contra API | `pnpm --filter @aquadam/web dev` / `dev:api` |
| API | `cd apps/api; pnpm dev` |
| Compilar API (incluye `prisma generate`) | `pnpm --filter @aquadam/api build` |
| Simulador | `pnpm --filter @aquadam/simulator start` |
| App móvil demo (http://localhost:8100) | `pnpm mobile:dev` |
| APK de depuración (modo demo) | `pnpm mobile:apk:debug` |
| Paquete de evidencias de un tag | skill `evidencia-version` |

Después de cualquier cambio: ejecutar las pruebas afectadas y mostrar el resultado. No dar algo por terminado sin evidencia.

# Compact instructions: conserva comandos ejecutados, resultados de pruebas, archivos cambiados y decisiones; descarta salidas largas.
