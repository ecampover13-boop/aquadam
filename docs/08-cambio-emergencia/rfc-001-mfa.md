# RFC-001 — Verificación en dos pasos (MFA) en operaciones críticas

Fase 8 y sección 7 del documento del curso. Informe de impacto y tratamiento del cambio de emergencia.
Elemento de configuración: CI-DOC-01 · Línea base de partida: LB-1 (`v1.0.0`) · Línea base resultante: LB-2 (`v2.0.0`) · Registro de cambios: `SC-019` (más `SC-020`).

## 1. La solicitud

| Dato | Valor |
|---|---|
| ID | RFC-001 |
| Texto del cambio (ejemplo del curso) | «El sistema deberá incorporar autenticación multifactor para todas las operaciones críticas. Las sesiones existentes deberán mantenerse compatibles y la modificación no podrá degradar los niveles de disponibilidad comprometidos» |
| Urgencia | Emergencia (cambio posterior a la línea base LB-1) |
| Origen | Riesgo R-18 de `docs/02-seguridad/matriz-riesgos.md`: con un solo factor, robar una contraseña basta para operar compuertas |
| Decisión sobre el alcance | «Todas las operaciones críticas» se interpretó como las 4 que cambian el estado físico o declaran una emergencia: **solicitar, autorizar y ejecutar maniobras, y declarar emergencias**. Lo aprobó el responsable del proyecto el 2026-12-24. Lo que no es crítico (lecturas, simulación, cancelar, levantar una emergencia, el ACK del actuador) no pide MFA |

Si el docente entrega una redacción distinta del RFC, este expediente se adapta; la cadena de evidencia no cambia.

## 2. Cadena completa (sección 7 del curso)

| Eslabón | Qué hay | Dónde está |
|---|---|---|
| RFC | Esta solicitud y la plantilla `.github/ISSUE_TEMPLATE/rfc.md` | este archivo · `docs/07-scm/registro-cambios.md` (RFC-001 y SC-019) |
| Impacto | Secciones 3 y 4 de este archivo | este archivo |
| Riesgo | R-18 pasa de «No implementado» a «Sí»; residual Alto → Medio | `docs/02-seguridad/matriz-riesgos.md` (fila R-18, secciones 3.1, 6 y 7) |
| Decisión | Aprobado por el responsable del proyecto; diseño TOTP con códigos de recuperación | sección 5 de este archivo |
| Cambio | 5 commits en `feature/RFC-001-mfa` y su merge `0423add` | sección 6 |
| Versión | `v2.0.0` (commit `b6f05df`, merge del pull request 10 a `main`) | `docs/07-scm/lineas-base/v2.0.0.manifiesto.json` |
| Verificación | 25 pruebas nuevas (TC-1168 a TC-1192) y regresión completa | secciones 7 y 8 |
| Métrica | Comparación antes y después de las métricas «no debe degradarse» | sección 9 |
| Evidencia | CI de GitHub en verde sobre `main` y sobre el tag, manifiestos y resultados guardados | sección 11 |
| Nueva línea base | LB-2 = `v2.0.0` | `docs/07-scm/inventario-ci.md`, sección 2 |

## 3. Análisis de impacto

| Dimensión | Elementos afectados | Impacto |
|---|---|---|
| Requisitos | RF-01 y RF-02 (autenticación y autorización), RF-06 y REQ-C02 (operaciones críticas) | Se agrega una exigencia previa a las 4 operaciones. No cambia ninguna regla RN |
| Riesgos | R-18 (principal), R-04 (credenciales) | R-18 baja de Alto a Medio. R-04 sigue Medio: la MFA protege solo las operaciones críticas |
| Controles | Nuevo control «verificación en dos pasos» | Se evalúa en el caso de uso, justo después del permiso (regla 6 de `CLAUDE.md`) |
| Especificación y modelo formal | Las 8 operaciones del modelo de la maniobra | **No se modificó el modelo TLA+.** La MFA es una precondición de autenticación previa a la operación y no cambia los estados ni las transiciones de la maniobra. Es una limitación declarada: la MFA no tiene modelo formal propio |
| Código | `identity-access` (dominio `FactorMfa`, caso de uso, controlador, adaptadores), `gate-control` (puerto `MfaPort` en 4 casos de uso), `packages/contracts`, `packages/consola` | CI-COD-01, CI-COD-02, CI-COD-03, CI-COD-04, CI-COD-07, CI-CON-01 |
| Base de datos | Tabla 16 `mfa_tokens` y permiso `MFA_RESTABLECER` | `apps/api/database/05_mfa.sql`, idempotente. **Una base ya creada debe ejecutarlo** |
| Configuración y despliegue | Variable opcional `MFA_CLAVE_CIFRADO` (si falta se deriva de `JWT_ACCESS_SECRET`); `05_mfa.sql` en `crear_todo.psql`, `compose.servidor.yml` y el CI | CI-DB-01, CI-DB-03, CI-CFG-02 |
| Pruebas | 25 nuevas; las 150 de dominio previas siguen pasando | secciones 7 y 8 |
| Métricas | M-01, M-03, M-06 y M-09 (catálogo, sección 5) | sección 9 |
| Usuarios | Todo usuario debe enrolarse una vez para poder operar compuertas | Cambio visible, declarado en `docs/CONTEXTO.md` |

## 4. Qué significan las dos condiciones del RFC

**Sesiones existentes compatibles.** El inicio de sesión, el refresh y el cierre de sesión no cambian. Un token vigente al desplegar `v2.0.0` sigue funcionando para todo lo que no sea crítico. Un usuario sin MFA no pierde su sesión: solo recibe `MFA_REQUERIDO` al intentar una de las 4 operaciones, con el mensaje del catálogo de errores. Una verificación vale 10 minutos y se pierde al iniciar o cerrar sesión.
Evidencia: pruebas de sesión sin modificar (`apps/api/src/modules/identity-access/__tests__/application/sesion.test.ts`), TC-1192 (lo no crítico no consulta la MFA), 35 e2e web y 4 e2e móvil en verde.

**No degradar la disponibilidad.** La MFA agrega una lectura a la tabla `mfa_tokens` en cada operación crítica; no toca lecturas, semáforo público ni sensores. **No se pudo demostrar con una medición** (sección 9): M-01 no tiene datos de operación y M-09 y M-15 no se volvieron a medir después del cambio. Queda como límite declarado, no como afirmación.

## 5. Diseño aprobado

| Decisión | Valor |
|---|---|
| Método | TOTP (RFC 6238): HMAC-SHA1, 6 dígitos, 30 segundos, tolerancia de un intervalo. Compatible con Google Authenticator, Microsoft Authenticator y Authy |
| Validez de una verificación | 10 minutos, por usuario, en el servidor; se pierde al iniciar o cerrar sesión |
| Anti-repetición | Un código no se acepta si su intervalo es igual o anterior al último aceptado |
| Intentos | 5 códigos incorrectos seguidos bloquean 15 minutos (`MFA_BLOQUEADO`), con el mismo criterio que RN-11 |
| Recuperación | 8 códigos `XXXX-XXXX`, de un solo uso; se guardan solo sus hashes SHA-256 y se muestran una vez |
| Secreto | Cifrado con AES-256-GCM antes de guardarse |
| Restablecer | Solo un ADMIN (`MFA_RESTABLECER`), nunca el suyo propio (`AUTOGESTION_NO_PERMITIDA`); cierra las sesiones de la persona y queda auditado |
| Códigos de error nuevos | `MFA_REQUERIDO`, `MFA_NO_VERIFICADA`, `MFA_CODIGO_INVALIDO`, `MFA_BLOQUEADO`, `MFA_YA_ACTIVO` (en `packages/contracts/src/errores.ts`) |
| Endpoints | `GET /api/v1/auth/mfa`, `POST /auth/mfa/enrolar`, `/confirmar`, `/verificar`, `POST /usuarios/:id/mfa/restablecer` |

## 6. Cambio (commits)

| Commit | Contenido |
|---|---|
| `8c65fcb` | Dominio, casos de uso, adaptadores, SQL, Prisma, controlador y conexión con `gate-control` |
| `d6d89e1` | 25 pruebas |
| `ad4eaff` | Pantalla «Seguridad de la cuenta» en la consola; el modo demo declara que no tiene MFA real |
| `bb41202` | El escenario de integración de SCM parte del `reglas.ts` congelado de LB-1 (el archivo vivo ya había cambiado) |
| `1abd10a` | Documentación, riesgo R-18, registro SC-019 y métricas posteriores |
| `0423add` | Merge a `develop` |
| `e5dfdea` y `33d78d4` | Corrección del CI (nombre del artefacto y traer a `develop` los 4 hotfix de `main`); ver `SC-020` |
| `b6f05df` | Merge del pull request 10 a `main`: **línea base `v2.0.0`** |

## 7. Pruebas nuevas (TC-1168 a TC-1192)

| Rango | Qué verifican | Archivo |
|---|---|---|
| TC-1168 a TC-1174 | Dominio: enrolamiento sin confirmar no cuenta, ventana de 10 minutos con frontera estricta, anti-repetición, bloqueo y recuperación | `identity-access/__tests__/domain/factor-mfa.test.ts` |
| TC-1175 a TC-1178 | TOTP con el vector oficial de la RFC 6238, tolerancia de un intervalo, cifrado AES-256-GCM, formato de la URI | `identity-access/__tests__/application/mfa.test.ts` |
| TC-1179 a TC-1186 | Casos de uso: enrolar, confirmar, `exigirVerificado`, anti-repetición, bloqueo de 15 minutos, recuperación y restablecimiento | idem |
| TC-1187 a TC-1192 | Las 4 operaciones críticas exigen MFA y no crean maniobra ni emergencia sin ella; el permiso se evalúa antes; lo no crítico no consulta la MFA | `gate-control/__tests__/application/mfa-operaciones.test.ts` |

## 8. Regresión (el cambio no rompió lo ya validado)

| Verificación | LB-1 (`v1.0.0`) | Después del cambio (`v2.0.0`) |
|---|---|---|
| Dominio y casos de uso | 124 pasan | 175 pasan, 0 fallan |
| Herramientas (CI, medición, matriz) | 72 | 76 |
| Simulador / web / móvil | — / 26 / 15 | 11 / 26 / 15 |
| E2E web / e2e móvil | 35 / 4 | 35 / 4 |
| Cobertura de líneas, ramas, funciones (dominio y aplicación) | 92.59 / 91.44 / 93.66 % | 93.92 / 91.76 / 94.56 % |
| Arquitectura (`pnpm arch:check`) | 4 árboles sin violaciones | 4 árboles sin violaciones |
| Auditoría de configuración | 43 elementos, 0 hallazgos | 43 elementos, 0 hallazgos |
| CI de GitHub | verde | verde en `main` y en el tag `v2.0.0` |

Las 150 pruebas de dominio previas a la MFA (incluidas las de RN-02 a RN-06 y las 26 de REQ-C02) siguen pasando sin modificarse; el único archivo de pruebas de dominio ajustado fue `fakes.ts`, que agrega un `mfa` que aprueba por defecto.

## 9. Métricas antes y después

Comando: `pnpm metricas:comparar docs/09-metricas/resultados/metricas-pre-lb1.json docs/09-metricas/resultados/metricas-post-rfc-001.json`. Resultado: **ninguna métrica protegida se degrada**. Pero hay que leerlo con cuidado:

| Métrica | Antes | Después | ¿Se volvió a medir? | Lectura |
|---|---|---|---|---|
| M-01 disponibilidad | sin datos | sin datos | No hay datos de operación | **No demostrado** |
| M-03 apertura manual | 10.8 % | 10.8 % | No: viene de la campaña simulada de LB-1 | No demuestra nada sobre la MFA |
| M-06 tiempo de evacuación | sin datos | sin datos | No hay alertas reales | **No demostrado** |
| M-09 recuperación de servicios | 2.795 s | 2.795 s | No: valor medido antes del cambio | No demuestra nada sobre la MFA |
| M-07, M-08, M-10 | 100 %, 0, 91.44 % | 100 %, 0, 91.76 % | **Sí**, se recalculan del repositorio | Cumplen |
| M-11, M-12, M-13 | 100 %, 0.99997, 100 % | iguales | Parcial: salen de resultados guardados de LB-1 y no cubren la MFA ni las emergencias | Siguen vigentes solo para lo que miden |

Conclusión honesta: las métricas que se pueden recalcular no empeoraron; **las de disponibilidad y de tiempo de respuesta no se pueden usar como prueba de que la MFA no degrada el servicio**. Para cerrarlo hay que repetir `pnpm carga` y `pnpm disponibilidad` con el servidor real.

## 10. Límites y pendientes de este cambio

1. No se probó con una aplicación autenticadora en un teléfono real.
2. No hay código QR: la pantalla muestra el secreto y la URI como texto.
3. Las pruebas del servicio de MFA usan repositorios en memoria; el SQL se validó a mano en una base temporal y corre en el CI, pero **no hay pruebas de integración de los endpoints nuevos contra PostgreSQL**.
4. El modo demo (consola, APK) no tiene MFA real y lo declara.
5. La MFA no tiene modelo formal propio (sección 3).
6. La restauración de un administrador que pierde su dispositivo exige a otro ADMIN; con un solo ADMIN hay que restablecer por SQL.

## 11. Evidencia

| Evidencia | Ubicación |
|---|---|
| Resultados del CI | GitHub Actions: `ci #25` (`main`) y `ci #26` (tag `v2.0.0`) en verde |
| Manifiestos de las líneas base y su comparación | `docs/07-scm/lineas-base/v1.0.0.manifiesto.json`, `v2.0.0.manifiesto.json`; `pnpm scm:comparar v1.0.0 v2.0.0` |
| Métricas | `docs/09-metricas/resultados/metricas-pre-lb1.*`, `metricas-post-req-c02.*`, `metricas-post-rfc-001.*` |
| Matriz maestra (fila RFC-001) | `docs/10-matriz/matriz-maestra.md` |
| Riesgo | `docs/02-seguridad/matriz-riesgos.md`, fila R-18 |
| Registro de cambios | `docs/07-scm/registro-cambios.md`, SC-019 y SC-020 |
