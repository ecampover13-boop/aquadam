# Auditoría de cumplimiento — «Proyecto de Final» (documento del curso) vs. AquaDam Control

Elemento de configuración: CI-DOC-01 · Fecha: 2026-12-24 · Versión evaluada: `develop` @ `8df2bf1` (último tag: `v0.2.0`; `v1.0.0` aún no existe).
Fuente de los requisitos: `Proyecto_Final.docx` (secciones 5 a 15). Criterio aplicado, el del propio documento: **sin evidencia verificable, el requisito no está demostrado** (sec. 12).

Leyenda: ✅ cumple con evidencia · 🟡 cumple en parte (falta evidencia o completar) · ❌ no existe · ⚠ existe pero contradice lo exigido.

> **DOCUMENTO HISTÓRICO (2026-12-24).** Esta auditoría es el contraste inicial con el curso, hecho antes de la línea base LB-1. Casi todo lo que marca como faltante (matriz de riesgos, Cleanroom, modelo formal, RFC de MFA, requisito contradictorio, informe final, tags y líneas base) se hizo después. **El estado vigente está en `docs/11-informe-final/informe-final.md` (sección 16, dictamen e incumplimientos) y en `docs/10-matriz/matriz-maestra.md`; la versión entregada es `v2.1.2`.** No se reescribe para conservar la trazabilidad de lo que se detectó entonces.

## 0. Veredicto

**Hoy el proyecto NO cumple lo que pide el documento.** El *software* (sec. 14) está en buen estado: casi todos los RF y RNF mínimos están implementados y probados.
Lo que falta es la mayor parte del *expediente de ingeniería* (sec. 5, 6, 7, 8, 9 y 10), que es el núcleo evaluable («no se evaluará únicamente la existencia de documentos… el núcleo es la consistencia»).

| Bloque del documento | Estado |
|---|---|
| 14.2 RF-01..RF-14 (software) | 🟡 13 ✅ y RF-13 🟡; además el APK no comparte servicios (ver 14.1) |
| 14.3 RNF-01..RNF-13 | 🟡 5 ✅, 7 🟡 y 1 ⚠ (RNF-06; ver §3) |
| 14.4 técnicos/arquitectura | 🟡 7 de 9 |
| 14.5 móvil | 🟡 el APK entregable corre en modo demo y no está probado en Android |
| 14.6 seguridad exigible | 🟡 6 de 7 ✅; falta documentar riesgos residuales |
| 15.7 pruebas exigibles | 🟡 |
| Fases 1–10 | ❌ 1, 3, 4, 5, 8 · 🟡 2, 6, 7, 9, 10 |
| Incidente contradictorio y cambio de emergencia (sec. 6 y 7) | ❌ |
| Entregables sec. 9 | Casi todos ❌ o 🟡; ver §4 |
| Informe final (sec. 10) y defensa | ❌ |

## 1. Fases (sec. 5)

| Fase | Producto exigido | Estado | Qué existe | Qué falta (entregable concreto) |
|---|---|---|---|---|
| 1 Seguridad | Matriz Activo→Amenaza→Vulnerabilidad→Riesgo→Control→Evidencia y Etapa→Riesgo→Práctica→Evidencia | ❌ | Los controles están en el código (Argon2id, HMAC con nonce, JWT, cadena de hashes, límites de tasa, contenedores sin root) | `docs/02-seguridad/matriz-riesgos.md`. **El catálogo cita `docs/02-seguridad` y esa carpeta no existe** (referencia rota, RNF-01). Priorización justificada y riesgos residuales |
| 2 Confiabilidad | Matriz Fallo→Frecuencia→Impacto→Recuperación→Indicador, cálculos, diagnóstico | 🟡 | `apps/simulator/src/confiabilidad.mjs` (MTTF/MTTR/MTBF), monitor `pnpm disponibilidad`, RN-14 | Ejecutar con datos controlados, **guardar resultados** y redactar el informe cuantitativo con la matriz y el diagnóstico (qué componente amenaza más y acciones que no dependan de un solo indicador) |
| 3 Cleanroom | Expediente Incremento→Especificación→Diseño→Verificación→Certificación + comparación | ❌ | Nada (la palabra solo aparece en un comentario de pruebas) | Expediente del módulo `gate-control` (maniobra) y análisis comparativo frente a detectar-y-corregir |
| 4 Formalización | ≥ 3 requisitos críticos con estados, operaciones, pre/postcondiciones, invariantes y restricciones | ❌ | 3 criterios de aceptación en Given/When/Then (REQ-C01, RN-06, RN-14); lógica ya en `reglas.ts` y las políticas | Matriz Requisito→Operación→Pre→Post→Invariante→Restricción→Evidencia, con ambigüedades detectadas y su resolución |
| 5 Modelo formal | Modelo, propiedades, estados inválidos/inalcanzables, contraejemplos, matriz Requisito→Propiedad→Verificación→Resultado→Evidencia | ❌ | Diagrama de estados de la maniobra (`arquitectura.md` §3) y una prueba de alcanzabilidad (`maniobra-estado.test.ts`) | Modelo en un formalismo reconocido (propuesta: TLA+ con TLC, hay JDK 25 en la máquina; alternativa Alloy 6), propiedades con resultado de verificación guardado |
| 6 SCM | Plan de GC, inventario de CI, estructura de líneas base | 🟡 | `docs/07-scm/inventario-ci.md` | Está todo en «Borrador» y no incluye `packages/consola`, `apps/mobile`, `infra/` de respaldo ni los scripts de medición. Falta el **Plan de GC** (nomenclatura, responsables, criterios de creación/aprobación de líneas base, cómo se preserva la integridad) |
| 7 Repositorio y cambios | Repositorio, estrategia de ramas/commits/tags, solicitudes de cambio, **un conflicto de integración controlado**, historial reconstruible | 🟡 | Git real (113 commits), estrategia en `CLAUDE.md`, tags `v0.1.0` y `v0.2.0`, plantillas de RFC/defecto/requisito/PR, CHANGELOG | Registro de solicitudes de cambio (solo existe la plantilla), escenario de conflicto documentado, y poder reconstruir cada línea base. **Falta el tag `v1.0.0` (LB-1)** |
| 8 Cambio de emergencia | RFC→Impacto→Decisión→Modificación→Versión→Prueba→Evidencia→Nueva línea base | ❌ | RFC-001 (MFA) reservado a propósito; tabla `mfa_tokens` no creada | Implementarlo **después** de LB-1 (CLAUDE.md regla 6): RFC, análisis de impacto, decisión, código, regresión, antes/después de métricas, `v2.0.0` |
| 9 Métricas | Catálogo, hoja de resultados, perfil cuantitativo, comparación antes/después | 🟡 | `docs/09-metricas/catalogo-metricas.md` (M-01..M-08, en «borrador») y herramientas de medición | Resultados reales por métrica (hoja de cálculo), perfil cuantitativo, comparación antes/después del RFC, y retirar o justificar las que no llevan a decisión |
| 10 Matriz de evidencia | Requisito→Riesgo→Control→Especificación→Modelo→Prueba→Configuración→Versión→Métrica→Evidencia + dictamen | 🟡 | `pnpm trace:matrix` (Requisito→código→prueba, 44 requisitos, 0 huecos) | Ampliar a las 10 columnas (riesgo, control, especificación, modelo, CI/versión, métrica, evidencia) y emitir el dictamen técnico |

## 2. Incidente obligatorio y cambio de emergencia (sec. 6 y 7)

| Pieza | Estado | Nota |
|---|---|---|
| Requisito contradictorio (REQ-C02, apertura al 80 % por riesgo de colapso) | ❌ | Reservado, no implementado. Choca con **RN-02** (> 40 % exige evacuación confirmada) y **RN-04** (paso máximo de 20 puntos). El informe debe **demostrarlo con la especificación y el modelo** (fases 4 y 5), no con opinión |
| RFC de MFA | ❌ | Solo planificado. «Sesiones existentes compatibles» y «sin degradar disponibilidad» exigen medir M-01 antes y después |
| Cadena RFC→…→Nueva línea base | ❌ | Depende del tag `v1.0.0` previo y de `v2.0.0` posterior |

⚠ **Riesgo importante:** el documento dice que el requisito y el RFC *se incorporarán* durante el desarrollo y los presenta como ejemplos. Si el docente entrega un texto distinto, hay que adaptar REQ-C02 y RFC-001. Conviene confirmarlo.

## 3. Requisitos mínimos de software (sec. 14)

### 14.1 y 14.2 Funcionales

| ID | Estado | Evidencia / hueco |
|---|---|---|
| RF-01 Autenticación | ✅ | Argon2id, JWT + refresh rotativo (`identity-access`) |
| RF-02 Autorización | ✅ | 5 roles, permisos en el servidor |
| RF-03 Usuarios | ✅ | Alta, suspensión, bloqueo, cambio de rol |
| RF-04 ≥ 5 procesos | ✅ | P1..P5 implementados. P6 (reporte ciudadano), P7, P8 pendientes pero no necesarios para el mínimo |
| RF-05 Reglas | ✅ | RN-01..RN-14 en el dominio, 114 pruebas |
| RF-06 Proceso crítico | ✅ | Maniobra de compuertas |
| RF-07 Trazabilidad | ✅ | Matriz generada, 0 huecos |
| RF-08 Validaciones | ✅ | Zod compartido |
| RF-09 Errores | ✅ | Filtro global sin trazas |
| RF-10 Auditoría | ✅ | Cadena de hashes SHA-256 |
| RF-11 Consultas | ✅ | |
| RF-12 Reportes | ✅ | Panel de indicadores + CSV |
| RF-13 Notificaciones | 🟡 | El aviso al operador se publica pero «falta verificarlo con un cliente»; push FCM a ciudadanos (M5) pendiente |
| RF-14 Integración | ✅ | Open-Meteo con timeout, circuit breaker y caché (TC-1030..1037) |
| Web y móvil comparten servicios (14.1) | ⚠ | **El APK se compila en modo demo** (ejecuta el dominio dentro del teléfono, sin API). Para cumplir «no dos aplicaciones aisladas» el APK entregable debe apuntar al servidor real (URL fija) |

### 14.3 No funcionales

| ID | Estado | Evidencia / hueco |
|---|---|---|
| RNF-01 Seguridad | 🟡 | Controles hechos; **falta la matriz de riesgos** (Fase 1) |
| RNF-02 Confidencialidad | ✅ | Datos de ciudadanos solo INGENIERO/ADMIN |
| RNF-03 Integridad | ✅ | Bloqueo optimista, transacción única, cadena de hashes |
| RNF-04 Disponibilidad | 🟡 | Objetivo definido (99,5 %), monitor listo; **no hay datos de operación** guardados |
| RNF-05 Confiabilidad | 🟡 | Herramienta lista; falta el informe con cálculos |
| RNF-06 Rendimiento | ⚠ | Medido, pero **no cumple la meta propia**: p95 de 307–481 ms con 200 VU (meta 300 ms), en un solo equipo. Decidir: ajustar la meta con justificación o mejorar, y documentarlo como limitación |
| RNF-07 Usabilidad | 🟡 | Maniobra de 4 pasos < 90 s (TC-913); **SUS ≥ 70 sin recoger** (requiere personas) |
| RNF-08 Compatibilidad web | ✅ | e2e en Chromium, Firefox y móvil; 360–1920 px |
| RNF-09 Compatibilidad móvil | 🟡 | Declarado Android 10+; las pruebas son de Chromium emulando un Pixel 7, **no Android real ni emulador** |
| RNF-10 Mantenibilidad | ✅ | `arch:check`, ESLint, cobertura 92 % (umbral 85 %) |
| RNF-11 Trazabilidad | 🟡 | Parcial: sin las columnas de riesgo, control, especificación y modelo |
| RNF-12 Recuperación | ✅ | RN-14 probada (unitaria y sistema completo) |
| RNF-13 Evidencia | 🟡 | El CI publica paquete por ejecución; **falta ligarla a un tag de la versión evaluada** (`v1.0.0`) |

### 14.4 Técnicos, 14.5 móvil, 14.6 seguridad

| Exigencia | Estado | Nota |
|---|---|---|
| Arquitectura documentada y coherente | ✅ | `docs/00-arquitectura/arquitectura.md` + `arch:check` |
| Separación de capas | ✅ | Hexagonal |
| API compartida | ✅ | |
| BD con modelo documentado | 🟡 | Hay SQL y Prisma; no encontré un diagrama entidad-relación en `docs/` |
| Secretos fuera del repo | ✅ | Solo `.env.example`; escaneo de secretos en CI. Aviso: la clave demo pública está escrita en `scripts/servidor.mjs` (SonarCloud la marca) |
| Logging | ✅ | |
| Ambientes diferenciables | ✅ | `compose.{dev,test,eval,servidor}.yml` |
| Instalación reproducible | ✅ | `docs/GUIA-INSTALACION.md` |
| Versión entregada identificable | 🟡 | La API informa commit y versión, pero `v1.0.0` no está creado |
| Móvil: autenticarse y respetar autorización | ✅ | |
| Móvil: ≥ 2 procesos funcionales | 🟡 | Monta toda la consola (maniobra, alertas…), pero los incrementos propios del teléfono M3–M5 están pendientes |
| Móvil: errores de conectividad | 🟡 | Hay cola sin conexión en la base; falta la prueba contra respuestas inválidas |
| Móvil: justificar capacidades | 🟡 | Justificadas en el plan; notificaciones, cámara y offline sin implementar |
| Móvil: pruebas en dispositivos declarados | ❌ | El APK compila pero **no se ha probado en teléfono ni emulador** |
| Seguridad exigible (contraseñas, autorización en servidor, validación, errores, sesión, registro) | ✅ | |
| **Riesgos residuales documentados** | ❌ | Solo en `modelo-hidraulico.md` y el plan móvil |

### 15.7 Pruebas exigibles

| Prueba | Estado | Nota |
|---|---|---|
| Unitarias | ✅ | 114 de dominio, 26 web, 15 móvil |
| Integración | ⚠ | El paso del CI existe, pero `test:integration` **no tiene pruebas** (`jest.integration.config.js` sin casos); la verificación real con BD es manual (`docs/evidencias/sistema-completo/v0.1.0.md`, versión vieja) |
| Sistema (flujos completos) | 🟡 | 10/10 con PostgreSQL real, pero en `v0.1.0`: hay que repetirlo para la versión evaluada |
| Aceptación | 🟡 | Criterios de REQ-C01, RN-06 y RN-14 en pruebas; falta un registro por criterio |
| Seguridad | 🟡 | Auditoría de dependencias, secretos y contenedores; **sin pruebas dinámicas (ZAP) ni de inyección/autorización sistemáticas** |
| Rendimiento/carga | ✅ | `pnpm carga` (ver RNF-06) |
| Recuperación | ✅ | RN-14, simulador de fallos |
| Regresión tras el cambio de emergencia | ❌ | No hay cambio todavía |
| Web: funcionalidad, navegación, compatibilidad | ✅ | 35 e2e |
| Móvil: funcional, conectividad, compatibilidad | 🟡 | 4 e2e en Pixel 7 emulado por Chromium |
| Registro de cada ejecución (versión, ambiente, datos, esperado, obtenido, estado) | 🟡 | JUnit y paquete de CI; falta el formato por caso ligado a la versión evaluada |

### 14.8 y 14.9 Configuración y documentación

| Exigencia | Estado |
|---|---|
| Git, ramas coherentes, commits significativos | ✅ |
| Tags/releases | 🟡 (`v0.1.0`, `v0.2.0`; falta `v1.0.0`) |
| Elementos de configuración identificados | 🟡 (inventario desactualizado, ver Fase 6) |
| Línea base previa y posterior al cambio | ❌ (`v1.0.0` y `v2.0.0`) |
| Registro de cambios con origen, impacto, decisión, artefactos, versión y evidencia | ❌ |
| Catálogo de requisitos con IDs | ✅ |
| Criterios de aceptación de los críticos | ✅ |
| Arquitectura y modelo de datos | 🟡 |
| Matriz de riesgos | ❌ |
| Especificaciones formales | ❌ |
| Modelo y resultados de verificación | ❌ |
| Plan de GC y líneas base | 🟡 |
| Plan de métricas (fórmula, unidad, fuente, umbral, interpretación) | 🟡 (columnas presentes; falta interpretación y resultados) |
| Casos y resultados de prueba | ✅ |
| Matriz maestra | 🟡 |
| Manual de instalación y guía de uso | ✅ instalación · 🟡 guía breve de uso |
| **Informe final con limitaciones, incumplimientos y riesgos residuales** | ❌ |

## 4. Entregables de la sec. 9

✅ Repositorio y control de versiones (parcial en historial de cambios) · 🟡 Expediente técnico, informe de confiabilidad, plan y inventario de GC, métricas, matriz maestra, especificaciones funcionales ·
❌ Modelo de activos/amenazas/riesgos, expediente Cleanroom, modelo formal y verificación, expediente de cambios, informe del requisito contradictorio, informe del cambio de emergencia, informe de certificación, preparación de la defensa.

## 5. Plan para cerrar las brechas (orden por dependencia)

Cada bloque es una rama y un commit, con sus pruebas. Lo marcado (U) lo hace el usuario.

| # | Bloque | Cierra | Depende de |
|---|---|---|---|
| 1 | Matriz de riesgos de seguridad y residuales (`docs/02-seguridad`) | F1, RNF-01, 14.6 | — |
| 2 | Informe cuantitativo de confiabilidad con datos guardados | F2, RNF-04/05 | — |
| 3 | Especificación de 3+ requisitos críticos (pre/post/invariantes) | F4 | — |
| 4 | Modelo formal TLA+ de la maniobra + verificación guardada | F5 | 3 |
| 5 | Expediente Cleanroom de `gate-control` + comparación | F3 | 3, 4 |
| 6 | Plan de GC + inventario actualizado + registro de RFC | F6, F7 | — |
| 7 | Modo servidor real en el APK y pruebas en emulador Android | 14.1, 14.5, RNF-09 | servidor en línea |
| 8 | Reconstruir métricas con resultados y perfil de calidad | F9 | 2 |
| 9 | Matriz maestra de 10 columnas + herramienta | F10, RNF-11 | 1–6, 8 |
| 10 | Cerrar LB-1 y tag `v1.0.0` (U), con paquete de evidencia | RNF-13 | 1–9 |
| 11 | Incidente REQ-C02: contradicción demostrada en el modelo | sec. 6 | 4, 10 |
| 12 | RFC-001 MFA, regresión, antes/después de métricas, `v2.0.0` (U) | F8, sec. 7 | 10, 11 |
| 13 | Informe final y dictamen | sec. 10 | todos |
| 14 | Pruebas de integración reales con BD y SUS con personas | 15.7, RNF-07 | personas |

## 6. Limitaciones que hay que declarar (no se pueden resolver con código)

SUS ≥ 70 requiere usuarios; 30 días de disponibilidad no caben antes de la entrega (declararlo y presentar el monitor con las horas medidas); el ESP32 real no se probó (datos simulados); RNF-06 medido en un único equipo.
