# Registro de solicitudes de cambio (Fase 7)

Elemento de configuración **CI-SCM-03**. El proceso está en `plan-gestion-configuracion.md`, sección 6.

**Cómo se construyó este registro.** El proceso de solicitudes numeradas se definió el 2026-12-24. Los cambios anteriores se identificaban por rama e ID de requisito. Las filas SC-001 a SC-010 están **reconstruidas desde el historial de Git** y la columna «Origen del registro» lo dice. Las demás son solicitudes **nuevas o planificadas**. Todos los hashes se pueden comprobar con `git show <hash>`.

## 1. Cambios realizados

| ID | Fecha | Tipo | Descripción | Elementos afectados | Rama y pull request | Commit | Requisito o riesgo | Verificación | Estado | Origen del registro |
|---|---|---|---|---|---|---|---|---|---|---|
| SC-001 | 2026-12-17 | Preventivo (seguridad) | Las acciones de GitHub Actions se fijan por SHA completo para que una etiqueta movida no inyecte código en el CI | CI-CFG-03 | `hotfix/CAL-01-ci-sha`, pull request 5 | `c346e27` (merge `8d28ff3`) | RNF-01, R-13 | Pull request fusionado (el resultado del CI de ese pull request vive en GitHub y no se archivó en el repositorio) | Cerrado | Reconstruido |
| SC-002 | 2026-12-17 | Correctivo | La cadena de auditoría y el encuadre del mapa ordenaban con `sort()` sin comparador; se hizo explícito (`porCodigo`) para que el orden, y con él los hashes de la cadena, no dependa del idioma del equipo. Prueba nueva en `cadena-auditoria.test.ts` | CI-COD-02, CI-COD-07, CI-TST-05 | `hotfix/CAL-02-orden-auditoria`, pull request 4 | `6c1b6c7` (merge `fe7e7da`) | RF-10, RNF-01 | Prueba de dominio nueva; pull request fusionado | Cerrado | Reconstruido |
| SC-003 | 2026-12-17 | Correctivo | La carga inicial de alertas y auditoría se movió a `ngOnInit` | CI-COD-07 | `hotfix/CAL-03-carga-alertas-auditoria`, pull request 3 | `51a7060` (merge `20f8af4`) | RF-13, RF-10 | Pull request fusionado | Cerrado | Reconstruido |
| SC-004 | 2026-12-17 | Correctivo | La carga inicial de indicadores y maniobras se movió a `ngOnInit` | CI-COD-07 | `hotfix/CAL-04-carga-indicadores-maniobras`, pull request 6 | `bec4b4c` (merge `191b099`) | RF-12, RF-06 | Pull request fusionado | Cerrado | Reconstruido |
| SC-005 | 2026-12-15 | Perfectivo (rendimiento) | Límite de peticiones por minuto configurable (`RATE_LIMIT_POR_MIN`), caché de 3 s del semáforo público y lectura correcta de la IP con `trust proxy` | CI-COD-04, CI-COD-03, CI-CNF-02 | `feature/RNF-06-limite-configurable`, `feature/RNF-06-trust-proxy` | merges `f3a1836` y `4a957c0` | RNF-06 | Prueba de carga y pruebas de herramientas | Cerrado | Reconstruido |
| SC-006 | 2026-12-14 | Preventivo (trazabilidad) | Se cerraron los huecos de la matriz de trazabilidad y el CI pasó a fallar si un requisito crítico queda sin prueba | CI-TRZ-01, CI-CFG-03, CI-TST-05 | `feature/TRAZ-huecos` | merge `6958b9f` | RNF-11 | `pnpm trace:matrix` con 0 huecos | Cerrado | Reconstruido |
| SC-007 | 2026-12-24 | Perfectivo (calidad) | Evaluación ISO 25010 y 4 bloques de mejora: fiabilidad de la base de datos y respaldo, correcciones de SonarCloud y del bloqueo del CI, contenedores sin privilegios, ESLint y cobertura con umbral de 85 % | CI-CFG-02, CI-CFG-03, CI-COD-04, CI-CNF-02, CI-DOC-01 | `feature/CAL-iso25010` y 4 ramas `feature/CAL-*` | merges `df3f686` y `8df2bf1` | RNF-01, RNF-05, RNF-10 | `pnpm verificar` y CI en verde | Cerrado | Reconstruido |
| SC-008 | 2026-12-24 | Correctivo (hallazgo H-01) | RN-05 dice «menos de 15 minutos» y el código aceptaba la simulación de 15:00 exactos; la política pasó a `>=` | CI-COD-01, CI-TST-05 | `feature/ESP-regla-vigencia-simulacion` | `a76b166` | RN-05, R-01 | TC-1100, motor estadístico de uso (defecto `vigencia-inclusiva`) | Cerrado | Registrado al hacerlo |
| SC-009 | 2026-12-24 | Correctivo (hallazgo H-03) | El catálogo de requisitos no decía que el objetivo debe diferir de la apertura actual (RN-04), pero el código ya lo rechazaba; se corrigió el catálogo | CI-REQ-01, CI-ESP-01 | `feature/ESP-especificacion-formal` | `6e88020` | RN-04 | TC-1101 a TC-1104 | Cerrado | Registrado al hacerlo |
| SC-010 | 2026-12-24 | Correctivo | Las trazas binarias de contraejemplo de TLC (`*_TTrace_*`, 112 archivos) se versionaron por error junto con el modelo; se eliminaron, se ignoran en Git y el ejecutor las borra | CI-MOD-01, CI-MOD-03, CI-CFG-05 | `feature/CLEAN-expediente-cleanroom` (se incluyó aquí) | commit de este bloque | RNF-13 | `pnpm modelo:verificar` deja el directorio limpio | Cerrado al fusionar | Registrado al hacerlo |
| SC-015 | 2026-12-24 | Perfectivo | El catálogo de métricas pasa de 8 borradores a 15 métricas con fórmula, fuente, umbral, decisión y naturaleza del dato; la antigua M-05 (siempre cumplía) se sustituye por la disponibilidad de la función de nivel; se agrega la calculadora y los resultados | CI-MET-01 | `feature/MET-metricas-producto` | commit de este bloque | RNF-04, RNF-11 | TC-1128 a TC-1132 | Cerrado al fusionar | Registrado al hacerlo |
| SC-016 | 2026-12-24 | Perfectivo (trazabilidad) | Matriz maestra de 10 columnas generada desde los artefactos, con huecos y contradicciones; la matriz de riesgos declara ahora qué requisitos relaciona cada riesgo (sección 3.1) | CI-TRZ-01, CI-SEG-01, CI-MET-01 | `feature/TRZ-matriz-maestra` | commit de este bloque | RNF-11, RF-07 | TC-1133 a TC-1137 | Cerrado al fusionar | Registrado al hacerlo |
| SC-017 | 2026-12-24 | Correctivo-preventivo (incidente) | Análisis de REQ-C02 con un modelo TLA+ que extiende el de LB-1 sin modificarlo: contradicciones con RN-02 y RN-04 demostradas, regla revisada verificada y mutantes detectados. Sin cambio de código | CI-MOD-01, CI-MOD-02, CI-MOD-03 | `feature/INC-req-c02-modelo` | commit de este bloque | REQ-C02, REQ-C01, RN-02, RN-04 | TC-1138 a TC-1141 | Cerrado al fusionar | Registrado al hacerlo |
| SC-018 | 2026-12-24 | Adaptativo (incidente) | REQ-C02: apertura de emergencia al 80 %. Excepción acotada a RN-02 (solo con emergencia declarada y vigente, tope de 80 %), paso de emergencia de 80 puntos (RN-04), emergencia declarada por INGENIERO o ADMIN con justificación y caducidad de 60 min. Tabla `emergencias_estructurales` y columna `maniobras_compuertas.emergencia_id` (`04_emergencia.sql`). RN-05, RN-06, RN-03, RN-13 y RN-14 sin cambios | CI-COD-01, CI-COD-02, CI-COD-03, CI-COD-04, CI-COD-07, CI-REQ-01, CI-SEG-01 | `feature/REQ-C02-apertura-emergencia` | commit de este bloque | REQ-C02, REQ-C01, RN-02, RN-04, R-19 | TC-1142 a TC-1167 | Cerrado al fusionar; va en LB-2 | Registrado al hacerlo |
| SC-019 | 2026-12-24 | Adaptativo (cambio de emergencia) | RFC-001: verificación en dos pasos (TOTP, RFC 6238) obligatoria para solicitar, autorizar y ejecutar maniobras y declarar emergencias. Agregado FactorMfa (dominio), puertos `GestionMfa` y `ExigirMfa`, secreto cifrado AES-256-GCM, códigos de recuperación de un solo uso, ventana de 10 min, bloqueo de 15 min tras 5 fallos, restablecimiento solo por ADMIN (permiso `MFA_RESTABLECER`). Tabla 16 `mfa_tokens` (`05_mfa.sql`). El escenario de integración pasó a usar un archivo de partida congelado de LB-1 | CI-COD-01, CI-COD-02, CI-COD-03, CI-COD-04, CI-DB-01, CI-DB-03, CI-CON-01, CI-COD-07, CI-SEG-01 | `feature/RFC-001-mfa` | commit de este bloque | RFC-001, R-18 | TC-1168 a TC-1192 | Cerrado al fusionar; va en LB-2 | Registrado al hacerlo |

## 2. Solicitudes abiertas o planificadas

| ID | Tipo | Descripción | Elementos que tocaría | Línea base | Decisión | Estado |
|---|---|---|---|---|---|---|
| REQ-C02 (incidente) | Adaptativo, requisito contradictorio | Apertura de emergencia al 80 % por riesgo de colapso estructural, que contradice RN-02 (más de 40 % exige evacuación) y RN-04 (paso máximo de 20). El modelo formal ya muestra el punto de contacto: hallazgo H-04 y límite L-1 | CI-REQ-01, CI-ESP-01, CI-MOD-01, CI-COD-01, CI-TST-05 | LB-1.1 (`v1.1.0`) | Pendiente: informe del requisito contradictorio (bloque 11) | Planificada |
| RFC-001 | Emergencia | MFA en operaciones críticas, tabla 16 `mfa_tokens` | CI-COD-02, CI-DB-01, CI-DB-03, CI-CON-01, CI-COD-07, CI-SEG-01, CI-MET-01 | LB-2 (`v2.0.0`) | Implementado: ver SC-019 | Implementada |
| SC-011 | Perfectivo | H-05: comparar los parámetros cuando se repite una clave de idempotencia y responder conflicto | CI-COD-01, CI-ESP-01 | LB-1 o posterior | **Aplazada**: riesgo bajo, la decisión es del responsable | Abierta |
| SC-012 | Perfectivo | La meta M-03 (máximo 10 % de aperturas manuales) no es alcanzable con la probabilidad de pérdida de ACK del simulador (esperado 11.68 %). Decidir si se ajusta la meta o el simulador | CI-MET-01, CI-SIM-01, CI-CNF-01 | LB-1 | Pendiente de decisión | Abierta |
| SC-013 | Preventivo | Activar la protección de la rama `main` en GitHub | Ninguno (configuración externa) | LB-1 | Recomendada | Abierta |
| SC-014 | Preventivo | Integración de la base de datos en el CI: el paso «integration» no ejecuta pruebas | CI-CFG-03, CI-TST-05 | LB-1 | Planificada (bloque 14) | Planificada |

## 3. Tipos de cambio

| Tipo | Cuándo se usa |
|---|---|
| Correctivo | Corrige un defecto o una inconsistencia |
| Preventivo | Reduce un riesgo sin que haya fallado nada |
| Perfectivo | Mejora una cualidad (rendimiento, mantenibilidad) sin cambiar lo que hace |
| Adaptativo | Responde a un cambio externo (requisito nuevo, entorno) |
| Emergencia | Cambio crítico posterior a una línea base, con análisis de impacto más corto |

## 4. Escenario de integración controlada

Se documenta en `docs/07-scm/escenario-integracion.md`, con la transcripción en `docs/07-scm/evidencias/escenario-integracion.txt`. Es un escenario reproducible en un repositorio temporal, no un cambio del proyecto.
