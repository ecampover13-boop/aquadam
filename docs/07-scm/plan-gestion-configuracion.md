# Plan de Gestión de Configuración del Software (Fase 6, RNF-11, RNF-13)

Elemento de configuración **CI-SCM-03**. Versión 1.0 del plan, 2026-12-24. Complementa `inventario-ci.md` (qué se controla), `registro-cambios.md` (qué cambió y por qué) y `lineas-base/` (huellas de cada línea base).

## 1. Propósito y alcance

Garantizar que **requisitos, riesgos, especificaciones, modelos, código, pruebas, documentación y evidencias** del sistema AquaDam Control puedan identificarse, versionarse, cambiarse solo de forma autorizada y reconstruirse tal como estaban en cualquier línea base. Aplica a todo lo que está en el repositorio `ecampover13-boop/aquadam` y a la evidencia que genera el CI.

No cubre: el contenido de la base de datos de producción (tiene su propio respaldo, `docs/respaldo-bd.md`), ni el hardware físico, que no existe en este proyecto (los equipos de campo son simulados).

## 2. Roles y responsabilidades

| Rol | Qué decide o hace | Quién lo desempeña hoy |
|---|---|---|
| Responsable del proyecto (comité de cambios) | Aprueba o rechaza cambios después de una línea base; es el **único** que fusiona en `main` y crea tags | Erick Campoverde |
| Responsable SCM | Mantiene este plan, el inventario, el registro de cambios, los manifiestos y el pipeline | Erick Campoverde |
| Líder de requisitos | Dueño del catálogo y de la especificación | Erick Campoverde |
| Arquitecto | Dueño de la arquitectura, los ADR y las reglas de arquitectura | Erick Campoverde |
| Desarrollador (backend y frontend), QA, responsable de seguridad, de confiabilidad y de datos | Producen y verifican los elementos de su área | Erick Campoverde |
| Asistente de código (Claude Code) | Edita archivos y corre verificaciones en ramas de trabajo. **No hace commit, merge ni push**: eso lo hace siempre el responsable | Herramienta |

**Limitación declarada.** El proyecto lo desarrolla una sola persona, que ocupa todos los roles. Por eso la separación de funciones que pide una gestión de configuración madura (quien cambia no es quien aprueba) se aplica **por mecanismo y no por personas**: el asistente propone, el responsable confirma cada commit; el CI verifica sin intervención humana; y la fusión a `main` pasa por un pull request con CI en verde. Es una mitigación, no un reemplazo de una segunda persona.

## 3. Identificación de la configuración

### 3.1 Elementos de configuración

Un elemento de configuración (CI) es un conjunto de archivos que se versiona, se cambia y se aprueba como una unidad. La lista oficial está en `inventario-ci.md` (43 elementos).

Nomenclatura: `CI-<tipo>-<número de 2 cifras>`.

| Tipo | Significado | Tipo | Significado |
|---|---|---|---|
| REQ | Requisitos | COD | Código de aplicaciones y módulos |
| ARQ | Arquitectura y decisiones | DB | Base de datos |
| SEG | Seguridad | CON | Contratos compartidos |
| CNF | Confiabilidad | SIM | Simulación |
| ESP | Especificación formal | FW | Firmware |
| MOD | Modelo formal | TST | Pruebas |
| CLN | Cleanroom | CFG | Configuración y ambientes |
| MET | Métricas | SCM | Gestión de configuración |
| TRZ | Trazabilidad | HER | Herramientas |
| EVD | Evidencias congeladas | CUM | Cumplimiento |
| DOC | Documentación general | | |

### 3.2 Identificadores que cruzan los elementos

| Identificador | Forma | Dónde nace | Dónde debe aparecer |
|---|---|---|---|
| Requisito | `RF-nn`, `RN-nn`, `RNF-nn`, `REQ-Cnn` | `docs/01-requisitos/catalogo-requisitos.md` | Código (`@req`), pruebas, commits, interfaz (`appReq`) |
| Caso de prueba | `TC-nnnn` | En el nombre de la prueba: `[TC-nnn][ID-REQ] …` | Matriz de trazabilidad, expedientes |
| Riesgo | `R-nn`, activo `A-nn` | `docs/02-seguridad/matriz-riesgos.md` | Controles, informe de confiabilidad |
| Hallazgo de especificación | `H-nn` | `docs/04-especificacion/especificacion-formal.md` | Modelo formal, expediente Cleanroom |
| Solicitud de cambio | `SC-nnn` (cambios hasta la línea base) y `RFC-nnn` (cambios posteriores a una línea base) | `docs/07-scm/registro-cambios.md` | Rama, commits, pull request, CHANGELOG |
| Decisión de arquitectura | `ADR-nn` | `docs/00-arquitectura/arquitectura.md` | Código y documentos afectados |

### 3.3 Versiones y etiquetas

- **Versionado semántico `vX.Y.Z`.** Un tag `vX.0.0` cierra una línea base mayor; `vX.Y.0`, una línea base intermedia; `vX.Y.Z` con Z mayor que 0, una corrección sin cambio de alcance.
- Un **tag es inmutable**: nunca se mueve ni se borra. Una corrección posterior se publica con un tag nuevo.
- Solo el responsable del proyecto crea tags.
- Las líneas base y sus tags están en la sección 2 de `inventario-ci.md`. Hoy existen `v0.1.0` y `v0.2.0`.

### 3.4 Ramas y commits

| Rama | Uso | Reglas |
|---|---|---|
| `main` | Solo versiones que salieron de `develop` y pasaron el CI | Nunca se trabaja ahí. Se fusiona solo por pull request y lo hace el responsable del proyecto |
| `develop` | Integración | Nunca se hace commit directo; se fusiona con `git merge --no-ff` desde una rama de trabajo |
| `feature/<ID>-<tema>` | Una tarea o requisito | Se crea desde `develop`; se borra al fusionarla |
| `hotfix/<ID>-<tema>` | Corrección urgente o cambio posterior a una línea base | Lleva el ID de la solicitud: `hotfix/RFC-001-mfa` |

Commits: `tipo(módulo): descripción [ID]`, en español, con tipos `feat`, `fix`, `refactor`, `test`, `docs`, `ci`, `chore`, `perf`, `security`, `build`. Commits pequeños, separados por tema, con el ID del requisito o de la solicitud.

## 4. Estados de un elemento de configuración

```
Borrador ──► En revisión ──► Aprobado (dentro de una línea base) ──► Obsoleto
   ▲              │                        │
   └──────────────┘ (la revisión devuelve) └─► vuelve a En revisión mediante una solicitud de cambio
```

| Estado | Significado | Quién lo cambia | Condición |
|---|---|---|---|
| Borrador | Se está escribiendo; sin garantías | Responsable del elemento | — |
| En revisión | Completo; se verifica | Responsable del elemento | Sus pruebas y comprobaciones de consistencia pasan |
| Aprobado | Forma parte de una línea base creada | Responsable del proyecto | El tag existe y el manifiesto está guardado |
| Obsoleto | Reemplazado; se conserva por historia | Responsable del proyecto | Hay un sustituto declarado |

## 5. Líneas base

Una **línea base** es un conjunto de versiones de elementos de configuración que se revisó formalmente y que solo cambia por una solicitud de cambio. Se materializa con tres cosas a la vez:

1. un **tag** de Git (`vX.Y.Z`) sobre un commit de `main`;
2. un **manifiesto** `docs/07-scm/lineas-base/<tag>.manifiesto.json`, con la huella SHA-256 de cada elemento de configuración y una huella global;
3. el **paquete de evidencias** de esa versión (skill `evidencia-version`: JUnit, matriz de trazabilidad, capturas, huella del APK).

**Criterios para crear una línea base**
1. `pnpm verificar` en verde (10 de 10 suites de la verificación rápida más los e2e).
2. `pnpm scm:auditar` sin hallazgos.
3. La matriz de trazabilidad sin huecos.
4. Los elementos incluidos están en estado «En revisión» o «Aprobado»; ninguno en «Borrador» si es crítico.
5. El `CHANGELOG.md` describe la versión.
6. Aprobación del responsable del proyecto, que fusiona en `main` y crea el tag.

**Después de crear la línea base**
- `node scripts/scm.mjs manifiesto <tag> --salida docs/07-scm/lineas-base/<tag>.manifiesto.json`.
- Los elementos incluidos pasan a «Aprobado».
- Todo cambio posterior sigue el proceso de la sección 6.

**Qué demuestra un manifiesto.** Que en el tag `vX.Y.Z` el elemento `CI-…` tenía exactamente esa huella. `node scripts/scm.mjs comparar <tagA> <tagB>` dice qué elementos cambiaron, cuáles se mantuvieron y cuáles aparecieron: es la respuesta automática a «¿qué cambió y qué permaneció estable?».

## 6. Control de cambios

### 6.1 Flujo

```
Solicitud ──► Clasificación ──► Análisis de impacto ──► Decisión ──► Implementación ──► Verificación ──► Nueva versión / línea base ──► Cierre
```

| Paso | Qué se hace | Dónde queda |
|---|---|---|
| 1. Solicitud | Se abre una solicitud (plantilla `rfc.md` o `defecto.md`) con ID, origen y urgencia | Issue de GitHub y fila en `registro-cambios.md` |
| 2. Clasificación | Tipo (correctivo, perfectivo, preventivo, adaptativo) y urgencia (normal o emergencia) | Registro |
| 3. Análisis de impacto | Se completan las 8 dimensiones: requisitos, riesgos, controles, especificación y modelo, código, pruebas, configuración y métricas | Plantilla `rfc.md` |
| 4. Decisión | Aceptar, rechazar o aplazar, con justificación técnica | Registro y issue |
| 5. Implementación | Rama `feature/…` o `hotfix/RFC-…`, commits con el ID de la solicitud | Historial de Git |
| 6. Verificación | CI completo, pruebas nuevas con `[TC-nnnn]`, regresión de lo afectado, auditoría de configuración | Artefacto del CI |
| 7. Versión | Pull request con la plantilla; fusión por el responsable; tag y manifiesto si hay línea base | Tag, manifiesto, `CHANGELOG.md` |
| 8. Cierre | Se marca la solicitud como cerrada con el commit y la versión | Registro |

### 6.2 Quién decide

Antes de la primera línea base (`v1.0.0`) el cambio se registra como `SC-nnn` y lo decide el responsable del proyecto al fusionar. **Después** de una línea base todo cambio es un `RFC-nnn` con análisis de impacto completo. Un cambio de emergencia sigue los mismos pasos, con análisis más corto, pero **nunca** se omite el análisis, la verificación ni la nueva línea base.

### 6.3 Qué se registra siempre

Fecha, origen, tipo, descripción, elementos de configuración afectados (IDs del inventario), rama, commit y pull request, requisito, verificación y estado. Ver `registro-cambios.md`.

## 7. Cómo se preserva la integridad de cada tipo de artefacto

| Artefacto | Amenaza a la integridad | Mecanismo | Comprobación automática |
|---|---|---|---|
| Requisitos | Un requisito cambia sin que cambie lo que depende de él | Un solo catálogo con ID; los cambios pasan por solicitud | `pnpm trace:matrix` falla si un requisito crítico queda sin prueba; TC-1101 a TC-1104 comparan la especificación con el catálogo y con el código |
| Modelos | El modelo se aparta del código | La tabla de transiciones y las constantes se comparan | TC-1105 y TC-1106 |
| Código | Violación de arquitectura, defectos, secretos | Pull request y CI | `pnpm arch:check`, ESLint, pruebas de dominio con cobertura mínima de 85 %, escaneo de secretos, análisis de dependencias |
| Pruebas | Una prueba existe pero no se vincula | El nombre lleva `[TC-nnn][ID-REQ]` | La matriz de trazabilidad |
| Documentación | La cifra del documento no coincide con los datos | Los documentos citan datos versionados | TC-1102, TC-1107, TC-1117 y las pruebas de informes comparan texto y datos |
| Evidencias | Se altera o se pierde | Salida de cada ejecución guardada; huella del APK; artefacto del CI | `docs/evidencias/`, manifiestos, TC-1089 a TC-1099 |
| La propia configuración | Un archivo queda fuera del control | El inventario lista todo; la auditoría exige cobertura total | `pnpm scm:auditar` |
| Secretos | Credenciales en el repositorio | `.env` ignorado; `.claude/settings.json` prohíbe leerlo | Escaneo de secretos en el CI |

## 8. Auditoría de configuración

`pnpm scm:auditar` (`scripts/scm.mjs`) hace una **auditoría física**: el inventario describe lo que existe.

| Comprobación | Falla si |
|---|---|
| Nomenclatura | un ID no cumple `CI-<tipo>-<nn>` o se repite |
| Estados | un estado no está entre Borrador, En revisión, Aprobado y Obsoleto |
| Ubicaciones | un elemento no contiene ningún archivo versionado |
| Cobertura | un archivo versionado no pertenece a ningún elemento |
| Dependencias | un elemento depende de uno que no existe, o hay un ciclo |

La **auditoría funcional** (que cada elemento hace lo que dice) la cubren las pruebas y las comprobaciones de consistencia de la sección 7. La auditoría física corre dentro de `pnpm verificar` y `pnpm verificar:rapido`.

## 9. Contabilidad del estado de la configuración

| Pregunta | Respuesta | Fuente |
|---|---|---|
| ¿Qué versión es cada elemento ahora? | Su huella actual | `node scripts/scm.mjs manifiesto HEAD` |
| ¿Qué cambió entre dos versiones? | Lista de elementos modificados, nuevos y sin cambios | `node scripts/scm.mjs comparar <refA> <refB>` |
| ¿Por qué cambió? | Fila del registro y commit | `registro-cambios.md` e historial |
| ¿Qué contiene cada línea base? | Manifiesto y evidencias | `docs/07-scm/lineas-base/`, `docs/evidencias/` |
| ¿Cómo evolucionó el producto? | Historial lineal por merges `--no-ff`, un merge por tarea | `git log --first-parent develop` |
| ¿Cómo se gestiona un conflicto de integración? | Escenario controlado: conflicto, compuerta de calidad, resolución, verificación y marcha atrás | `escenario-integracion.md`, `pnpm scm:escenario` |

## 10. Respaldo y recuperación

- El repositorio remoto de GitHub es la copia principal y cada clon es una copia completa.
- La base de datos tiene respaldo propio con verificación de restauración (`pnpm respaldo`, `pnpm respaldo:verificar`).
- Pendiente: programar el respaldo diario (`docs/respaldo-bd.md`).

## 11. Limitaciones y pendientes declarados

1. **Una sola persona** ocupa todos los roles (sección 2).
2. **La protección de la rama `main` en GitHub no está activada todavía.** Hoy la regla «nada de commits directos» se cumple por disciplina y por el flujo del asistente. Activarla (impedir borrar y forzar, exigir pull request y el check `verify`) es una acción del responsable en GitHub, que no se puede probar desde el repositorio.
3. **Solo existen 2 líneas base** (`v0.1.0` y `v0.2.0`). `v1.0.0` es el cierre de LB-1 y la crea el responsable.
4. Antes del 2026-12-24 los cambios no tenían número de solicitud; se identificaban por rama e ID de requisito. `registro-cambios.md` los **reconstruye desde el historial** y lo indica en cada fila.
5. Los manifiestos de `v0.1.0` y `v0.2.0` se calcularon **después**, a partir del tag. Son comprobables (el tag es inmutable), pero no se generaron en el momento de crear la línea base.
6. `CHANGELOG.md` está en la sección `[Unreleased]`; debe cerrarse al crear `v1.0.0`.

## 12. Trazabilidad del plan

| Requisito del proyecto final | Dónde se cumple |
|---|---|
| Identificar elementos de configuración | `inventario-ci.md`, sección 1 |
| Nomenclatura, responsables, versiones, dependencias y estados | Secciones 2, 3 y 4 de este plan; columnas del inventario |
| Líneas base y criterios de creación y aprobación | Sección 5; `inventario-ci.md`, sección 2 |
| Preservar la integridad de requisitos, modelos, código, pruebas y documentación | Sección 7 |
| Estrategia de ramas, commits, tags e integración | Sección 3.3 y 3.4 |
| Registrar solicitudes de cambio y su trazabilidad | Sección 6; `registro-cambios.md` |
| El historial permite reconstruir la evolución | Sección 9; manifiestos; `registro-cambios.md` |
| Gestionar al menos un conflicto o escenario de integración controlada | `escenario-integracion.md` y su evidencia |
