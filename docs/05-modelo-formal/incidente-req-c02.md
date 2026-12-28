# Incidente REQ-C02 — Apertura de emergencia al 80 %: análisis con el modelo formal

Elemento de configuración **CI-MOD-02** · Modelo: `models/gate-control/GateControlEmergencia.tla` (CI-MOD-01) · Ejecución: `pnpm modelo:verificar -- --c02`

Este documento cubre el **análisis, la decisión y la implementación** del incidente obligatorio (Fase 6 del curso). Las secciones 1 a 4 y 6 son el análisis previo con el modelo, que no cambió el código; las decisiones de la sección 5 las aprobó el responsable el 2026-12-24 y la sección 7 registra cómo se implementaron.

## 1. El incidente

REQ-C02 pide que, ante un riesgo de colapso estructural, se pueda **abrir una compuerta hasta 80 % sin evacuación confirmada**. REQ-C01 / RN-02 dice lo contrario: una apertura objetivo mayor a 40 % **exige** evacuación confirmada, y lo verifica tres veces (solicitar, autorizar, ejecutar). Es una contradicción de requisitos: no se pueden cumplir los dos tal como están escritos.

## 2. Cómo se modeló (sin tocar el modelo de LB-1)

`GateControlEmergencia` **extiende** a `GateControl` (el de la línea base, que no se modificó) y añade dos variables: `emerg` (la emergencia está declarada) y `emI[i]` (la maniobra `i` se solicitó como maniobra de emergencia). Se agregan las operaciones `DeclaraEmergencia`, `LevantaEmergencia`, `SolicitarE`, `AutorizarE` e `IniciarE`. La regla de seguridad revisada es:

> `SeguraE(i)` = el objetivo no supera 40 %, **o** hay evacuación confirmada, **o** (la maniobra es de emergencia **y** la emergencia sigue declarada **y** el objetivo no pasa de 80 %).

Se mantienen RN-06 (autorizador distinto del solicitante), RN-05 (simulación vigente), RN-03, RN-13 y el resto del flujo y de RN-14 sin cambios. Lo único que se relaja es la evacuación (RN-02) y, como se ve abajo, el paso máximo (RN-04).

## 3. Resultados de TLC

| Ejecución | Qué comprueba | Esperado | Resultado | Pasos / estados |
|---|---|---|---|---|
| `c02-contradiccion` | La propiedad P-01 de LB-1 (seguro al avanzar) sobre la especificación con emergencia | Violación | **Violada**: se declara la emergencia y se solicita 60 % sin evacuación (contradicción 1) | contraejemplo de 3 estados |
| `c02-seguridad` | Regla revisada, tope de 80 %, segregación, vigencia, una maniobra activa por compuerta, compuerta en maniobra, paso de emergencia, apertura solo al cerrar, fuera de servicio | Ok | **Se cumple** | 1 976 848 estados distintos |
| `c02-mutante-sin-tope` | Si se quita el tope de 80 %, la propiedad del tope lo detecta | Violación | **Violada** (la prueba detecta el error) | contraejemplo corto |
| `c02-mutante-sin-declaracion` | Si no se vuelve a comprobar que la emergencia siga declarada, la regla revisada lo detecta | Violación | **Violada**: se levanta la emergencia después de solicitar y la maniobra se autoriza igual | 6 estados |
| `c02-vivacidad` | Con las emergencias, ¿toda ejecución sigue terminando (P-08)? | Ok | **Se cumple** en 1 976 848 estados distintos, con equidad del tiempo, el vigilante, el operador y el actuador: la apertura de emergencia no rompe la vivacidad de RN-14 |
| `c02-meta-paso-actual` | Con RN-04 (paso de 20 puntos) ¿se llega a 80 % desde cerrada en **una** maniobra? | Ok (inalcanzable) | **Inalcanzable**: la meta de REQ-C02 choca con RN-04 (contradicción 2) | 1 976 848 estados |
| `c02-meta-paso-relajado` | Con el paso de emergencia en 80 puntos | Violación (alcanzable) | **Alcanzable** en 7 estados: declarar, solicitar 80 %, simular, autorizar por otra persona, iniciar, ejecutar | contraejemplo de 7 estados |

Las salidas completas están en `docs/05-modelo-formal/resultados/c02-*.txt` y el resumen en `resumen-c02.json`.

## 4. Contradicciones y qué cambia

**Contradicción 1 — REQ-C02 contra REQ-C01 / RN-02.** Demostrada por `c02-contradiccion`. No hay forma de conservar RN-02 «tal cual» y permitir la emergencia: hay que **reescribirla** con una excepción acotada.

**Contradicción 2 — REQ-C02 contra RN-04.** Demostrada por `c02-meta-paso-actual` y `c02-meta-paso-relajado`. RN-04 limita cada maniobra a 20 puntos; llegar a 80 % desde cerrada exigiría 4 maniobras seguidas, cada una con simulación y dos personas, en plena emergencia.

**Tensión 3 — REQ-C02 contra RN-05 y RN-06 (analizada, no modelada).** La simulación vigente y las dos personas son el tiempo que una emergencia no tiene. Se propone **mantenerlas**: son el control contra el abuso de la excepción. El costo es demora; se mide al implementarla.

| Elemento | ¿Cambia? | Detalle |
|---|---|---|
| RN-02 / REQ-C01 (`SEGURA`) | **Sí** | Pasa de «≤ 40 % o evacuación» a «≤ 40 %, o evacuación, o emergencia declarada con objetivo ≤ 80 %» |
| P-01, P-01b y RES-01 (seguro al avanzar) | **Sí** | Se reemplazan por `P01E_SeguraAlAvanzar` y `P02E_TopeSinEvacuacion` |
| RN-04 / INV-08 (paso máximo) | **Sí, según decisión D-3** | `Inv08E_Paso`: el paso de una maniobra de emergencia es `PASO_EMERG` |
| RN-06 / INV-04, RN-05 / RES-02, RN-03 / INV-02, INV-05, INV-06, INV-09, P-04, P-05 | No | Se vuelven a verificar y se cumplen sobre el módulo extendido (`c02-seguridad`) |
| RN-14 y P-08 (vivacidad) | No cambia el diseño | **No se volvió a verificar P-08 sobre el módulo extendido**; queda como pendiente de la implementación |

## 5. Decisiones que necesita el responsable (propuesta del análisis)

| Id | Decisión | Propuesta | Alternativa |
|---|---|---|---|
| D-1 | Tope de la excepción | 80 % (lo pide REQ-C02), y nunca más sin evacuación | — |
| D-2 | Quién y cómo se declara la emergencia | Rol INGENIERO o ADMIN, con justificación escrita, auditada en `audit_logs`, y con caducidad | Declaración por un solo rol sin caducidad (más rápido, más abuso posible) |
| D-3 | Paso máximo en emergencia | Relajar RN-04 **solo** para maniobras de emergencia (hasta 80 puntos) | Mantener 20 puntos: la meta se alcanza en 4 maniobras |
| D-4 | RN-05, RN-06, RN-03, RN-13 y RN-14 | Mantenerlas en emergencia | Eximir de simulación (riesgo: ejecutar sin simular) |

## 6. Límites

- El modelo es de **1 compuerta, 2 maniobras y 2 usuarios**; la emergencia es una bandera global, sin rol ni caducidad (D-2 se decide en la implementación, no se modela).
- **Límite L-1 se mantiene y se amplía**: levantar la emergencia con una maniobra ya EN_EJECUCION no la detiene (igual que revocar la evacuación). La regla protege la decisión de iniciar, no el movimiento en curso.
- El modelo no prueba que la declaración de emergencia sea legítima; eso es un control humano y de auditoría.
- Estas ejecuciones demuestran el modelo, no el código; el código se prueba con TC-1142 a TC-1167 (sección 7).

## 7. Implementación (decisiones aprobadas el 2026-12-24)

| Decisión | Aprobada | Dónde está en el código |
|---|---|---|
| D-1 tope de 80 % | Sí | `REGLAS_MANIOBRA.TOPE_APERTURA_EMERGENCIA_PCT` y `exigirAperturaSegura` (`limite-apertura.policy.ts`) |
| D-2 quién declara | Sí: INGENIERO o ADMIN (permiso `EMERGENCIA_GESTIONAR`), justificación de 20 caracteres o más, auditada, caduca a los 60 min | `EmergenciaEstructural`, `emergencia.services.ts`, `emergencias.controller.ts`, tabla `emergencias_estructurales` |
| D-3 paso en emergencia | Sí: hasta 80 puntos solo para maniobras de emergencia | `exigirPasoMaximo(.., esEmergencia)` |
| D-4 RN-05, RN-06, RN-03, RN-13, RN-14 se mantienen | Sí | sin cambios en esas reglas; TC-1151, TC-1160 y TC-1161 lo prueban |

**Cómo se usa:** `POST /api/v1/emergencias` (declarar), `GET /api/v1/emergencias/vigente?embalseId=…`, `POST /api/v1/emergencias/:id/levantar`, y `POST /api/v1/maniobras` con `"emergencia": true`. En una base ya creada se ejecuta `apps/api/database/04_emergencia.sql` (idempotente).

**Pendiente, dicho con claridad:** la pantalla de la consola para declarar y levantar la emergencia no está hecha (el modo demo ya incluye el almacenamiento en memoria); y la prueba contra PostgreSQL real de `04_emergencia.sql` se hizo a mano en un contenedor desechable, no en CI todavía.
