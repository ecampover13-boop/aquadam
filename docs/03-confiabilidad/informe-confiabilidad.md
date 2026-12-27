# Informe cuantitativo de confiabilidad (Fase 2, RNF-04, RNF-05, RNF-12)

Elemento de configuración: **CI-CONF-01** · Versión analizada: `develop` @ `18717b1` + este bloque · Fecha: 2026-12-24.

## 0. Qué tipo de datos son (leer primero)

| Origen | Qué mide | Naturaleza |
|---|---|---|
| Campaña controlada (`pnpm confiabilidad:campana`) | Fallos de sensores y órdenes al actuador durante 720 h simuladas (30 días) | **Simulada**, reproducible (semilla 20261206). Los tiempos medios de entrada son supuestos del escenario (`apps/simulator/src/escenario.mjs`), no mediciones de equipos reales |
| Recuperación real (`pnpm recuperacion`) | Tiempo que el servicio deja de responder al reiniciar un contenedor del servidor, sondeado cada 500 ms desde fuera | **Real**, en el servidor de pruebas (Docker en un solo PC) |

No hay datos de campo: el proyecto no tiene sensores ni actuador físicos (el ESP32 queda simulado). Por eso este informe **calcula e interpreta**
los indicadores y **no afirma** el comportamiento de equipos reales. Las cifras simuladas validan el método y el diagnóstico; no sustituyen una operación de 30 días.

Archivos de datos (versionados, con los que se puede repetir todo):
`docs/03-confiabilidad/datos/fallos-720h-semilla20261206.csv`, `resultados-720h-semilla20261206.json`, `recuperacion-api.jsonl`, `recuperacion-bd.jsonl`.

## 1. Fórmulas (catálogo de métricas M-01 a M-05)

| Indicador | Fórmula | Unidad |
|---|---|---|
| MTTR | Σ duración de fallos reparados ÷ n.º de fallos reparados | min |
| MTTF | tiempo en servicio ÷ n.º de fallos, con tiempo en servicio = ventana − tiempo caído | h |
| MTBF | MTTF + MTTR | h |
| Disponibilidad de un componente | tiempo en servicio ÷ ventana (observada) · MTTF ÷ (MTTF + MTTR) (teórica) | % |
| Disponibilidad de una función redundante | 1 − tiempo con **todos** sus componentes caídos a la vez ÷ ventana | % |
| Tasa de apertura manual (M-03) | órdenes con SIN_ACK o DESVIO ÷ órdenes al actuador | % |
| Presupuesto de caída mensual | (1 − objetivo) × 720 h = 0,005 × 720 h | 3,6 h |

Una falla sin reparar al final de la ventana cuenta como caída hasta el final (`intervalosCaido`, prueba TC-1090).

## 2. Resultados con datos simulados (720 h, semilla 20261206)

### 2.1 Sensores

MTTF y MTTR de entrada = valores del escenario. «Obs.» = calculado desde el historial de fallos generado.

| Sensor | Tipo | MTTF / MTTR de entrada (h / min) | Fallos | MTTF obs. (h) | MTTR obs. (min) | MTBF obs. (h) | Disp. teórica (%) | Disp. observada (%) |
|---|---|---|:-:|---|---|---|---|---|
| RC-NIV-01 | NIVEL | 72 / 45 | 7 | 102,1 | 47,7 | 102,9 | 98,969 | 99,227 |
| RC-NIV-02 | NIVEL | 48 / 90 | 15 | 46,5 | 90,4 | 48,0 | 96,970 | 96,861 |
| RC-QIN-01 | CAUDAL | 60 / 60 | 18 | 38,7 | 75,8 | 40,0 | 98,361 | 96,840 |
| RC-PLU-01 | PRECIPITACION | 120 / 30 | 4 | 179,4 | 38,3 | 180,0 | 99,585 | 99,646 |
| RC-PZM-01 | PIEZOMETRO | 200 / 120 | 5 | 142,1 | 114,6 | 144,0 | 99,010 | 98,674 |
| LJ-NIV-01 | NIVEL | 90 / 40 | 7 | 102,3 | 32,3 | 102,9 | 99,265 | 99,477 |
| LJ-NIV-02 | NIVEL | 90 / 40 | 11 | 64,7 | 44,4 | 65,5 | 99,265 | 98,870 |
| LJ-QIN-01 | CAUDAL | 80 / 50 | 8 | 89,4 | 36,8 | 90,0 | 98,969 | 99,319 |
| LJ-PLU-01 | PRECIPITACION | 150 / 30 | 4 | 179,6 | 23,3 | 180,0 | 99,668 | 99,785 |

**Cómo leer la tabla.** Con 4 a 18 fallos por sensor, el error relativo de un MTTF estimado ronda 1/√n: entre 24 % (18 fallos) y 50 % (4 fallos).
Por eso un MTTF observado de 179 h frente a 120 h de entrada (RC-PLU-01) o de 38,7 h frente a 60 h (RC-QIN-01) **no indica que el modelo falle**:
está dentro del ruido de una sola ventana de 30 días. Un MTTF observado solo se compara con un umbral cuando hay muchos más fallos.

### 2.2 Función «nivel del embalse» (sensores en paralelo)

La función de nivel falla solo si todos sus sensores de nivel están caídos a la vez. Se repitió la campaña con 30 semillas distintas para ver la dispersión.

| Embalse | Sensores de nivel | Disp. con la semilla del escenario (%) | Media de 30 réplicas (%) | Mínimo (%) | Máximo (%) | Objetivo mensual 99,5 % |
|---|---|---|---|---|---|---|
| EMB-RC | RC-NIV-01, RC-NIV-02 (redundantes) | 100,000 | 99,953 | 99,532 | 100,000 | Cumple en las 30 réplicas |
| EMB-LJ | LJ-NIV-01, LJ-NIV-02 (redundantes desde SC-029) | 100,000 | 99,996 | 99,924 | 100,000 | Cumple en las 30 réplicas |

**Antes y después (SC-029).** Con el sensor único de EMB-LJ la media de las 30 réplicas era 99,291 % (mínimo 98,595 %) y no cumplía; con el segundo sensor es 99,996 % (mínimo 99,924 %). Los datos de los demás componentes no cambian: LJ-NIV-02 usa un generador aleatorio propio (`flujoPropio`) y los otros nueve salen idénticos a la campaña anterior. La observación y la medición son simuladas.

Cálculo teórico con dos sensores en LJ (coincide con la medición de arriba): disponibilidad por sensor = 90 ÷ (90 + 40/60) = 0,99265; indisponibilidad de la función = (1 − 0,99265)² = 0,000054 → **99,995 %**.

Qué ocurre cuando falla el nivel: sin lectura válida de nivel el semáforo nunca se muestra verde (ADR-05, TC-413). La falla degrada el servicio (amarillo) pero no lo vuelve peligroso.

### 2.3 Canal remoto de maniobra (actuador)

1000 órdenes con las probabilidades del escenario: pérdida de ACK 8 %, desvío de apertura 4 %.

| Resultado | Órdenes | Qué hace el sistema |
|---|---|---|
| OK | 892 | La maniobra termina `EJECUTADA` |
| SIN_ACK | 66 | El vigilante (RN-14, TC-121) pasa a `REQUIERE_MANUAL` a los 30 s |
| DESVIO | 42 | El ACK trae otra apertura: no se acepta y pasa a manual (TC-032) |
| **Total que exige apertura manual** | **108 (10,8 %)** | Intervalo de confianza 95 % (Wilson): 9,0 % a 12,9 % |

Valor esperado con los parámetros: 0,08 + 0,92 × 0,04 = **11,68 %**. El umbral de M-03 es ≤ 10 %: **el escenario, tal como está configurado, no puede cumplirlo**
(el 10,8 % medido tiene un intervalo que incluye 10 %, pero el esperado lo supera). La decisión pendiente está en la sección 5.

## 3. Resultados con datos reales: recuperación tras un fallo inducido

Se reinició el contenedor de la API (5 veces) y el de la base de datos (3 veces) con `docker restart`, sondeando cada 500 ms desde fuera del servidor (a través de nginx).
Tiempo caído = desde la primera sonda fallida hasta 5 sondas correctas seguidas (`tiempoRecuperacion`, TC-1093 a TC-1096).

| Componente reiniciado | Sonda | Repeticiones | Tiempos caídos (s) | Media (s) | Máximo (s) |
|---|---|:-:|---|---|---|
| API | `/health/live` | 5 | 1,556 · 1,517 · 1,571 · 1,548 · 1,526 | **1,54** | 1,57 |
| Base de datos | `/health/ready` (503 si la base cae) | 3 | 2,104 · 1,028 · 5,253 | **2,79** | 5,25 |

Todas las repeticiones se recuperaron **sin intervención manual**: es la evidencia real de RNF-12 para los servicios (reinicio automático, healthcheck y nginx que vuelve a resolver la API).
Con 3 repeticiones la base de datos tiene poca muestra y una dispersión grande (1,0 s a 5,3 s): la media es orientativa.

**Qué implica para RNF-04.** El presupuesto mensual es de 3,6 h = 12 960 s. Con un MTTR de 1,54 s (API) caben unos 8 400 reinicios al mes sin pasar de 99,5 %; con 2,79 s (base) unos 4 600.
El MTTR de los servicios **no es la amenaza** de la disponibilidad: lo es el equipo que los aloja.

**Datos que no se pueden usar.** Durante este proyecto el servidor quedó caído al menos 2 veces porque Docker no arrancó tras reiniciar el PC (la base no tenía política de reinicio).
No se registró cuánto duró cada caída, así que **no se usa como dato cuantitativo**. Hoy la base y la API tienen `restart: unless-stopped`, pero Docker Desktop sigue necesitando que alguien inicie sesión en Windows.

## 4. Fallo → Frecuencia → Impacto → Recuperación → Indicador

| Fallo | Frecuencia | Impacto | Recuperación | Indicador y fuente |
|---|---|---|---|---|
| Sensor de nivel de EMB-RC (hay 2) | 7 y 15 fallos en 30 días (simulado) | Bajo: el otro sensor cubre; función 99,95 % de media | Reparación del sensor, MTTR 48 a 90 min | Disponibilidad de la función; M-02, M-04 |
| Sensores de nivel de EMB-LJ (2 desde SC-029) | 7 y 11 fallos en 30 días (simulado) | Bajo: el otro sensor cubre; función 99,996 % de media, 99,92 % en la peor réplica. Antes, con el sensor único: 99,29 % y 98,6 % | Reparación, MTTR 32 a 44 min | Disponibilidad de la función; M-05 |
| Caudal de entrada RC-QIN-01 | 18 fallos en 30 días (simulado), el componente más frecuente | Medio: la simulación de caudales (P5) pierde su dato de entrada; 96,84 % | MTTR 76 min | M-02, M-04 |
| Piezómetro RC-PZM-01 | 5 fallos (simulado) | Medio: seguridad estructural sin dato durante el fallo | **MTTR 115 min, el más largo** | M-04 |
| Pluviómetros | 4 fallos cada uno (simulado) | Bajo: hay pronóstico externo con caché (RF-14) | 23 a 38 min | M-02 |
| Canal remoto de maniobra | 10,8 % de las órdenes (simulado) | **Alto**: la maniobra no termina sola; en una crecida hace falta una persona en campo | Automática a los 30 s hacia apertura manual (RN-14); luego depende del operador | M-03 |
| API (proceso) | Sin fallos espontáneos observados | Pérdida de lecturas durante unos 1,5 s; el simulador reintenta | **1,54 s medidos**, automática | MTTR real; RNF-04 |
| Base de datos | Sin fallos espontáneos observados | La API responde 503 en `/health/ready` | **2,79 s medidos**, automática | MTTR real |
| Pronóstico externo (Open-Meteo) | No medido | Bajo: circuito abierto y caché (TC-1030 a 1037) | Automática | Prueba funcional |
| PC o Docker apagado | 2 veces en el proyecto, sin duración registrada | **Total**: todo el servicio | Manual (hoy); no medida | RNF-04, sin dato cuantitativo |

## 5. Diagnóstico técnico

**Qué componentes amenazan más la confiabilidad, en orden y con su base:**

1. **El equipo único que aloja el servicio** (impacto total). No hay medición del MTTF del PC; hay 2 incidentes sin tiempos. Es el mayor riesgo, y el único que este informe no puede cuantificar.
2. **El sensor de nivel de EMB-LJ (resuelto en SC-029).** Era el único punto de falla medido con efecto en el semáforo (99,29 % de media). Con el segundo sensor queda en 99,996 %, simulado; en el equipo real falta comprobar que los dos fallan de forma independiente (alimentación y comunicaciones distintas).
3. **El canal remoto del actuador.** Con los parámetros del escenario, 11,7 % esperado de órdenes terminan en apertura manual, sobre el umbral de 10 %.
4. **RC-QIN-01 y RC-PZM-01** por frecuencia (18 fallos) y por duración de reparación (115 min), respectivamente.

**Acciones propuestas, cada una con su indicador de verificación. Ninguna depende de un solo número:**

| Acción | Justificación cuantitativa | Cómo se verifica | Estado |
|---|---|---|---|
| Segundo sensor de nivel en EMB-LJ | 99,29 % → 99,995 % (sección 2.2) | Repetir la campaña con 2 sensores en el escenario | **Hecha (SC-029)**: 99,996 % de media, 99,924 % el mínimo |
| Decidir M-03: bajar la pérdida de ACK o corregir el umbral con justificación | Esperado 11,68 % contra umbral 10 % (sección 2.3) | M-03 con intervalo de confianza, no solo con el promedio | **Decisión pendiente** (la toma el responsable del proyecto) |
| Disponibilidad del anfitrión: arranque automático de Docker y del servicio al encender el PC, y respaldos fuera del equipo | El MTTR de los servicios es de segundos; el del anfitrión no está medido | Registrar cada caída con hora de inicio y fin (`pnpm disponibilidad` en marcha) | **Parcial**: reinicio de contenedores hecho; arranque del PC pendiente |
| Repuestos y plan de mantenimiento para el piezómetro y RC-NIV-02 | MTTR de 115 y 90 min, sobre el umbral de M-04 (≤ 60 min) | M-04 por sensor | **Propuesta** |
| Informar con intervalos y repeticiones, no con un promedio | El error de un MTTF con menos de 20 fallos es de 24 % o más | Réplicas con distintas semillas, como en la sección 2.2 | **Hecho** en este informe |

## 6. Interpretación contra los umbrales del catálogo (`docs/09-metricas/catalogo-metricas.md`)

| Métrica | Umbral | Resultado | Conclusión |
|---|---|---|---|
| M-01 disponibilidad de la API | ≥ 99,5 % mensual | Sin 30 días de datos reales | **No demostrado**: el monitor existe y la campaña de recuperación muestra que los servicios no son el límite |
| M-02 MTTF de sensores | ≥ 48 h | Entradas 48 a 200 h; observados 38,7 a 179,6 h | RC-NIV-02 (48 h) cumple solo en el límite; RC-QIN-01 observado 38,7 h está dentro del ruido (60 h de entrada, 18 fallos) |
| M-03 apertura manual | ≤ 10 % | 10,8 % (9,0 a 12,9 %); esperado 11,68 % | **No cumple con los parámetros actuales** |
| M-04 MTTR de sensores | ≤ 60 min | RC-NIV-02 90 min, RC-PZM-01 115 min, RC-QIN-01 76 min | **No cumple** en 3 de 9 sensores |

## 7. Límites

1. Los datos de sensores y actuador son simulados: dependen de los supuestos del escenario y de una distribución exponencial de fallos.
2. La campaña usa una sola ventana de 30 días con la semilla del escenario más 30 réplicas; no reemplaza 30 días de operación real.
3. La medición de recuperación es de un solo servidor, con 5 y 3 repeticiones.
4. No se midió la caída del anfitrión; es el mayor riesgo declarado.

## 8. Cómo repetir

```powershell
pnpm confiabilidad:campana
pnpm recuperacion --contenedor aquadam-servidor-api-1 --repeticiones 5
pnpm recuperacion --contenedor aquadam-servidor-db-1 --ruta /health/ready --repeticiones 3
```

`pnpm recuperacion` reinicia un contenedor a propósito: no se usa con usuarios conectados. En Git Bash, anteponer `MSYS_NO_PATHCONV=1` si se pasa `--ruta`.
