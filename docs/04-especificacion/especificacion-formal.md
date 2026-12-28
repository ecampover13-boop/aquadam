# Especificación formal de los requisitos críticos (Fase 4, RF-05, RF-06)

Elemento de configuración: **CI-ESP-01** · Estado: borrador para LB-1 · Código analizado: `develop` + `fix(gate-control)` de RN-05 (TC-1100).
Alcance: los requisitos críticos del proceso de maniobra de compuertas (RF-06), del agregado `Maniobra` y `Compuerta`
(`apps/api/src/modules/gate-control/domain`). Este documento alimenta el modelo formal de la Fase 5 (`docs/05-modelo-formal`, bloque siguiente).

## 1. Requisitos críticos que se formalizan

| ID | Requisito en lenguaje natural (catálogo) | Por qué es crítico |
|---|---|---|
| **REQ-C01 / RN-02** | Una apertura objetivo mayor a 40 % exige evacuación confirmada en las zonas aguas abajo. Se verifica al solicitar, al autorizar y al ejecutar | Una apertura grande sin evacuar inunda zonas habitadas |
| **RN-06 y RN-05** | Quien solicita no puede autorizar. Para autorizar se requiere una simulación de menos de 15 minutos | Control cruzado y decisión con datos frescos |
| **RN-14 / RNF-12** | Sin ACK del actuador en N segundos (30) la maniobra pasa a apertura manual y se notifica al operador | La compuerta no puede quedar en estado desconocido |
| **RN-03, RN-04, RN-13** | Una maniobra activa por compuerta; variación máxima de 20 puntos; una compuerta fuera de servicio no admite maniobras remotas | Evitan órdenes contradictorias y ondas de crecida bruscas |

Son 4 grupos con 8 reglas: más de los 3 requisitos que exige la Fase 4.

## 2. Notación y modelo de estado

Notación matemática simple. Los porcentajes son enteros. `x'` es el valor de `x` después de la operación; `ESTADO(x)` es el estado de la entidad `x`.

**Constantes** (`REGLAS_MANIOBRA`, `apps/api/src/modules/gate-control/domain/model/reglas.ts`; cambiarlas exige RFC):

| Símbolo | Valor | Regla |
|---|---|---|
| `LIM` | 40 | RN-02 |
| `PASO` | 20 | RN-04 |
| `VIG` | 15 min | RN-05 |
| `ACK` | 30 s (`MANIOBRA_ACK_TIMEOUT_SECONDS`, mínimo 5) | RN-14 |

**Variables de estado**

| Entidad | Variable | Dominio |
|---|---|---|
| Compuerta `c` | `c.apertura` | entero en [0, 100] (RN-01) |
| | `c.estado` | OPERATIVA, EN_MANIOBRA, FUERA_SERVICIO |
| Maniobra `m` | `m.estado` | SOLICITADA, SIMULADA, AUTORIZADA, EN_EJECUCION, EJECUTADA, REQUIERE_MANUAL, CONFIRMADA_MANUAL, RECHAZADA, CANCELADA |
| | `m.anterior`, `m.objetivo` | enteros en [0, 100] |
| | `m.solicitante`, `m.autorizador` | identificador de usuario; `autorizador` nulo hasta autorizar |
| | `m.simuladaEn`, `m.inicioEjecucion` | instante o nulo |
| | `m.modo` | REMOTO, MANUAL_RESPALDO |
| Entorno | `t` | instante actual (reloj inyectado) |
| | `EVAC(e)` | verdadero si las evacuaciones aguas abajo del embalse `e` están confirmadas, evaluado por el puerto `EvacuacionStatusPort` en el instante de cada verificación |

**Predicados auxiliares**

| Predicado | Definición |
|---|---|
| `SUPERA(o)` | `o > LIM` (estricto: 40 % exacto no supera, TC-012) |
| `PASO_OK(a, o)` | `o ≠ a` y `abs(o − a) ≤ PASO` |
| `VIGENTE(s, t)` | `s ≠ nulo` y `t − s < VIG` (estricto desde el hallazgo H-01) |
| `SIN_ACK(m, t)` | `m.estado = EN_EJECUCION` y `t − m.inicioEjecucion ≥ ACK` (inclusivo, TC-033) |
| `SEGURA(m, e)` | `no SUPERA(m.objetivo)` o `EVAC(e)` |

Estados activos (ocupan la compuerta): SOLICITADA, SIMULADA, AUTORIZADA, EN_EJECUCION, REQUIERE_MANUAL. Terminales: EJECUTADA, CONFIRMADA_MANUAL, RECHAZADA, CANCELADA.

**Transiciones permitidas** (`TRANSICIONES` en `maniobra-estado.ts`, congeladas por la prueba `maniobra-estado.test.ts`):
SOLICITADA → SIMULADA, RECHAZADA, CANCELADA · SIMULADA → SIMULADA, AUTORIZADA, RECHAZADA, CANCELADA · AUTORIZADA → EN_EJECUCION, CANCELADA ·
EN_EJECUCION → EJECUTADA, REQUIERE_MANUAL · REQUIERE_MANUAL → CONFIRMADA_MANUAL · los 4 terminales no tienen salida.

## 3. Invariantes del módulo

Una invariante debe cumplirse después de **toda** operación completada. Donde una regla depende de algo que cambia fuera del módulo (la evacuación), se expresa como **restricción de la transición** y no como invariante de estado (sección 3.2).

### 3.1 Invariantes de estado

| ID | Invariante | Requisito | Dónde se impone | Evidencia |
|---|---|---|---|---|
| INV-01 | `c.apertura`, `m.anterior`, `m.objetivo` son enteros en [0, 100] | RN-01 | `AperturaPct.de` (imposible construir otro valor); `CHECK` en BD (`chk_compuerta_apertura`, `chk_maniobra_apertura_*`); Zod | TC-001, TC-062 |
| INV-02 | Para cada compuerta existe como máximo una maniobra con estado activo | RN-03 | caso de uso `solicitar` + índice único parcial en BD | TC-114, TC-054 |
| INV-03 | `m.estado` solo cambia siguiendo `TRANSICIONES`; los terminales son absorbentes | RF-06 | `Maniobra.transitar` es privada y lanza `TRANSICION_INVALIDA` | TC-053, TC-055, prueba de tabla congelada |
| INV-04 | Si `m.autorizador ≠ nulo` entonces `m.autorizador ≠ m.solicitante` | RN-06 | `exigirSegregacion`; `CHECK chk_segregacion` en `01_estructura.sql` | TC-113, TC-117, prueba de sistema 9 |
| INV-05 | Si `m.estado` ∈ {AUTORIZADA, EN_EJECUCION, EJECUTADA, REQUIERE_MANUAL, CONFIRMADA_MANUAL} entonces `m.simuladaEn ≠ nulo` | RN-05 | única entrada a AUTORIZADA es `autorizar`, que exige `VIGENTE` | TC-021, TC-022 |
| INV-06 | `c.estado = EN_MANIOBRA` si y solo si existe una maniobra de `c` en EN_EJECUCION o REQUIERE_MANUAL | RN-14 | `reservarParaManiobra` al iniciar; `aplicarApertura` al cerrar | TC-120, TC-122 |
| INV-07 | `m.estado = EJECUTADA` implica que al cerrar `c.apertura = m.objetivo`; `m.estado = CONFIRMADA_MANUAL` implica `c.apertura` = la apertura verificada por el operador | RF-06 | `confirmarEjecucion` compara y `confirmarManual` aplica | TC-030, TC-032, TC-034 |
| INV-08 | Toda maniobra creada cumple `PASO_OK(m.anterior, m.objetivo)` | RN-04 | `exigirPasoMaximo` al solicitar | TC-014, TC-015, TC-1040 |
| INV-09 | `c.estado = FUERA_SERVICIO` no admite maniobras remotas nuevas ni iniciar ejecución | RN-13 | `exigirDisponibleParaManiobra` | TC-016 |

### 3.2 Restricciones de transición (dependen del entorno)

| ID | Restricción | Requisito |
|---|---|---|
| RES-01 | La transición hacia SOLICITADA, hacia AUTORIZADA y hacia EN_EJECUCION solo ocurre si `SEGURA(m, e)` es verdadero **en ese instante** | REQ-C01 / RN-02 |
| RES-02 | La transición SIMULADA → AUTORIZADA exige `VIGENTE(m.simuladaEn, t)` | RN-05 |
| RES-03 | La transición EN_EJECUCION → REQUIERE_MANUAL por falta de ACK exige `SIN_ACK(m, t)`; por discrepancia exige `apertura reportada ≠ m.objetivo` | RN-14 |
| RES-04 | Toda operación que cambia estado se confirma en una transacción única con su registro de auditoría; las concurrentes se resuelven por versión (bloqueo optimista) | RN-08, RNF-03 |

## 4. Operaciones: precondición y postcondición

Cada operación es un método del dominio. Si una precondición falla, la operación **no cambia nada** (la maniobra y la compuerta quedan como estaban) y el caso de uso audita el intento con su código de error.
El orden de evaluación importa porque determina el error devuelto; se indica.

### OP-1 `Maniobra.solicitar(c, o, u, ctx)` · caso de uso `SolicitarManiobraService`

| | |
|---|---|
| Precondición, en orden | 1. `c.estado ≠ FUERA_SERVICIO` (RN-13) · 2. `o` entero en [0, 100] (RN-01) · 3. `PASO_OK(c.apertura, o)` (RN-04) · 4. `SEGURA` con `EVAC(c.embalse)` (RN-02) · en el caso de uso, antes: no existe maniobra activa de `c` (RN-03) |
| Postcondición | Se crea `m` con `estado' = SOLICITADA`, `anterior' = c.apertura`, `objetivo' = o`, `solicitante' = u`, `autorizador' = nulo`, `simuladaEn' = nulo`, `modo' = REMOTO`, versión 0. `c` no cambia. Se emite `ManiobraCambioEstado(nulo → SOLICITADA)` y se audita |
| Si falla | No se crea `m`; `c.apertura` y `c.estado` no cambian; el intento queda auditado (TC-110) |
| Idempotencia | Con la misma clave, la misma compuerta y la misma apertura se devuelve la maniobra existente sin crear otra (TC-115). Con la misma clave y otra compuerta u otra apertura se responde `IDEMPOTENCIA_CONFLICTO` (409) y no se crea nada (TC-1256; hallazgo H-05, corregido) |

### OP-2 `Maniobra.registrarSimulacion(q, t)`

| | |
|---|---|
| Precondición | `m.estado` ∈ {SOLICITADA, SIMULADA} |
| Postcondición | `estado' = SIMULADA`, `simuladaEn' = t`, caudal simulado `' = q`. Re-simular reinicia la vigencia (TC-022) |

### OP-3 `Maniobra.autorizar(a, ctx)`

| | |
|---|---|
| Precondición, en orden | 1. `m.estado = SIMULADA` (si no, `TRANSICION_INVALIDA`, TC-021) · 2. `a.id ≠ m.solicitante` (`SEGREGACION_FUNCIONES`) · 3. `VIGENTE(m.simuladaEn, t)` (`SIMULACION_REQUERIDA`) · 4. `SEGURA(m, e)` con la evacuación vigente ahora (`APERTURA_EXCEDE_LIMITE_SIN_EVACUACION`, TC-023) |
| Postcondición | `estado' = AUTORIZADA`, `autorizador' = a.id`, `autorizadaEn' = t`. `c` no cambia |
| Si falla | `m` sigue en SIMULADA (criterio de aceptación de RN-06) |

### OP-4 `Maniobra.iniciarEjecucion(c, ctx)`

| | |
|---|---|
| Precondición, en orden | 1. `m.estado = AUTORIZADA` · 2. `c.id = m.compuerta` · 3. `SEGURA(m, e)` con la evacuación de este instante (RN-02, última verificación antes de mover el activo físico) · 4. `c.estado ≠ FUERA_SERVICIO` |
| Postcondición | `m.estado' = EN_EJECUCION`, `inicioEjecucion' = t`, `c.estado' = EN_MANIOBRA`, `c.apertura` sin cambio. La orden sale hacia el actuador |
| Si falla | No se envía la orden. Se evalúa la regla antes de reservar la compuerta, así que `c` queda como estaba (TC-031, TC-112) |

### OP-5 `Maniobra.confirmarEjecucion(c, r, t)` (ACK del actuador)

| | |
|---|---|
| Precondición | `m.estado = EN_EJECUCION`, `c.id = m.compuerta`, `r` entero en [0, 100] |
| Postcondición si `r = m.objetivo` | `m.estado' = EJECUTADA`, `c.apertura' = m.objetivo`, `c.estado' = OPERATIVA`, `finalizadaEn' = t` |
| Postcondición si `r ≠ m.objetivo` | El ACK no se da por bueno: `m.estado' = REQUIERE_MANUAL`, `modo' = MANUAL_RESPALDO`, `c.apertura` sin cambio, `c.estado = EN_MANIOBRA`, se emite `AperturaManualRequerida` (TC-032) |
| Un ACK tardío | Si `m.estado ≠ EN_EJECUCION` falla la precondición y la maniobra **no revierte** su estado (TC-121) |

### OP-6 `Maniobra.marcarRequiereManual(motivo, t)` (vigilante de ACK, cada 5 s)

| | |
|---|---|
| Precondición | `m.estado = EN_EJECUCION` y, para el vigilante, `SIN_ACK(m, t)` (el caso de uso lo reevalúa dentro de la transacción; si el ACK llegó justo antes, no hace nada) |
| Postcondición | `m.estado' = REQUIERE_MANUAL`, `modo' = MANUAL_RESPALDO`, `motivo' = motivo`. `c.estado` sigue EN_MANIOBRA y `c.apertura` no cambia. Se emite `AperturaManualRequerida` hacia el operador y se audita `MANIOBRA_TIMEOUT_ACK` |
| También | Si el actuador está caído al enviar la orden, pasa a manual de inmediato (TC-120) |

### OP-7 `Maniobra.confirmarManual(c, op, v, obs, t)`

| | |
|---|---|
| Precondición | `m.estado = REQUIERE_MANUAL`, `c.id = m.compuerta`, `v` entero en [0, 100] (apertura física verificada) |
| Postcondición | `c.apertura' = v` (la realidad física manda, aunque difiera del objetivo), `c.estado' = OPERATIVA`, `m.estado' = CONFIRMADA_MANUAL`, `confirmadaManualPor' = op`. Si `v ≠ m.objetivo`, el motivo registra la discrepancia (TC-034) |

### OP-8 `Maniobra.rechazar(motivo, t)` y `cancelar(motivo, t)`

| | |
|---|---|
| Precondición de `rechazar` | `m.estado` ∈ {SOLICITADA, SIMULADA} y quien rechaza es distinto del solicitante (se impone en el caso de uso `CerrarManiobraService`, TC-117) |
| Precondición de `cancelar` | `m.estado` ∈ {SOLICITADA, SIMULADA, AUTORIZADA}. Una vez EN_EJECUCION no se puede cancelar: solo terminar o pasar a manual (TC-055) |
| Postcondición | `m.estado'` terminal (RECHAZADA o CANCELADA), `motivo' = motivo`. `c` no cambia |

## 5. Matriz Requisito → Operación → Precondición → Postcondición → Invariante → Restricción → Evidencia

| Requisito | Operación | Precondición (resumen) | Postcondición (resumen) | Invariante | Restricción | Evidencia |
|---|---|---|---|---|---|---|
| REQ-C01 / RN-02 | OP-1 solicitar | `SEGURA(m, e)` | maniobra SOLICITADA; si falla, `c` intacta y auditado | INV-01, INV-02 | RES-01, RES-04 | TC-011, 012, 013, 110, 910; prueba de sistema 8 |
| REQ-C01 / RN-02 | OP-3 autorizar | `SEGURA(m, e)` con evacuación vigente | AUTORIZADA; si falla sigue SIMULADA | INV-03, INV-05 | RES-01 | TC-023, 111 |
| REQ-C01 / RN-02 | OP-4 iniciar ejecución | `SEGURA(m, e)` justo antes de mover el activo; se evalúa antes de reservar | EN_EJECUCION y `c.estado' = EN_MANIOBRA`; si falla, orden no sale y `c` intacta | INV-06 | RES-01 | TC-031, 112 |
| RN-06 | OP-3 autorizar | `autorizador ≠ solicitante` | `autorizador' ≠ solicitante` | INV-04 | RES-04 | TC-113, 040; prueba de sistema 9 |
| RN-06 | OP-8 rechazar | quien rechaza ≠ solicitante | RECHAZADA | INV-04 | RES-04 | TC-117 |
| RN-05 | OP-3 autorizar | `VIGENTE(simuladaEn, t)`, frontera estricta | AUTORIZADA | INV-05 | RES-02 | TC-021, 022, 1100 |
| RN-14 / RNF-12 | OP-6 vigilante | `SIN_ACK(m, t)` con `t − inicio ≥ 30 s` | REQUIERE_MANUAL; `c` sigue EN_MANIOBRA; aviso al operador | INV-03, INV-06 | RES-03, RES-04 | TC-033, 121, 912; prueba de sistema 10 |
| RN-14 / RNF-12 | OP-5 ACK | `m.estado = EN_EJECUCION`; si `r ≠ objetivo` no se acepta | EJECUTADA, o REQUIERE_MANUAL si hay discrepancia | INV-07 | RES-03 | TC-030, 032, 121 |
| RN-14 / RNF-12 | OP-7 confirmar manual | `m.estado = REQUIERE_MANUAL` | CONFIRMADA_MANUAL; `c.apertura' = v` verificada | INV-06, INV-07 | RES-04 | TC-034, 122 |
| RN-03 | OP-1 solicitar | no hay maniobra activa en `c` | como máximo 1 activa por compuerta | INV-02 | RES-04 | TC-114, 054 |
| RN-04 | OP-1 solicitar | `PASO_OK(c.apertura, o)` | `abs(objetivo − anterior) ≤ 20` y `≠ 0` | INV-08 | — | TC-014, 015, 1040 |
| RN-13 | OP-1, OP-4 | `c.estado ≠ FUERA_SERVICIO` | no se crea ni se inicia | INV-09 | — | TC-016 |

## 6. Correspondencia entre requisito y comportamiento especificado

Se demuestra por construcción, no solo por pruebas. La entrada a cada estado tiene una única operación (`Maniobra.transitar` es privada):

| Estado destino | Única operación que entra | Verificación realizada antes |
|---|---|---|
| SOLICITADA | OP-1 `solicitar` | RN-13, RN-01, RN-04, RN-02 |
| SIMULADA | OP-2 `registrarSimulacion` | estado previo |
| AUTORIZADA | OP-3 `autorizar` | RN-06, RN-05, RN-02 |
| EN_EJECUCION | OP-4 `iniciarEjecucion` | RN-02, RN-13 |
| EJECUTADA | OP-5 `confirmarEjecucion` (ACK coincide) | apertura reportada = objetivo |
| REQUIERE_MANUAL | OP-5 (discrepancia) y OP-6 (falta de ACK) | RN-14 |
| CONFIRMADA_MANUAL | OP-7 `confirmarManual` | estado previo |
| RECHAZADA, CANCELADA | OP-8 | segregación (solo rechazar) |

**Argumento para REQ-C01.** Afirmación: ninguna maniobra con `SUPERA(objetivo)` entra a EN_EJECUCION sin `EVAC` verdadero en el instante de la verificación.
La única entrada a EN_EJECUCION es OP-4; OP-4 evalúa `exigirEvacuacionSiSuperaLimite` antes de cambiar nada; la tabla de transiciones no ofrece otro camino (TC-053 verifica que desde todo estado activo se llega a un terminal y la tabla está congelada por prueba).
Esto reduce el riesgo a una sola ventana, descrita en el límite L-1.

**Argumento para RN-14.** Afirmación: una maniobra no puede quedar indefinidamente en EN_EJECUCION. El vigilante revisa cada 5 s y fuerza REQUIERE_MANUAL en 30 s; REQUIERE_MANUAL solo sale por OP-7. La compuerta permanece EN_MANIOBRA (INV-06) hasta que una persona confirma. La propiedad de vivacidad «todo estado activo llega a un terminal» depende de que exista un operador de campo: se verifica en el modelo con supuesto de equidad (Fase 5).

## 7. Ambigüedades e inconsistencias detectadas

| ID | Hallazgo | Tipo | Resolución | Estado |
|---|---|---|---|---|
| H-01 | RN-05 dice «menos de 15 minutos» y el código aceptaba la simulación de 15:00 exactos | Inconsistencia código-requisito | Se adopta el requisito (frontera estricta); se corrigió la política y se añadió la prueba TC-1100 | **Corregido** |
| H-02 | «Evacuación confirmada en las zonas aguas abajo» no define qué zonas ni qué significa confirmada | Ambigüedad | `EVAC(e)` es el puerto `confirmadaAguasAbajo(embalse)`: exige **todas** las zonas de riesgo MEDIO y ALTO con alerta confirmada; sin zonas registradas es falso (ADR-04). Una alerta se confirma con 80 % de entregas o con justificación escrita (RN-10) | **Resuelto** (TC-602, ADR-04) |
| H-03 | RN-04 solo habla de «variación máxima de 20 puntos»; el código también rechaza `objetivo = apertura actual` (`SIN_CAMBIO_DE_APERTURA`) | Omisión del requisito | La especificación incluye `o ≠ a` en `PASO_OK`; se reflejó en el catálogo de requisitos (RN-04) | **Corregido** |
| H-04 | `confirmarManual` registra la apertura física verificada sin aplicar RN-02 ni RN-04: puede dejar la compuerta sobre el 40 % sin evacuación o con un salto mayor de 20 | Posible contradicción entre reglas | Decisión de diseño: confirmar es registrar un hecho, no autorizar una orden; «la realidad física manda». Debe quedar auditado y notificado. Es el punto de contacto con el incidente REQ-C02 y se tratará en el informe del requisito contradictorio | **Documentado, sin cambio de regla;** control compensatorio implementado el 2026-12-26: alerta `AperturaFisicaFueraDeRegla` (SC-025) |
| H-05 | `solicitar` devuelve la maniobra previa si la clave de idempotencia coincide, sin comparar compuerta ni objetivo | Ambigüedad | Un reintento con otro cuerpo recibe una maniobra distinta de la que pidió. Riesgo bajo: las claves las genera el cliente por solicitud. **Corregido el 2026-12-28 (SC-045):** si la clave se repite con otra compuerta u otra apertura se responde `IDEMPOTENCIA_CONFLICTO` (409) y no se entrega la maniobra previa; el reintento idéntico sigue devolviendo la misma (TC-115, TC-1256) | **Corregida** |
| H-06 | Tres convenciones de frontera distintas: RN-02 estricto (`> 40`), RN-05 estricto (`< 15`), RN-14 inclusivo (`≥ 30 s`) | Riesgo de interpretación | Quedan fijadas en los predicados `SUPERA`, `VIGENTE`, `SIN_ACK` y probadas con TC-012, TC-1100 y TC-033 | **Resuelto** |

## 8. Límites de la especificación

1. **L-1 Ventana tras la última verificación.** Si la evacuación se revoca después de OP-4, la orden ya enviada no se retira (una maniobra EN_EJECUCION no se cancela, TC-055). La regla protege la decisión de iniciar, no el movimiento en curso.
2. **L-2 La verdad de `EVAC`.** La especificación supone que el dato de evacuación es correcto; lo confirma una persona (RN-10).
3. **L-3 Reloj.** Los predicados de tiempo usan el reloj inyectado del servidor; no se modela la desincronización con el actuador.
4. **L-4 Alcance.** No se formalizan RN-07, RN-09 ni RN-11; las cubren pruebas unitarias y quedan fuera de las 4 reglas críticas.

## 9. Propiedades que pasan al modelo formal (Fase 5)

| ID | Propiedad | Tipo | Origen |
|---|---|---|---|
| P-01 | Toda entrada a EN_EJECUCION cumple `SEGURA(m, e)` en ese paso | Seguridad | RES-01 |
| P-02 | Si hay autorizador, es distinto del solicitante | Seguridad | INV-04 |
| P-03 | Como máximo una maniobra activa por compuerta | Seguridad | INV-02 |
| P-04 | Los estados terminales no tienen salida | Seguridad | INV-03 |
| P-05 | `c.apertura` solo cambia al entrar a EJECUTADA o CONFIRMADA_MANUAL | Seguridad | INV-07 |
| P-06 | `c.estado = EN_MANIOBRA` si y solo si hay una maniobra EN_EJECUCION o REQUIERE_MANUAL | Seguridad | INV-06 |
| P-07 | `abs(objetivo − anterior) ≤ 20` en toda maniobra | Seguridad | INV-08 |
| P-08 | Con equidad del vigilante y del operador, toda maniobra activa llega a un estado terminal | Vivacidad | RN-14 |
| P-09 | Ningún estado de la tabla es inalcanzable desde SOLICITADA | Alcanzabilidad | INV-03 |
