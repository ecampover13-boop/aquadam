# Modelo formal y expediente de verificación (Fase 5, RF-06, RNF-11, RNF-13)

Elementos de configuración: **CI-MOD-01** (`models/gate-control/GateControl.tla` y sus 19 archivos `.cfg`) y **CI-MOD-02** (este expediente y `docs/05-modelo-formal/resultados/`).
Entrada: `docs/04-especificacion/especificacion-formal.md` (operaciones OP-1 a OP-8, invariantes INV-01 a INV-09, restricciones RES-01 a RES-04, propiedades P-01 a P-09).

## 1. Qué se verificó y con qué

| Dato | Valor |
|---|---|
| Formalismo | TLA+ (sistema de transiciones con propiedades de seguridad, vivacidad y alcanzabilidad) |
| Verificador | TLC (model checker explícito), `tla2tools.jar` v1.8.0, 4 515 175 bytes, SHA-256 `9b36e67cd0e1200c7c9cb7cb33ee3b23ace9df55d15e90a9a939f04a5a771ea1` (fijado y comprobado por `pnpm modelo:instalar`) |
| Java | Temurin 25.0.5.1 |
| Equipo | Windows 11, 16 núcleos |
| Código del modelo | `models/gate-control/GateControl.tla` (un solo módulo) |
| Cómo repetirlo | `pnpm modelo:instalar` y luego `pnpm modelo:verificar` (17 verificaciones en segundos) o `pnpm modelo:verificar:completo` (19, con 2 de varios minutos) |
| Resultado | **19 de 19 verificaciones dieron el resultado esperado** (`docs/05-modelo-formal/resultados/resumen.json`, un `.txt` con la salida completa de TLC por cada una) |

El modelo es **finito**: TLC recorre todos los estados alcanzables dentro de estas cotas, y no prueba el caso general. Las cotas están en la sección 3.

## 2. Correspondencia especificación → modelo

| Especificación | Modelo TLA+ |
|---|---|
| Estados de la maniobra y tabla `TRANSICIONES` | `EstadosM`, `Trans`, `Activos`, `Terminales`. La prueba TC-1105 compara `Trans` con `maniobra-estado.ts` |
| `LIM`, `PASO` | constantes con 40 y 20 (TC-1106 las compara con `REGLAS_MANIOBRA`) |
| `VIG`, `ACK` | tiempo discreto: 2 pasos de `Tick` cada una, saturado en `CAP = 2`. Representan 15 minutos y 30 s: son unidades abstractas |
| `SUPERA`, `PASO_OK`, `VIGENTE`, `SIN_ACK`, `SEGURA` | `Supera`, `PasoOk`, `Vigente`, `SinAck`, `Segura` |
| `EVAC(embalse)` | variable `evac`, que cambia sola en cualquier momento (`CambiaEvac`): modela confirmar y revocar la evacuación |
| OP-1 a OP-8 | `Solicitar`, `Simular`, `Autorizar`, `Rechazar`, `Cancelar`, `Iniciar`, `AckCoincide`, `AckDiscrepa`, `Vigilante`, `FalloEnvio`, `ConfirmarManual` |
| Actuador | no determinista: puede confirmar la apertura pedida (`AckCoincide`), otra (`AckDiscrepa`), caer al enviar (`FalloEnvio`) o no responder (`Vigilante`) |
| Operador de campo | `ConfirmarManual(i, v)` con cualquier apertura física `v` |

## 3. Cotas de la verificación (lo que NO cubre)

| Ejecución | Compuertas | Maniobras | Usuarios | Aperturas posibles | Estados distintos |
|---|:-:|:-:|:-:|---|---:|
| `seguridad`, `vivacidad` (base) | 1 | 2 | 2 | 0, 20, 40, 60, 100 | 194 068 |
| `seguridad-dos-compuertas` | 2 | 2 | 2 | las mismas | 6 240 456 |
| `seguridad-tres-maniobras` | 1 | 3 | 2 | las mismas | 24 475 156 |

- Las aperturas elegidas cubren las fronteras de las reglas: 40 (límite exacto), 60 (sobre el límite), 100 (salto mayor al paso máximo) y saltos de exactamente 20.
- No se modela: la base de datos y el bloqueo optimista por versión (RES-04), la auditoría, los permisos por rol, varios embalses, ni el retardo real del actuador.
- Una propiedad que se cumple en estas cotas **no está demostrada para cualquier número de maniobras**. La confianza en generalizar viene de que ninguna regla del dominio depende de cuántas maniobras existan (cada regla mira una maniobra y su compuerta).

## 4. Matriz Requisito → Propiedad → Verificación → Resultado → Evidencia

| Requisito | Propiedad (nombre en el modelo) | Verificación | Resultado | Evidencia |
|---|---|---|---|---|
| REQ-C01 / RN-02 | P-01: SOLICITADA, AUTORIZADA y EN_EJECUCION solo se alcanzan con `SEGURA` en ese paso (`P01_SeguraAlAvanzar`, `P01b_SeguraAlEjecutar`) | `seguridad`, `seguridad-dos-compuertas`, `seguridad-tres-maniobras` | **Se cumple** en los tres | `resultados/seguridad.txt` y las otras dos |
| REQ-C01 / RN-02 | La propiedad detecta el error: sin la última verificación (mutante) se viola | `mutante-ejecutar` | **Violada**, contraejemplo de 6 pasos | `resultados/mutante-ejecutar.txt` |
| RN-06 | P-02: autorizador distinto del solicitante (`Inv04_Segregacion`) | `seguridad` y las 2 ampliadas | **Se cumple** | `resultados/seguridad.txt` |
| RN-06 | Sin RN-06 (mutante) se viola | `mutante-segregacion` | **Violada**, 4 pasos | `resultados/mutante-segregacion.txt` |
| RN-05 | Autorizar exige simulación vigente (`Res02_Vigencia`) | `seguridad` | **Se cumple** | `resultados/seguridad.txt` |
| RN-05 | Sin RN-05 (mutante) se viola | `mutante-vigencia` | **Violada**, 6 pasos | `resultados/mutante-vigencia.txt` |
| RN-03 | P-03: como máximo una maniobra activa por compuerta (`Inv02_UnaActivaPorCompuerta`) | `seguridad`, `seguridad-dos-compuertas`, `seguridad-tres-maniobras` | **Se cumple** | idem |
| RN-04 | P-07: toda maniobra respeta el paso máximo y no pide la apertura actual (`Inv08_PasoMaximo`) | `seguridad` | **Se cumple** | idem |
| RN-13 | INV-09: una compuerta fuera de servicio no recibe maniobras (`Inv09_FueraDeServicio`) | `seguridad` | **Se cumple** | idem |
| RN-14 / RNF-12 | P-06: la compuerta está EN_MANIOBRA si y solo si hay una maniobra EN_EJECUCION o REQUIERE_MANUAL (`Inv06_CompuertaEnManiobra`) | `seguridad` y las 2 ampliadas | **Se cumple** | idem |
| RF-06 | P-04: solo se siguen las transiciones de la tabla y los terminales no tienen salida (`P04_TablaDeTransiciones`) | `seguridad` | **Se cumple** | idem |
| RF-06 | P-05: la apertura física solo cambia al cerrar una maniobra, y EJECUTADA deja el objetivo (`P05_AperturaSoloAlCerrar`) | `seguridad` | **Se cumple** | idem |
| RN-14 / RNF-12 | P-08: con el vigilante y el operador, toda ejecución termina (`P08_EjecucionTermina`) | `vivacidad` | **Se cumple** | `resultados/vivacidad.txt` |
| RN-14 / RNF-12 | Sin el vigilante, P-08 no se cumple | `sin-vigilante` | **Violada**: la maniobra queda EN_EJECUCION para siempre | `resultados/sin-vigilante.txt` |
| RF-06 | P-09: los 9 estados son alcanzables desde la solicitud | 9 ejecuciones `alcanza-*` | **Los 9 alcanzables**, de 2 a 7 pasos | `resultados/alcanza-*.txt` |
| REQ-C02 / REQ-C01 | La apertura de emergencia contradice P-01: con la emergencia declarada se viola | `c02-contradiccion` | **Violada**, 3 estados | `incidente-req-c02.md`, `resultados/c02-contradiccion.txt` |
| REQ-C02 | Regla revisada: excepción acotada a 80 % con emergencia declarada, más segregación, vigencia y demás invariantes | `c02-seguridad` | **Se cumple** | `resultados/c02-seguridad.txt` |
| REQ-C02 / RN-04 | La meta (80 % en una maniobra) es inalcanzable con el paso de 20 y alcanzable con el paso relajado | `c02-meta-paso-actual`, `c02-meta-paso-relajado` | **Inalcanzable / alcanzable** | `resultados/c02-meta-*.txt` |

## 5. Estados válidos, inválidos, inalcanzables y contradictorios

| Categoría | Resultado |
|---|---|
| Estados válidos | 194 068 estados distintos alcanzables en el modelo base; **en todos** se cumplen las 6 invariantes y las 6 propiedades de transición |
| Estados inalcanzables | **Ninguno de los 9 estados de la maniobra**: todos se alcanzan (tabla de la sección 6) |
| Estados inválidos | Configuraciones como «compuerta EN_MANIOBRA sin maniobra en ejecución» o «maniobra AUTORIZADA sin simulación» **no son alcanzables**: lo garantizan Inv06 e Inv05 en todo el espacio recorrido |
| Contradicciones entre invariantes | **Ninguna**: las invariantes se cumplen a la vez en 194 068 estados, y el modelo no tiene bloqueos (TLC revisa bloqueos por defecto: no los encontró) |
| Comportamientos no previstos | **2**, documentados en la sección 7: CE-1 (L-1) y CE-2 (H-04) |

## 6. Alcanzabilidad de cada estado (P-09)

TLC busca el camino más corto: es el contraejemplo del invariante «este estado nunca ocurre». Un contraejemplo aquí es la prueba de que el estado existe.

| Estado | Pasos hasta alcanzarlo (incluido el inicial) | Evidencia |
|---|:-:|---|
| SOLICITADA | 2 | `resultados/alcanza-SOLICITADA.txt` |
| SIMULADA | 3 | `resultados/alcanza-SIMULADA.txt` |
| RECHAZADA | 3 | `resultados/alcanza-RECHAZADA.txt` |
| CANCELADA | 3 | `resultados/alcanza-CANCELADA.txt` |
| AUTORIZADA | 4 | `resultados/alcanza-AUTORIZADA.txt` |
| EN_EJECUCION | 5 | `resultados/alcanza-EN_EJECUCION.txt` |
| EJECUTADA | 6 | `resultados/alcanza-EJECUTADA.txt` |
| REQUIERE_MANUAL | 6 | `resultados/alcanza-REQUIERE_MANUAL.txt` |
| CONFIRMADA_MANUAL | 7 | `resultados/alcanza-CONFIRMADA_MANUAL.txt` |

## 7. Contraejemplos y comportamientos no previstos

### CE-1 · Límite L-1: la evacuación se revoca después de la última verificación (propiedad `Ejecutada_L1`, 7 pasos)

1. Estado inicial. 2. Solicitar 60 % con la evacuación confirmada. 3. Simular. 4. Autorizar (otro usuario). 5. Iniciar la ejecución (última verificación: pasa). **6. Se revoca la evacuación.** 7. El actuador confirma 60 %: la maniobra termina EJECUTADA con la compuerta al 60 % y sin evacuación confirmada.

Conclusión: la propiedad «una maniobra por encima de 40 % termina solo con evacuación» **no se cumple** y el modelo lo muestra. Esto coincide con la especificación (límite L-1) y con TC-055: una maniobra en ejecución no se cancela. La regla protege la decisión de iniciar, no el movimiento en curso. **Es un riesgo residual real, no un error del modelo.** Es la base del incidente obligatorio REQ-C02 (bloque 11).

### CE-2 · Hallazgo H-04: la confirmación manual puede superar el paso máximo (propiedad `PasoFisico_H04`, 7 pasos)

1. Estado inicial. 2. Solicitar 20 %. 3. Simular. 4. Autorizar. 5. Iniciar. 6. El actuador falla al enviar la orden (`FalloEnvio`). **7. El operador confirma una apertura física de 40 %**, con una apertura anterior que da un salto mayor a 20 puntos respecto del estado previo.

Conclusión: se confirma lo que la especificación ya decía. La confirmación manual registra un hecho físico y no está sujeta a RN-02 ni a RN-04. No hay corrección de código: se mantiene como decisión de diseño, y debe defenderse junto con REQ-C02.

### CE-3 · Qué pasa si no existe el vigilante de RN-14 (`sin-vigilante`, 9 pasos con ciclo)

Solicitar, simular, autorizar, iniciar y dejar pasar el tiempo: la ejecución **queda para siempre en EN_EJECUCION** (TLC lo reporta como estado final repetido, «Stuttering»). Con el vigilante y el operador la misma propiedad P-08 se cumple. Esta es la respuesta formal a «¿qué ocurre si se viola esta invariante?»: la compuerta queda reservada y la maniobra nunca termina.

### Mutantes: las propiedades detectan los errores que dicen detectar

| Mutante (se desactiva la regla en el modelo) | Propiedad que debe violarse | Resultado | Pasos del contraejemplo |
|---|---|---|:-:|
| Sin última verificación de RN-02 al ejecutar | `P01b_SeguraAlEjecutar` | Violada | 6 |
| Sin RN-06 (segregación) | `Inv04_Segregacion` | Violada | 4 |
| Sin RN-05 (vigencia) | `Res02_Vigencia` | Violada | 6 |

Una propiedad que nunca puede violarse no demuestra nada. Estas tres ejecuciones demuestran que las propiedades de la sección 4 sí fallan cuando la regla no está.

## 8. Qué asegura y qué no este modelo

1. El modelo y el código son **dos artefactos distintos**. No se genera uno desde el otro. Lo que los une es: la tabla de transiciones y las constantes se comparan automáticamente (TC-1105, TC-1106), la especificación se compara con el código (TC-1101, TC-1102), y las pruebas del dominio ejercitan las mismas reglas (matriz de la especificación, sección 5).
2. Si el código cambiara una regla sin cambiar el modelo, solo se detectaría por esas comparaciones (estados, transiciones y constantes). **No se detectaría un cambio en la lógica de una precondición**: para eso están las pruebas de dominio.
3. El modelo supone que el dato de evacuación es correcto (la confirma una persona).
4. El tiempo es abstracto: 2 pasos equivalen a 15 minutos y a 30 s a la vez.
5. «Se cumple» significa: en todos los estados alcanzables con esas cotas. No es una demostración general.
6. El número de pasos de los contraejemplos es el mínimo, porque las búsquedas de contraejemplo corren con 1 trabajador (búsqueda en anchura estricta). Las verificaciones sin error usan todos los núcleos y su número de estados es siempre el mismo.

## 9. Respuestas para la defensa

| Pregunta | Respuesta con evidencia |
|---|---|
| ¿Qué propiedad del modelo garantiza que no se abre más de 40 % sin evacuación? | P-01 (`P01_SeguraAlAvanzar`, `P01b_SeguraAlEjecutar`). Se cumple al solicitar, autorizar e iniciar. **No** cubre lo que pase después de iniciar (CE-1) |
| ¿Qué ocurre si se viola esta invariante? | Mutantes y CE-3: el modelo produce el camino exacto que la viola, con 4 a 9 pasos |
| ¿Cómo sabe que las propiedades no son vacías? | Los 3 mutantes y los 9 estados alcanzables |
| Su modelo afirma X y su evidencia muestra Y: ¿cuál está equivocado? | Si una prueba contradice una propiedad, se revisa primero la correspondencia (TC-1105, TC-1106) y el contraejemplo; el artefacto equivocado es el que se aparta del catálogo de requisitos (como ocurrió con RN-05, H-01) |
