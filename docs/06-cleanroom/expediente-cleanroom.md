# Expediente Cleanroom del módulo crítico `gate-control` (Fase 3, RF-06, RN-02 a RN-06, RN-14)

Elementos de configuración: **CI-CLN-01** (este expediente), **CI-CLN-02** (`apps/api/src/modules/gate-control/__tests__/cleanroom/`, motor y script de certificación) y **CI-CLN-03** (`docs/06-cleanroom/datos/certificacion.json`).

## 1. Alcance y honestidad del ejercicio

| Pregunta | Respuesta |
|---|---|
| ¿El módulo se construyó con Cleanroom? | **No.** Se construyó con desarrollo guiado por pruebas y corrección de defectos detectados (historial en la sección 8). |
| Entonces, ¿qué es este expediente? | Un **rediseño conceptual** del proceso del módulo con los principios de Cleanroom (prevención de defectos, incrementos, especificación por cajas, verificación de corrección antes de ejecutar, certificación estadística), **aplicado sobre el código existente** para comprobar qué habría cambiado y para certificarlo. |
| ¿Qué es real y medido? | La certificación estadística: 100 000 usos aleatorios ejecutados sobre el código real (sección 6). La verificación de corrección (sección 5) es una revisión escrita y comprobable contra el código. |
| ¿Qué no es? | No es una demostración de ausencia de defectos. No hubo un equipo separado de desarrollo y de certificación (limitación 1, sección 9). |

## 2. Selección del módulo crítico

Criterios evaluados sobre los módulos de la API. La puntuación va de 1 (bajo) a 5 (alto) y es una **valoración del autor** apoyada en la matriz de riesgos (`docs/02-seguridad/matriz-riesgos.md`) y en el catálogo de requisitos; la columna de reglas y la de estados se pueden contar, la de consecuencia es un juicio.

| Módulo | Consecuencia de un defecto (matriz de riesgos) | Cantidad de reglas de negocio | Estados y transiciones | Total |
|---|:-:|:-:|:-:|:-:|
| **gate-control (maniobra de compuertas)** | 5 (activos A-01 y A-02, riesgos R-01 y R-03 críticos) | 7 (RN-02, 03, 04, 05, 06, 13, 14) | 9 estados, 12 transiciones | **15** |
| early-warning (alertas y evacuación) | 4 | 2 | 4 | 10 |
| monitoring (lecturas) | 3 | 1 | 2 | 6 |
| identity (acceso) | 4 | 2 | 2 | 8 |

Se elige **gate-control**: es el único módulo donde un defecto mueve un activo físico y puede inundar zonas aguas abajo (R-01, R-03). Es también el que ya tiene especificación formal (`docs/04-especificacion/especificacion-formal.md`) y modelo verificado (`docs/05-modelo-formal/`), que Cleanroom usa como entrada.

## 3. Proceso Cleanroom: Incremento → Especificación → Diseño → Verificación → Certificación

El proceso se reorganiza en **4 incrementos**, cada uno completo y certificable por separado. Cada incremento agrega comportamiento sin romper la certificación del anterior.

| Incremento | Especificación (qué se promete) | Diseño (cómo, con la pieza del código) | Verificación de corrección (sección 5) | Certificación (sección 6) |
|---|---|---|---|---|
| **1. Ciclo de vida** | Los 9 estados y las 12 transiciones; los 4 estados terminales no tienen salida (INV-03, P-04) | `TRANSICIONES` y `puedeTransitar` en `maniobra-estado.ts`; `Maniobra.transitar` | V-1, V-2 | Muestra con solo transiciones: cobertura 12 de 12 |
| **2. Reglas de seguridad al solicitar** | RN-01 (0 a 100), RN-02 (más de 40 exige evacuación), RN-04 (paso de 1 a 20 puntos), RN-13 | `AperturaPct`, `exigirEvacuacionSiSuperaLimite`, `exigirPasoMaximo`, `Compuerta.exigirDisponibleParaManiobra` | V-3, V-4, V-5 | Mutantes `limite-inclusivo` y `paso-cero` |
| **3. Autorización** | RN-05 (simulación con menos de 15 min), RN-06 (autoriza otra persona), RN-02 otra vez | `exigirSimulacionVigente`, `exigirSegregacion`, `Maniobra.autorizar` | V-6, V-7 | Mutantes `vigencia-inclusiva` y `sin-segregacion` |
| **4. Ejecución y contingencia** | RN-02 una tercera vez, reserva de la compuerta, ACK que coincide o no, RN-14 (30 s), confirmación manual | `iniciarEjecucion`, `confirmarEjecucion`, `marcarRequiereManual`, `sinAckDesdeHace`, `confirmarManual` | V-8, V-9, V-10, V-11 | Mutante `ack-sin-comparar` y propiedades P-01, P-05, P-06 |

**Prevención de defectos en el diseño.** Tres decisiones del código actual son prevención y no detección, y se mantienen como criterio de diseño:

1. **Valores imposibles de construir.** `AperturaPct` no permite crear 101 ni 40.5: el defecto no puede existir (RN-01).
2. **La tabla de transiciones es el único camino.** Ninguna operación cambia `estado` sin pasar por `transitar`, que consulta la tabla.
3. **Verificar al final.** RN-02 se verifica en 3 momentos (solicitar, autorizar, ejecutar) porque la evacuación puede cambiar entre ellos.

## 4. Especificación por estructura de cajas

Cleanroom especifica cada operación en tres niveles. Aquí se muestran para el incremento 3 y 4, que es donde está el riesgo. Los demás se leen igual en `especificacion-formal.md`.

### 4.1 Caja negra: estímulo y estado → respuesta

| Estímulo | Condición | Respuesta |
|---|---|---|
| `autorizar(u)` | estado ≠ SIMULADA | rechaza con TRANSICION_INVALIDA; no cambia nada |
| `autorizar(u)` | estado = SIMULADA y `u` = solicitante | rechaza con SEGREGACION_FUNCIONES |
| `autorizar(u)` | estado = SIMULADA, otro usuario y simulación de 15 min o más | rechaza con SIMULACION_REQUERIDA |
| `autorizar(u)` | las anteriores se cumplen, objetivo mayor que 40 y sin evacuación | rechaza con APERTURA_EXCEDE_LIMITE_SIN_EVACUACION |
| `autorizar(u)` | todas se cumplen | estado ← AUTORIZADA; autorizador ← `u` |
| `iniciarEjecucion` | estado = AUTORIZADA y objetivo seguro | estado ← EN_EJECUCION; compuerta ← EN_MANIOBRA; guarda la hora de inicio |
| `confirmarEjecucion(x)` | estado = EN_EJECUCION y `x` = objetivo | estado ← EJECUTADA; apertura ← objetivo; compuerta ← OPERATIVA |
| `confirmarEjecucion(x)` | estado = EN_EJECUCION y `x` ≠ objetivo | estado ← REQUIERE_MANUAL; **la apertura no cambia**; la compuerta sigue EN_MANIOBRA |
| `sinAckDesdeHace(t, 30)` | estado = EN_EJECUCION y han pasado 30 s o más | verdadero (frontera inclusiva) |

### 4.2 Caja de estado

Datos que la operación recuerda entre llamadas: estado, apertura anterior, objetivo, solicitante, autorizador, hora de simulación, hora de inicio de ejecución, y de la compuerta su apertura y su estado. Invariantes de la caja de estado: INV-01 a INV-09 (`especificacion-formal.md`, sección 3).

### 4.3 Caja clara

Es el código: `apps/api/src/modules/gate-control/domain/model/maniobra.ts` y `domain/policies/*`. Cada función lleva `@req` con la regla que implementa.

## 5. Verificación de corrección (revisión por inspección, antes de ejecutar)

En Cleanroom el desarrollador **no ejecuta** el código para probarlo: demuestra por argumento que cumple la especificación. El método es contestar, por cada función, tres preguntas: ¿la condición de entrada cubre todos los casos?, ¿las salidas cumplen la caja negra?, ¿lo que no debe cambiar queda igual? Resultado de aplicar el método al código actual:

| Id | Función | Argumento de corrección | Resultado |
|---|---|---|---|
| V-1 | `puedeTransitar` y `TRANSICIONES` | La tabla tiene las 12 entradas de la especificación (TC-1105 la compara con el modelo) | Correcta |
| V-2 | `Maniobra.transitar` | Consulta la tabla antes de cambiar `estado`; si no permite, lanza antes de modificar nada | Correcta |
| V-3 | `AperturaPct.de` | Rechaza no enteros y fuera de 0 a 100; no hay otro constructor (el constructor es privado) | Correcta |
| V-4 | `exigirEvacuacionSiSuperaLimite` | `supera` usa `>` estricto: 40 pasa, 41 no. Coincide con SUPERA | Correcta |
| V-5 | `exigirPasoMaximo` | Rechaza igual a la actual (H-03) y paso mayor que 20. 20 pasa. Coincide con PASO_OK | Correcta |
| V-6 | `exigirSimulacionVigente` | Rechaza si no hay simulación o si la edad es 15 min o más. **Antes del hallazgo H-01 aceptaba exactamente 15:00**; la revisión contra el catálogo («menos de 15 minutos») lo habría marcado | Correcta desde `a76b166` |
| V-7 | `Maniobra.autorizar` | Primero exige el estado; luego segregación, vigencia y evacuación; **recién entonces** cambia estado y autorizador. Una operación rechazada no modifica nada | Correcta |
| V-8 | `Maniobra.iniciarEjecucion` | `reservarParaManiobra` se llama después de las tres verificaciones y antes de `transitar`. Como `exigirEstado` ya garantizó que `transitar` aceptará, no queda la compuerta reservada sin maniobra | Correcta, con una dependencia de orden (ver 9, limitación 4) |
| V-9 | `confirmarEjecucion` | Con ACK distinto del objetivo pasa a REQUIERE_MANUAL y **no** aplica la apertura | Correcta |
| V-10 | `sinAckDesdeHace` | `>=` en milisegundos con 30 000: coincide con SIN_ACK inclusivo (H-06) | Correcta |
| V-11 | `confirmarManual` | Aplica la apertura **antes** de `transitar`, pero `exigirEstado` ya garantizó el estado. Registra la apertura verificada aunque difiera del objetivo (H-04, decisión de diseño) | Correcta respecto de la especificación; H-04 sigue abierto como hallazgo |

La revisión la hizo una sola persona (el autor del expediente). Cleanroom exige un equipo independiente del que escribió el código; ver limitación 1.

## 6. Certificación estadística de uso

### 6.1 Método

1. **Modelo de uso.** Cadena de Markov por estado de la maniobra (`USO` en `motor.ts`). En cada paso, con 80 % de probabilidad se elige la operación esperada según el estado (por ejemplo, desde SIMULADA: autorizar 60 %, simular 10 %, rechazar 8 %, cancelar 7 %, dejar pasar el tiempo 15 %), y con 20 % se elige una operación al azar (uso erróneo). La evacuación cambia sola con 8 % de probabilidad por paso. El tiempo avanza con saltos que incluyen las fronteras exactas (29 s, 30 s, 14 min 59 s, 15 min, 15 min 1 s). Los objetivos incluyen las fronteras de RN-02 y RN-04 y valores inválidos (-1, 101, 50.5).
2. **Unidad de muestra.** Una **corrida** es una sesión de uso con hasta 40 pasos y hasta 3 maniobras sucesivas sobre una compuerta. Se cuenta también por **operación**.
3. **Oráculo.** Función escrita desde la especificación (no importa ninguna política ni la tabla del dominio): para cada operación calcula si debe aceptarse, o qué códigos de error son válidos.
4. **Fallo.** Cuenta como fallo cualquiera de estas cosas: el dominio acepta lo que debía rechazar, rechaza lo que debía aceptar, rechaza con un código que no corresponde, termina en un estado distinto del esperado, una operación rechazada modifica algo, o se rompe una invariante (INV-04, INV-06, INV-08, P-01).
5. **Cota estadística.** Cota exacta de Clopper-Pearson (unilateral). Con 0 fallos en n unidades, la confiabilidad mínima es 0.05^(1/n) al 95 % de confianza. TC-1114 comprueba la fórmula.
6. **Reproducibilidad.** Misma semilla, misma muestra (TC-1112).

### 6.2 Resultados (`pnpm cleanroom:certificar`, semilla 20261224)

| Dato | Valor |
|---|---|
| Corridas | 100 000 |
| Operaciones | 1 308 826 (540 265 aceptadas, 747 753 rechazadas) |
| Estados visitados | 9 de 9 |
| Transiciones de la tabla cubiertas | 12 de 12 |
| **Fallos** | **0** |
| Confiabilidad certificada por corrida, 95 % de confianza | **al menos 0.99997** |
| Confiabilidad certificada por corrida, 99 % de confianza | al menos 0.99995 |
| Confiabilidad certificada por operación, 95 % | al menos 0.9999977 (como máximo 2.3 fallos por millón de operaciones) |
| Operaciones entre fallos, 95 % | al menos 436 897 |
| Duración | 26 s |

**Cómo leer la cifra.** «Confiabilidad por corrida de al menos 0.99997 con 95 % de confianza» significa: si el uso real se parece al modelo de uso, la probabilidad de que una sesión de uso encuentre un defecto del dominio es, con 95 % de confianza, menor que 3 por cada 100 000. **No** significa que no haya defectos. Se prefiere la cifra por corrida porque la cifra por operación está inflada por los rechazos simples: 54 % de las operaciones son `solicitar` repetidas que se rechazan por una regla.

### 6.3 Prueba de que el motor puede encontrar defectos

Una certificación con 0 fallos solo vale si el motor detecta fallos cuando existen. Se inyectaron 5 defectos en el oráculo (equivale a probar un código defectuoso con el oráculo correcto) y se midió cuántas corridas tardó en aparecer el primer fallo:

| Defecto inyectado | Corridas hasta el primer fallo | Fallos en 2 000 corridas |
|---|:-:|:-:|
| `paso-cero`: RN-04 sin rechazar objetivo igual a la apertura actual | 1 | 2185 |
| `ack-sin-comparar`: ACK dado por bueno sin comparar | 2 | 1135 |
| `sin-segregacion`: RN-06 eliminada | 5 | 849 |
| `limite-inclusivo`: RN-02 con 40 o más en vez de más de 40 | 10 | 1556 |
| `vigencia-inclusiva`: RN-05 aceptando 15:00 exactos (el defecto H-01 real) | 100 | 110 |

El defecto H-01 es el más difícil de ver porque exige una simulación con edad exacta de 15:00. Aun así el motor lo encuentra en 100 corridas. TC-1113 repite estas 5 comprobaciones en cada `pnpm test`.

### 6.4 Segunda campaña: con las emergencias de REQ-C02 (2026-12-26)

El motor acepta la opción `conEmergencias`: en cada paso la emergencia se declara o deja de estar vigente al azar, el 40 % de las solicitudes son de emergencia y el oráculo aplica el tope de 80 % y la vigencia (D-1 a D-3). Sin la opción el generador consume los mismos números que en `v1.0.0`, así que la muestra de la sección 6.2 no cambia.

| Dato | Valor |
|---|---|
| Semilla | 20261226 |
| Corridas / operaciones | 100 000 / 1 287 803 (541 903 aceptadas, 724 812 rechazadas) |
| **Fallos** | **0** |
| Confiabilidad por corrida, 95 % de confianza | **al menos 0.99997** |
| Confiabilidad por operación, 95 % | al menos 0.9999977 |
| Defecto inyectado `sin-vigencia-emergencia` (emergencia caducada aceptada) | detectado en 2 corridas |
| Defecto inyectado `sin-tope-emergencia` (apertura sobre 80 % aceptada) | detectado en 10 corridas |

Datos: `docs/06-cleanroom/datos/certificacion-c02.json`. Pruebas en cada `pnpm test`: TC-1195 (0 fallos en 2 000 corridas) y TC-1196 (los dos defectos se detectan). **Sigue sin incluir** la MFA, la base de datos ni el actuador.

## 7. Qué reveló la aplicación de Cleanroom

1. **Cero fallos** del dominio frente al oráculo, con fronteras cargadas. El dominio ya cumple la especificación.
2. **RN-03 no pertenece al agregado.** La primera versión del motor intentaba solicitar una segunda maniobra mientras había otra activa y el agregado la aceptaba, porque la regla «una activa por compuerta» la imponen el caso de uso y el índice único parcial de la base de datos. Es una decisión de diseño correcta en la arquitectura hexagonal, pero significa que **el dominio por sí solo no protege RN-03**. Queda como dependencia declarada (limitación 3).
3. **Atomicidad de los rechazos comprobada en 747 753 casos:** ninguna operación rechazada modificó la compuerta, ni la maniobra (en `solicitar` no existe maniobra que modificar, por eso solo se comprueba la compuerta).

## 8. Contraste: Cleanroom frente a un proceso centrado en detectar y corregir

### 8.1 Comparación conceptual

| Aspecto | Detectar y corregir (como se construyó) | Cleanroom |
|---|---|---|
| Cuándo se espera encontrar los defectos | Al probar y al revisar el código ya escrito | Antes de ejecutar: en la especificación y en la revisión de corrección |
| Papel de las pruebas | Encuentran y depuran | Solo certifican; el desarrollador no ejecuta ni depura |
| Origen de las pruebas | Casos elegidos por quien programa (casos de interés y fronteras conocidas) | Muestra aleatoria del uso esperado, con un oráculo independiente |
| Resultado | «Pasaron las pruebas escritas» | Una cifra de confiabilidad con su confianza |
| Riesgo típico | Los casos probados son los que el autor imaginó, así que una frontera olvidada se prueba solo si alguien la imaginó | Costo inicial alto en especificación y revisión; exige disciplina y equipo |
| Evidencia para una auditoría | Informe de pruebas y cobertura | Especificación, argumentos de corrección y datos de la muestra |

### 8.2 Lo que mostró este proyecto (hechos, no opiniones)

| Defecto o hallazgo | Quién lo encontró y cuándo | Qué enfoque lo habría anticipado |
|---|---|---|
| H-01: RN-05 aceptaba 15:00 exacto | La **formalización** (Fase 4) al comparar el código con el catálogo, después de existir el código y de las pruebas de dominio, que no probaban esa frontera | La revisión de corrección V-6 contra el catálogo, que es parte de Cleanroom; el motor estadístico además lo detecta en 100 corridas |
| H-03: el código rechazaba objetivo igual a la apertura y el catálogo no lo decía | La formalización | La especificación por cajas obliga a escribir esa fila antes de programar |
| Bloqueo del CI por un temporizador que no se liberaba (TC-1034 a TC-1037) | La **ejecución** del CI | Ninguno de los dos habría tenido ventaja clara: es un defecto del entorno de pruebas, no de la regla |
| Defectos de fiabilidad de SonarCloud (4 bugs) | El **análisis estático** | Ninguno: es una herramienta complementaria |

**Conclusión del contraste, con sus límites.** En este proyecto los defectos de **reglas de negocio** (H-01, H-03) se encontraron tarde y por una actividad de especificación, no por las pruebas; es justo lo que Cleanroom mueve al principio. Los defectos de **infraestructura y de entorno** se encontraron ejecutando, y Cleanroom no los previene. La comparación no está cuantificada con horas: el proyecto no registró el esfuerzo por actividad, y no se inventa ese dato. Lo razonable es combinar: especificación y verificación de corrección para el núcleo de reglas, y detección con pruebas y análisis estático para el resto.

## 9. Limitaciones

1. **No hay equipo independiente.** Cleanroom separa a quien especifica y diseña de quien certifica. Aquí el mismo autor escribió el código, el oráculo y la revisión. El oráculo se escribió desde la especificación y no desde el código, pero el sesgo del autor puede repetirse en los dos.
2. **El modelo de uso es una suposición.** No hay uso real medido: la plataforma no ha operado. Los pesos del modelo son razonables, no observados. Con otro perfil de uso la cifra cambia.
3. **Solo se certifica el dominio.** No cubre HTTP, la base de datos, el actuador real ni RN-03 (ver 7.2). Esas capas se cubren con pruebas de integración (hay 10 casos con PostgreSQL real, ver 6.4 y el informe final) y con el modelo formal.
4. **Dependencia de orden en V-8 y V-11.** `iniciarEjecucion` y `confirmarManual` modifican la compuerta antes de `transitar`. Es correcto hoy porque `exigirEstado` va primero, pero un cambio de orden rompería la atomicidad. La certificación lo detectaría (comprobación de rechazos sin cambios), no una revisión informal.
5. **El oráculo y el dominio comparten constantes** (40, 20, 15 min, 30 s) copiadas de la especificación. Si el catálogo cambiara, las dos cosas deben cambiar a la vez (TC-1106 y TC-1101 comparan esos valores).
6. El resultado vale **para la versión del código en que se corrió**. Cualquier cambio de dominio exige repetir `pnpm cleanroom:certificar`; la muestra chica corre en cada `pnpm test`.

## 10. Trazabilidad

| Requisito | Qué se verificó | Evidencia |
|---|---|---|
| RF-06 | Estados, transiciones, cobertura 12 de 12, 9 de 9 | TC-1111, `certificacion.json` |
| RN-02 | Fronteras 40 y 41, tres momentos, P-01 | TC-1110, mutante `limite-inclusivo`, V-4 |
| RN-04 | Fronteras 0 y 20, objetivo igual al actual | mutante `paso-cero`, V-5 |
| RN-05 | Frontera 15:00 | mutante `vigencia-inclusiva`, V-6, TC-1100 |
| RN-06 | Autorizador distinto del solicitante, INV-04 | mutante `sin-segregacion`, V-7 |
| RN-14 y RNF-12 | Frontera 30 s, paso a manual | V-10, comprobación `vigilar` en el motor |
| RNF-05 | Cifra de confiabilidad con intervalo | TC-1114, sección 6.2 |

## 11. Respuestas para la defensa

| Pregunta | Respuesta con evidencia |
|---|---|
| ¿Usó Cleanroom de verdad? | No para construir; sí para rediseñar, verificar y certificar. Se declara en la sección 1 |
| ¿Qué certifica la cifra 0.99997? | Que una sesión de uso del modelo no encuentra defectos del dominio, con 95 % de confianza. No cubre infraestructura |
| ¿Cómo sabe que el motor no está ciego? | 5 defectos inyectados, todos detectados (sección 6.3); el más difícil en 100 corridas |
| ¿Qué defecto real le habría evitado Cleanroom? | H-01 (frontera de RN-05) y H-03 (fila omitida), ambos de reglas de negocio |
| ¿Qué no habría evitado? | El bloqueo del CI y los defectos de Sonar |
