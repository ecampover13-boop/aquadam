# Inventario de elementos de configuración (Fase 6)

Es la lista oficial de lo que se controla en este proyecto. Está **validada por una herramienta**: `pnpm scm:auditar` comprueba que cada ubicación existe, que cada archivo versionado pertenece a un elemento, que las dependencias son válidas y que no hay ciclos (ver `docs/07-scm/plan-gestion-configuracion.md`, sección 8).

**Cómo se lee la tabla**
- **ID:** `CI-<tipo>-<número>`. Los tipos y su significado están en la sección 3 del plan.
- **Ubicación:** rutas relativas a la raíz del repositorio, entre comillas inversas. Una ruta termina en `/` si es una carpeta. `**` reemplaza cualquier cantidad de carpetas y `*` cualquier nombre.
- **Orden de la tabla = prioridad.** Si un archivo cabe en dos elementos, pertenece al **primero** que lo contiene. Por eso los elementos específicos van antes que los generales.
- **Estado:** Borrador → En revisión → Aprobado → Obsoleto (sección 4 del plan). Mientras no exista la línea base LB-1 (tag `v1.0.0`), ningún elemento que siga cambiando está «Aprobado»; los de evidencia congelada de una versión sí.
- **Responsable:** es un rol. Hoy los desempeña una sola persona (sección 2 del plan).

## 1. Elementos de configuración

| ID | Elemento | Ubicación | Responsable | Depende de | Estado |
|---|---|---|---|---|---|
| CI-CLN-02 | Motor de certificación Cleanroom | `apps/api/src/modules/gate-control/__tests__/cleanroom/` | QA | CI-COD-01 | En revisión |
| CI-TST-05 | Pruebas de dominio y aplicación de la API | `apps/api/src/**/__tests__/` | QA | CI-COD-01 | En revisión |
| CI-COD-01 | Módulo gate-control (crítico, RF-06) | `apps/api/src/modules/gate-control/` | Desarrollador backend | CI-CON-01, CI-DB-01 | En revisión |
| CI-COD-02 | Módulos identity-access y audit | `apps/api/src/modules/identity-access/`, `apps/api/src/modules/audit/` | Desarrollador backend | CI-CON-01 | En revisión |
| CI-COD-03 | Módulos hydrology, hydraulic-simulation, risk-alerting, reporting y device-registry | `apps/api/src/modules/` | Desarrollador backend | CI-CON-01 | En revisión |
| CI-COD-04 | Plataforma, núcleo compartido y configuración de la API | `apps/api/src/`, `apps/api/*.json`, `apps/api/*.js`, `apps/api/*.mjs` | Arquitecto | — | En revisión |
| CI-DB-01 | Modelo de datos | `apps/api/prisma/schema.prisma` | Responsable de datos | CI-REQ-01 | En revisión |
| CI-DB-02 | Restricciones de integridad y datos iniciales | `apps/api/prisma/` | Responsable de datos | CI-DB-01 | En revisión |
| CI-DB-03 | Scripts de creación de la base de datos | `apps/api/database/` | Responsable de datos | CI-DB-01 | En revisión |
| CI-CON-01 | Contratos compartidos | `packages/contracts/` | Arquitecto | CI-REQ-01 | En revisión |
| CI-COD-07 | Consola compartida (web y móvil) | `packages/consola/` | Desarrollador frontend | CI-CON-01 | En revisión |
| CI-COD-05 | Aplicación web | `apps/web/` | Desarrollador frontend | CI-COD-07 | En revisión |
| CI-COD-06 | Aplicación móvil (Ionic y Capacitor) | `apps/mobile/` | Desarrollador frontend | CI-COD-07 | En revisión |
| CI-SIM-01 | Simulador de sensores y actuador, y campaña de fallos | `apps/simulator/` | Responsable de confiabilidad | — | En revisión |
| CI-FW-01 | Firmware ESP32 (no probado en equipo real) | `firmware/` | Responsable de confiabilidad | CI-CON-01 | Borrador |
| CI-TST-02 | Pruebas e2e web (con mock y contra la API real) | `tests/e2e-web/`, `tests/e2e-api/` | QA | CI-COD-05 | En revisión |
| CI-TST-03 | Pruebas e2e de la app móvil | `tests/e2e-movil/` | QA | CI-COD-06 | En revisión |
| CI-TST-04 | Pruebas de herramientas y de consistencia de documentos | `infra/ci/` | QA | CI-HER-01 | En revisión |
| CI-CFG-03 | Pipeline de integración continua | `.github/workflows/` | Responsable SCM | CI-TST-05 | En revisión |
| CI-SCM-01 | Plantillas de requisito, RFC, defecto y pull request | `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md` | Responsable SCM | — | En revisión |
| CI-SCM-02 | Registro de versiones | `CHANGELOG.md` | Responsable SCM | — | En revisión |
| CI-SCM-03 | Plan de gestión de configuración, inventario, registro de cambios y herramienta de auditoría | `docs/07-scm/`, `scripts/scm.mjs`, `scripts/escenario-integracion.mjs` | Responsable SCM | CI-REQ-01 | En revisión |
| CI-TRZ-01 | Matriz de trazabilidad y matriz maestra de evidencia con sus generadores | `scripts/trace-matrix.ts`, `scripts/matriz-maestra.mjs`, `docs/10-matriz/` | QA | CI-REQ-01, CI-SEG-01, CI-ESP-01, CI-MOD-02, CI-MET-01 | En revisión |
| CI-MOD-03 | Instalador y ejecutor del modelo formal | `scripts/instalar-tla.mjs`, `scripts/modelo-verificar.mjs` | QA | CI-MOD-01 | En revisión |
| CI-MET-01 | Catálogo de métricas, calculadora de métricas y resultados | `docs/09-metricas/`, `scripts/metricas.mjs` | QA | CI-REQ-01, CI-CNF-01, CI-MOD-02, CI-CLN-01 | En revisión |
| CI-HER-01 | Herramientas de operación (servidor, reportero de pruebas, verificación total, dispositivo de prueba) | `scripts/` | Responsable SCM | — | En revisión |
| CI-CNF-02 | Medición de disponibilidad, carga y respaldo | `infra/monitor/`, `infra/carga/`, `infra/respaldo/` | Responsable de confiabilidad | CI-COD-04 | En revisión |
| CI-CFG-02 | Ambientes y contenedores | `infra/` | Responsable SCM | CI-CFG-01 | En revisión |
| CI-REQ-01 | Catálogo de requisitos | `docs/01-requisitos/` | Líder de requisitos | — | En revisión |
| CI-ARQ-01 | Documento de arquitectura y decisiones (ADR) | `docs/00-arquitectura/` | Arquitecto | CI-REQ-01 | En revisión |
| CI-SEG-01 | Matriz de activos, amenazas, riesgos y controles | `docs/02-seguridad/` | Responsable de seguridad | CI-REQ-01, CI-ARQ-01 | En revisión |
| CI-CNF-01 | Informe cuantitativo de confiabilidad y sus datos | `docs/03-confiabilidad/` | Responsable de confiabilidad | CI-SIM-01, CI-CNF-02 | En revisión |
| CI-ESP-01 | Especificación formal de requisitos críticos | `docs/04-especificacion/` | Líder de requisitos | CI-REQ-01, CI-COD-01 | En revisión |
| CI-MOD-01 | Modelo formal TLA+ y sus configuraciones | `models/` | QA | CI-ESP-01 | En revisión |
| CI-MOD-02 | Expediente de verificación y salidas de TLC | `docs/05-modelo-formal/` | QA | CI-MOD-01 | En revisión |
| CI-CLN-01 | Expediente Cleanroom y datos de certificación | `docs/06-cleanroom/` | QA | CI-ESP-01, CI-CLN-02 | En revisión |
| CI-EVD-01 | Evidencias congeladas de versiones (capturas, huella del APK, prueba del sistema) | `docs/evidencias/` | Responsable SCM | CI-COD-06 | Aprobado |
| CI-CUM-01 | Auditoría de cumplimiento del proyecto final | `docs/auditoria-cumplimiento-proyecto-final.md` | Líder de requisitos | CI-REQ-01 | En revisión |
| CI-DOC-02 | Plan y documentación de la app móvil | `docs/10-movil/` | Desarrollador frontend | CI-COD-06 | En revisión |
| CI-DOC-01 | Guías, evaluación ISO 25010 y contexto del proyecto | `docs/`, `README.md`, `CLAUDE.md` | Responsable SCM | — | En revisión |
| CI-CFG-04 | Reglas de arquitectura | `.dependency-cruiser.cjs` | Arquitecto | CI-ARQ-01 | En revisión |
| CI-CFG-05 | Configuración del monorepo, del editor y de las herramientas del asistente | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `.gitignore`, `.dockerignore`, `.editorconfig`, `.prettierrc`, `.claude/` | Responsable SCM | — | En revisión |
| CI-CFG-01 | Plantilla de configuración | `apps/api/.env.example` | Responsable SCM | — | En revisión |

## 2. Líneas base

| Línea base | Tag | Fecha | Contenido | Criterio de aprobación | Estado |
|---|---|---|---|---|---|
| LB-0 | `v0.1.0` | 2026-12-06 | Estructura, contratos, núcleo crítico y consola web; documentación inicial | `pnpm test:domain` y `pnpm arch:check` en verde | **Creada** (commit `01964b8`) |
| LB-0.2 | `v0.2.0` | 2026-12-06 | App móvil Android en modo demo; evidencias e2e móviles y huella del APK | Pruebas e2e en Pixel 7 y huella SHA-256 del APK | **Creada** (commit `2aa97dd`) |
| **LB-1** | **`v1.0.0`** | 2026-12-24 | Web, móvil y API completas, 15 tablas, sin MFA; expediente de ingeniería de las fases 1 a 7 | Todos los requisitos críticos `TRAZADO`; `pnpm verificar` en verde; auditoría de configuración sin hallazgos; manifiesto de la línea base guardado | **Creada** (commit `451431e`; manifiesto `v1.0.0.manifiesto.json`) |
| LB-1.1 | `v1.1.0` | no se creó | Incidente REQ-C02: apertura de emergencia al 80 % | Modelo formal actualizado y regresión de RN-02 | **Descartada como línea base propia**: REQ-C02 se incorporó a LB-2 junto con RFC-001 (SC-018) |
| **LB-2** | **`v2.0.0`** | 2026-12-24 | REQ-C02 (apertura de emergencia) y RFC-001 (MFA en operaciones críticas, tabla 16 `mfa_tokens`) | Regresión completa y comparación de métricas antes y después | **Creada** (commit `b6f05df`; el tag se movió una vez desde `9a627e5`, ver SC-020; manifiesto `v2.0.0.manifiesto.json`) |

Cada línea base creada o por crear tiene un **manifiesto** (`docs/07-scm/lineas-base/<tag>.manifiesto.json`) con la huella SHA-256 de cada elemento de configuración en ese tag.
