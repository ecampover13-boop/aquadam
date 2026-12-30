# Catálogo de métricas del producto y perfil cuantitativo de calidad (Fase 9)

Elemento de configuración **CI-MET-01**. Resultados: `docs/09-metricas/resultados/metricas-pre-lb1.json` y `.csv` (se abre en una hoja de cálculo; separador `;`). Se recalculan con `pnpm metricas:calcular` y se comparan con `pnpm metricas:comparar <antes.json> <despues.json>`.

**Regla del catálogo.** Una métrica está aquí solo si responde una pregunta de ingeniería y **cambia una decisión** cuando se incumple. El borrador anterior tenía 8 métricas; se reemplazó la antigua M-05 («sensores que informan, 90 %»), que siempre cumplía y no llevaba a ninguna decisión, por la disponibilidad de la función de nivel, que sí la lleva.

## 1. Naturaleza de los datos (leer primero)

| Naturaleza | Qué significa | Métricas |
|---|---|---|
| **Real** | Medido en el sistema o en el servidor de pruebas | M-09, M-15 (y M-01 y M-06 cuando existan datos) |
| **Simulada** | Sale de la campaña controlada (720 h, semilla 20261206); depende de supuestos del escenario | M-02, M-03, M-04, M-05 |
| **Derivada del repositorio** | Se calcula sobre el código, las pruebas y los documentos versionados | M-07, M-08, M-10, M-11, M-12, M-13, M-14 |

El proyecto no tiene equipos de campo ni usuarios reales. Por eso M-01 y M-06 quedan **«Sin datos»** y no se rellenan con una estimación.

**Por qué se midieron simuladas:** el plan era medirlas sobre un servidor en la nube, pero no se logró. Oracle Cloud (Santiago) rechazó la creación de la máquina por falta de capacidad en todos los dominios de falla (SC-044, capturas en `docs/evidencias/nube/`), y la cuenta de AWS tuvo problemas en el registro: quedó bloqueada y las solicitudes al soporte siguen sin respuesta. Sin servidor ni equipos de campo, la campaña controlada del simulador es la única fuente disponible; sus resultados, favorables o no, se publican tal como salieron. Resultado de las simuladas: M-02, M-03 y M-04 **no cumplen**; M-05 **cumple**.

## 2. Catálogo

Cada fila contesta: ¿qué pregunta responde?, ¿cómo se calcula?, ¿de dónde sale?, ¿cuál es el umbral y por qué?, ¿cómo se lee?, ¿qué decisión provoca?

| ID | Pregunta de ingeniería | Fórmula | Unidad | Fuente de datos | Umbral | Por qué ese umbral | Si se incumple |
|---|---|---|---|---|---|---|---|
| M-01 | ¿La API crítica está disponible? | tiempo con `/health/ready` correcto ÷ tiempo observado × 100 | % | monitor de disponibilidad (`pnpm disponibilidad`) | ≥ 99.5 % mensual | RNF-04 | Analizar el MTTR de la API (M-09) antes de escalar; el anfitrión único es el principal riesgo |
| M-02 | ¿Cada cuánto falla un sensor? | tiempo en servicio ÷ número de fallos (el sensor con el menor valor) | h | `docs/03-confiabilidad/datos/resultados-720h-semilla20261206.json` | ≥ 48 h | Catálogo original; 2 días sin falla permiten una ronda de mantenimiento | Priorizar la redundancia de ese sensor |
| M-03 | ¿Qué tan confiable es el canal remoto? | órdenes con SIN_ACK o DESVIO ÷ órdenes al actuador × 100 | % | idem, sección `actuador` | ≤ 10 % | Catálogo original | Revisar el actuador y el enlace, o **la meta** (decisión SC-012) |
| M-04 | ¿Cuánto tarda en repararse un sensor? | Σ duración de fallos ÷ número de fallos (el peor sensor) | min | idem | ≤ 60 min | Catálogo original | Plan de repuestos y mantenimiento de ese sensor |
| M-05 | ¿Cae el servicio de nivel de un embalse bajo lo prometido? | 1 − tiempo con **todos** sus sensores de nivel caídos ÷ ventana; media de 30 réplicas del peor embalse | % | idem, sección `replicas` | ≥ 99.5 % | RNF-04 aplicado a la función que alimenta el semáforo | Agregar un segundo sensor de nivel en ese embalse |
| M-06 | ¿Cuánto tarda en confirmarse una evacuación? | percentil 95 de (hora de confirmación − hora de emisión) | min | `alertas_evacuacion` (sin datos hoy) | ≤ 45 min | Catálogo original | Revisar el protocolo con la autoridad local |
| M-07 | ¿Todo requisito crítico tiene prueba? | requisitos críticos en estado TRAZADO ÷ requisitos críticos × 100 | % | `reports/trace/matriz.csv` (`pnpm trace:matrix`) | 100 % | RNF-11 | Bloquea la línea base |
| M-08 | ¿Se respeta la arquitectura hexagonal? | violaciones reportadas por dependency-cruiser en los 4 árboles | n.º | `pnpm arch:check` | 0 | RNF-10 | Bloquea la integración |
| M-09 | ¿Cuánto tarda un servicio en volver tras un reinicio? | media de los tiempos caídos de las repeticiones; se toma la peor de API y base | s | `docs/03-confiabilidad/datos/recuperacion-*.jsonl` | ≤ 30 s | **Propuesto**: igual a la espera del ACK de RN-14; si la API tarda más que eso, una maniobra en curso pasaría a manual | Revisar healthchecks, política de reinicio y nginx |
| M-10 | ¿Las pruebas recorren el código de las reglas? | la menor de cobertura de líneas, ramas y funciones del dominio y la aplicación | % | `pnpm cobertura` | ≥ 85 % | Umbral del CI | Agregar pruebas antes de integrar |
| M-11 | ¿Las pruebas detectan los defectos? | defectos inyectados detectados ÷ inyectados × 100 (5 del motor Cleanroom + 3 del modelo formal) | % | `docs/06-cleanroom/datos/certificacion.json`, `docs/05-modelo-formal/resultados/resumen.json` | 100 % | Un defecto que nadie detecta es una prueba ciega | Reforzar el oráculo o la propiedad que no lo vio |
| M-12 | ¿Qué probabilidad hay de que una sesión de uso encuentre un defecto del dominio? | cota inferior exacta de Clopper-Pearson de la confiabilidad por corrida, 95 % de confianza | prob. | `certificacion.json` | ≥ 0.9999 | **Propuesto**: con menos de 1 fallo por cada 10 000 sesiones; la muestra de 100 000 permite certificarlo | Repetir con otra semilla y buscar el caso que falló |
| M-13 | ¿El modelo formal sigue diciendo lo esperado? | verificaciones con el resultado esperado ÷ verificaciones × 100 | % | `docs/05-modelo-formal/resultados/resumen.json` | 100 % | Una propiedad que deja de cumplirse o un mutante que deja de detectarse es una alerta | Revisar el cambio que movió el modelo o la propiedad |
| M-14 | ¿Quedan hallazgos de la especificación sin decidir? | hallazgos H-nn cuyo estado es «Pendiente» | n.º | tabla de hallazgos de `docs/04-especificacion/especificacion-formal.md` | 0 | Una regla ambigua en una línea base es un riesgo heredado | Decidir (aceptar, corregir o declarar) antes de LB-1 |
| M-15 | ¿El semáforo público responde a tiempo con carga? | percentil 95 de la latencia con 200 usuarios simultáneos (el peor de las mediciones) | ms | `docs/09-metricas/datos/medidas-manuales.json`, de `docs/evaluacion-iso25010.md` | ≤ 300 ms | RNF-06 | Compresión en nginx, caché y revisión de consultas |

Relaciones útiles: MTBF = MTTF + MTTR. Disponibilidad de un componente = MTTF ÷ (MTTF + MTTR). El presupuesto mensual de 99.5 % es de 3.6 h.

## 3. Resultados

Calculados sobre el commit del archivo `metricas-pre-lb1.json`, antes de la línea base LB-1.

| ID | Valor | Umbral | Estado | Naturaleza | Lectura |
|---|---|---|---|---|---|
| M-01 | Parcial: 100.000 % en 22.5 h (2 697 muestras, 0 caídas) | ≥ 99.5 % mensual | **No demostrado** | real | Medición local del 2026-12-29 al 2026-12-30 (`docs/evidencias/disponibilidad/`). No cubre los 30 días ni un servidor en la nube; no se presenta como cumplimiento de la meta mensual |
| M-02 | 38.7 h (RC-QIN-01) | ≥ 48 h | **No cumple** | simulada | Con 18 fallos el error de un MTTF ronda 24 %: está dentro del ruido de una ventana. RC-NIV-02 observó 46.5 h |
| M-03 | 10.8 % (IC 95 %: 9.0 a 12.9) | ≤ 10 % | **No cumple** | simulada | El valor esperado de los parámetros es 11.68 %: el escenario no puede cumplir la meta (SC-012) |
| M-04 | 114.6 min (RC-PZM-01) | ≤ 60 min | **No cumple** | simulada | 3 de 8 sensores sobre 60 min: RC-NIV-02 (90.4), RC-QIN-01 (75.8), RC-PZM-01 (114.6) |
| M-05 | 99.291 % (EMB-LJ) | ≥ 99.5 % | **No cumple** | simulada | Un solo sensor de nivel (tras SC-029: 99.953 %, cumple); con dos sería 99.995 % |
| M-06 | Sin datos | ≤ 45 min | Sin datos | real | No hay alertas reales. Hay un simulacro del 2026-12-29 (sección 3.2): 0.19 min, no concluyente |
| M-07 | 100 % (10 de 10) | 100 % | Cumple | derivada | 43 de 44 requisitos TRAZADO; REQ-C02 está DIFERIDO a propósito |
| M-08 | 0 | 0 | Cumple | derivada | 4 árboles revisados |
| M-09 | 2.795 s (base de datos) | ≤ 30 s | Cumple | real | API 1.54 s con 5 repeticiones; base 2.79 s con solo 3 |
| M-10 | 91.44 % (ramas) | ≥ 85 % | Cumple | derivada | Líneas 92.59 %, funciones 93.66 % |
| M-11 | 100 % (8 de 8) | 100 % | Cumple | derivada | 5 defectos en el motor Cleanroom y 3 en el modelo formal |
| M-12 | 0.99997 | ≥ 0.9999 | Cumple | derivada | 100 000 corridas, 0 fallos |
| M-13 | 100 % (19 de 19) | 100 % | Cumple | derivada | Hasta 24 475 156 estados explorados |
| M-14 | 1 (H-05) | 0 | **No cumple** | derivada | H-05: la idempotencia no compara parámetros; aplazada. **Corregida el 2026-12-28 (SC-045): hoy 0, cumple** |
| M-15 | 481 ms | ≤ 300 ms | **No cumple** | real | Con 50 usuarios fue 131 ms; generador y servidor en el mismo equipo. Tras SC-027 (2026-12-26): 66.8 ms, cumple |

**Balance: 7 cumplen, 6 no cumplen, 2 sin datos.** (Medición publicada de `v2.0.0`. Hoy en `develop`: M-05, M-14 y M-15 cumplen; no cumplen M-02, M-03 y M-04; M-01 con medición parcial de 22.5 h al 100 % (no demostrado el mes) y M-06 sin datos como dato real.)

**Actualización 2026-12-26 (SC-029):** con el segundo sensor de nivel de EMB-LJ, M-05 pasa de 99.291 % a 99.953 % (el peor embalse pasa a ser EMB-RC) y **cumple**; con M-15 de SC-027, son 9 cumplen, 4 no cumplen y 2 sin datos (`resultados/metricas-post-rnf-05.json`). Todo es simulado.

**Actualización 2026-12-26 (SC-027):** el balance de arriba es el de la línea base. Tras la caché de nginx para el semáforo, M-15 pasa a 66.8 ms y **cumple**: 8 cumplen, 5 no cumplen, 2 sin datos (resultados/metricas-post-rnf-06.json).

### 3.1 Réplicas adicionales de M-02, M-03 y M-04 (2026-12-29, SC-052)

Las tres siguen siendo **simuladas**. Los valores de la tabla anterior vienen de una sola ventana de 720 h; para saber cuánto pesa el azar se repitió la campaña con **30 réplicas nuevas**, con las semillas consecutivas 20261207 a 20261236 (fijadas de antemano; no se descartó ninguna). Datos y guion en `docs/03-confiabilidad/datos/replicas-30-m02-m03-m04.{mjs,json}` (`node docs/03-confiabilidad/datos/replicas-30-m02-m03-m04.mjs`).

| ID | Media de 30 réplicas | IC 95 % de la media | Meta | Réplicas que cumplen | Veredicto |
|---|---|---|---|---|---|
| M-02 (menor MTTF de un sensor) | 47.1 h (mín. 33.1, máx. 71.3) | 43.7 a 50.6 h | ≥ 48 h | 12 de 30 | **Inconcluso**: la meta cae dentro del intervalo; la estimación puntual queda un poco por debajo |
| M-03 (órdenes con SIN_ACK o DESVIO) | 11.73 % (mín. 9.7, máx. 13.8) | 11.40 a 12.07 % | ≤ 10 % | 1 de 30 | **No cumple**, coherente con el valor esperado de 11.68 % |
| M-04 (mayor MTTR de un sensor) | 139.5 min (mín. 63.2, máx. 319.3) | 115.9 a 163.1 min | ≤ 60 min | 0 de 30 | **No cumple** |

Lectura: las réplicas confirman M-03 y M-04 como «No cumple» y muestran que la medición única de M-02 (38.7 h) era pesimista, pero sin llegar a demostrar que cumpla. La tabla de resultados de arriba no se modificó: el valor oficial de cada métrica sigue siendo el de la medición única y estas réplicas lo complementan.

### 3.2 Simulacro de evacuación para M-06 (2026-12-29, SC-054)

Se hizo en el servidor local, con una sola persona en los dos papeles (emitía, confirmaba y cerraba). Las horas las registró el servidor en `alertas_evacuacion`; se leyeron con `docs/09-metricas/datos/m06-simulacro.mjs` y los datos están en `docs/09-metricas/resultados/m06-simulacro-2026-12-29.json`.

| Dato | Valor |
|---|---|
| Alertas emitidas / confirmadas / sin confirmar | 11 / 10 / 1 (la última quedó EMITIDA) |
| Zonas distintas | 1 de 5 (Barrio El Vado); el plan era 2 rondas por zona y no se cumplió |
| Tiempo emisión → confirmación | mínimo 4.0 s, mediana 4.9 s, **percentil 95 = 11.3 s (0.19 min)**, máximo 12.1 s |
| Meta | ≤ 45 min |

**Lectura (honesta):** el número queda muy por debajo de la meta, pero **no es concluyente**. Las confirmaciones tardaron segundos porque una sola persona hizo los dos papeles y confirmó sin una pausa de verificación; el simulacro mide la rapidez del sistema y de los clics, no el tiempo que tardaría una autoridad local en confirmar una evacuación, que es lo que la métrica quiere responder. No se descartó ni se repitió ningún intento. Por eso la tabla de resultados sigue en «Sin datos» para M-06: no hay alertas reales, y este simulacro no permite decir que el protocolo cumple 45 minutos. Para un dato útil haría falta otra persona como autoridad y pausas reales de verificación.


**Ronda 2 (2026-12-29, SC-055).** Se repitió el simulacro siguiendo el protocolo (2 alertas por zona en las 5 zonas, con unos 7 minutos entre una alerta y la siguiente). Cuenta lo emitido después de las 23:50 UTC; datos en `docs/09-metricas/resultados/m06-simulacro-ronda2-2026-12-29.json`, generados con `m06-simulacro.mjs --desde 2026-12-29T23:50:00`. La ronda 1 no se modificó.

| Dato | Ronda 2 |
|---|---|
| Alertas emitidas / confirmadas / sin confirmar | 10 / 10 / 0 (3 quedaron en «Evacuación confirmada» sin cerrar: Barrio El Vado 19:50, La Esperanza 20:07 y San Gabriel 20:17, hora local) |
| Zonas distintas | 5 de 5 |
| Tiempo emisión → confirmación | mínimo 4.7 s, mediana 6.2 s, **percentil 95 = 10.5 s (0.18 min)**, máximo 12.9 s |
| Meta | ≤ 45 min |

**Lectura de la ronda 2:** cubre las 5 zonas, pero los 7 minutos de pausa fueron entre alertas, no entre emitir y confirmar, y los tiempos siguen siendo de segundos y la misma persona sigue en los dos papeles. Sigue sin ser concluyente para la meta de 45 minutos: demuestra que el flujo emitir, confirmar y cerrar funciona en todas las zonas y que el sistema no añade demora apreciable, no cuánto tardaría una autoridad real. M-06 se mantiene en «Sin datos» como dato real. Observación: en una prueba aparte contra el servidor real, el mapa de zonas se dibujó con tamaño cero hasta forzar un cambio de tamaño de la ventana; en la ronda las zonas cargaron. Es intermitente y no se corrigió el código.

### 3.3 Piloto de usabilidad SUS (2026-12-29 y 2026-12-30, SC-056, SC-057 y SC-065)

Cuestionario SUS anónimo (10 preguntas) contestado por 11 estudiantes de la UTMACH (9 de 6.º semestre, 1 de 8.º y 1 sin indicar). Datos en `docs/12-usabilidad/`.

| Dato | Valor |
|---|---|
| Participantes | 11 (puntajes 65.0, 90.0, 85.0, 62.5, 60.0, 75.0, 100.0, 90.0, 67.5, 90.0 y 95.0) |
| Media / mediana | **80.0** / 85.0 |
| Intervalo del 95 % | 70.4 a 89.6 |
| Criterio RNF-07 | SUS ≥ 70 |

**Lectura (honesta):** en la muestra de 11 estudiantes se cumple el criterio (media 80.0; 7 de 11 puntajes de 70 o más) y el intervalo del 95 % excluye 70 por 0.4 puntos, un margen pequeño. Tres de los once participantes contradicen su propia respuesta sobre la facilidad de uso; se dejó sin corregir (detalle y sensibilidad en `docs/12-usabilidad/protocolo-sus.md`, sección 6). No hubo operadores reales ni se registraron las tareas ni el tiempo de la maniobra, así que el resultado vale para esta muestra y no se extrapola.
## 4. Decisiones que salen de las métricas

| Métrica | Decisión que habilita | Quién decide | Estado |
|---|---|---|---|
| M-03 | Cambiar la meta (por ejemplo a ≤ 15 % con justificación) o reducir la pérdida de ACK del escenario | Responsable del proyecto | **Decidido el 2026-12-28 (SC-046): se mantiene la meta de 10 % y M-03 queda «No cumple», declarado.** No se cambió la meta ni el escenario para aprobar la métrica |
| M-05 | Segundo sensor de nivel en EMB-LJ (SC-029, hecho) | Responsable del proyecto | Hecha: 99.996 % en EMB-LJ y 99.953 % en EMB-RC |
| M-04 | Repuestos y plan de mantenimiento del piezómetro y del sensor RC-NIV-02 | Responsable de confiabilidad | Propuesta |
| M-14 | Aceptar, corregir o declarar H-05 antes de `v1.0.0` | Responsable del proyecto | **Hecho**: corregida el 2026-12-28 (SC-045; cierra SC-011) |
| M-15 | Caché de 3 s del semáforo en nginx (SC-027) y compresión gzip (SC-031, hechas; los paquetes de JavaScript bajan 66 a 71 %) | Desarrollador backend | Hecha |
| M-02 | No priorizar por este valor solo; repetir con más réplicas | Responsable de confiabilidad | Declarado |

## 5. Comparación antes y después de un cambio

Las métricas marcadas «no debe degradarse» se comparan antes y después de un cambio de emergencia. La tolerancia es lo que puede empeorar sin considerarse degradación.

| Métrica | Tolerancia | Qué compara |
|---|---|---|
| M-01 | 0.1 puntos | Que el MFA no reduzca la disponibilidad |
| M-03 | 1 punto | Que el MFA no aumente las aperturas manuales |
| M-06 | 2 min | Que el paso extra de autenticación no demore la evacuación |
| M-07, M-08, M-11, M-12, M-13 | 0 | Que el cambio no deje un requisito sin prueba, rompa la arquitectura ni quite poder de detección |
| M-09 | 2 s | Que los servicios sigan recuperándose igual |

Procedimiento: `pnpm metricas:calcular --etiqueta v1.0.0` al crear la línea base y `pnpm metricas:calcular --etiqueta v2.0.0` al terminar el cambio. Luego `pnpm metricas:comparar docs/09-metricas/resultados/metricas-v1.0.0.json docs/09-metricas/resultados/metricas-v2.0.0.json` termina con error si una métrica protegida se degrada. M-01 y M-06 solo se podrán comparar cuando existan datos de las dos versiones.

## 6. Perfil cuantitativo de calidad (ISO 25010)

| Característica | Métricas | Estado | Comentario |
|---|---|---|---|
| Adecuación funcional | M-07, M-11, M-12, M-13 | Cumple en las 4 | Evidencia fuerte: trazabilidad, modelo formal y certificación estadística |
| Fiabilidad | M-01 a M-05, M-09 | **Mixto**: M-09 cumple; M-02, M-03, M-04 y M-05 no cumplen (simuladas); M-01 sin datos | La debilidad está en el equipo único y en el sensor único de nivel, no en el software |
| Eficiencia de desempeño | M-15 | **Cumple** (66.8 ms con 200 usuarios) | Medido en el mismo equipo; la ingesta firmada (meta p95 < 200 ms) se midió aparte el 2026-12-27 (`datos/ingesta-20261227.json`): cumple hasta 5 remitentes simultáneos (88 ms) y no cumple con 10 o más (225 ms); la carga real es de menos de 1 petición por segundo |
| Mantenibilidad | M-08, M-10 | Cumple en las 2 | Arquitectura sin violaciones; cobertura mínima de 91.44 % |
| Seguridad | Sin métrica automática en este catálogo | **Sin medición cuantitativa** | La evidencia es cualitativa: `docs/02-seguridad/matriz-riesgos.md` y el escaneo de secretos y dependencias del CI |
| Usabilidad | SUS (RNF-07), piloto de 11 estudiantes | **Piloto: 80.0, cumple en la muestra** | Media 80.0 y mediana 85.0; el intervalo del 95 % va de 70.4 a 89.6. Sin operadores reales ni tareas verificadas (sección 3.3) |
| Compatibilidad y portabilidad | Ninguna | **Sin medición** | Hay pruebas e2e en Chromium, Firefox y móvil, pero no una métrica |

**Lectura del perfil.** Las cualidades que dependen del código verificable (corrección, arquitectura, pruebas) están medidas y cumplen. Las que dependen de la operación real (disponibilidad, evacuación, usabilidad) no tienen datos de campo, y las que se midieron con datos simulados de confiabilidad **no cumplen** por motivos de diseño del escenario y de infraestructura. Es una imagen honesta: el producto es sólido donde se puede verificar y tiene riesgos declarados donde no.

## 7. Limitaciones

1. M-02 a M-05 dependen de supuestos del simulador (fallos exponenciales con medias fijadas por el escenario). Son útiles para diagnosticar, no para afirmar el comportamiento de equipos reales.
2. M-09 se midió con 5 y 3 repeticiones en un único servidor.
3. M-15 se midió con generador y servidor en la misma máquina, lo que sesga hacia latencias menores.
4. M-12 vale para el modelo de uso supuesto y solo para el dominio.
5. Los umbrales de M-09 y M-12 son propuestos por el autor del catálogo y no vienen de un requisito; están marcados como tales.
6. M-14 mide cuántos hallazgos faltan por decidir, no su gravedad.
