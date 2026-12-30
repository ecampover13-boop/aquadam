# Guía de defensa: cómo navegar la evidencia

La defensa es una auditoría técnica (sección 11 del curso). Esta guía responde, para cada pregunta posible, **qué abrir y qué comando ejecutar**. Todo se encuentra en el repositorio. **La versión entregada es `v2.1.2`** (commit `babcf0b`, 2026-12-28); la evidencia formal (modelo, Cleanroom) es de `v1.0.0` y `v2.0.0` y su versión está en la sección 16.6 del informe. Lo posterior al tag es solo documentación y datos. Las huellas, los comandos y la evidencia crítica de cada requisito están en las secciones 18.5 y 18.6 del informe final.

## 1. Cómo se recorre la cadena

Punto de entrada único: `docs/10-matriz/matriz-maestra.md`. Cada fila es un requisito y cada columna apunta al siguiente artefacto:

Requisito → Riesgo (`docs/02-seguridad/matriz-riesgos.md`) → Control (misma matriz) → Especificación (`docs/04-especificacion/especificacion-formal.md`) → Modelo (`docs/05-modelo-formal/`) → Prueba (identificador TC en `apps/`, `packages/`, `tests/`, `infra/`) → Configuración (`docs/07-scm/inventario-ci.md`) → Versión (tag) → Métrica (`docs/09-metricas/`) → Evidencia (documento o resultado guardado).

Para encontrar una prueba: `git grep "TC-1142"`. Para ver el código de una regla: `git grep "@req RN-02"`.

## 2. Preguntas posibles y respuesta con evidencia

| Pregunta del curso | Qué mostrar |
|---|---|
| Demuestre que el requisito RN-02 está satisfecho | Fila RN-02 de la matriz maestra: 32 pruebas; especificación `SUPERA` en la sección 4 de la especificación; propiedad P-01 verificada en `resultados/seguridad.txt`; mutante que la viola en `resultados/mutante-ejecutar.txt`. Ejecutar `pnpm test:domain:breve` y `pnpm modelo:verificar` |
| ¿Qué evidencia demuestra que este control reduce el riesgo R-XX? | Matriz de riesgos, sección 3 (columna Evidencia) y sección 3.1 (riesgo a requisitos). Después, la fila del requisito en la matriz maestra con sus pruebas |
| ¿Qué propiedad del modelo garantiza este comportamiento? | `docs/05-modelo-formal/expediente-verificacion.md`, sección 4 (Requisito → Propiedad → Verificación → Resultado → Evidencia) |
| ¿Qué ocurre si se viola esta invariante? | Sección 7 del mismo expediente: contraejemplos y mutantes. Ejemplo: sin RN-06 el modelo encuentra una autoaprobación en 4 pasos |
| Demuestre que el cambio no rompió un requisito ya validado | `docs/08-cambio-emergencia/rfc-001-mfa.md`, sección 8 (regresión) y `pnpm verificar` (hoy 14 de 14 en verde con el código de `v2.1.2`, 2026-12-30); las 150 pruebas de dominio previas pasan sin modificarse. Para REQ-C02: 26 pruebas de regresión de RN-02, RN-04, RN-05 y RN-06 |
| ¿Cuál es la línea base válida y cómo lo demuestra? | La entregada es `v2.1.2` en `babcf0b`: `git rev-parse v2.1.2^{commit}`, luego `pnpm scm:manifiesto v2.1.2` y comparar la huella global con `docs/07-scm/lineas-base/v2.1.2.manifiesto.json` (`6ca8e6b2bdfc…`). La línea base del cambio de emergencia es `v2.0.0` (`b6f05df`, huella `83ce718dfae2…`) y la anterior `v1.0.0` (`d42620d6ab49…`). `v2.1.1` es intermedia y no contiene la corrección de H-05 |
| ¿Qué métrica respalda su afirmación de confiabilidad? | M-12 (0.99997, fórmula y fuente en el catálogo) y M-13; y, con honestidad, M-02 (inconcluso con 30 réplicas), M-03 y M-04 que **no cumplen** (son simuladas). Todas con fórmula, fuente, unidad y naturaleza del dato en `docs/09-metricas/catalogo-metricas.md` |
| El modelo afirma X y la evidencia muestra Y: ¿cuál artefacto está equivocado? | Procedimiento: (1) ejecutar el modelo y la prueba, (2) comparar con la especificación de la sección 6 del documento de especificación, (3) corregir el artefacto que contradice el catálogo de requisitos. Caso real: H-01, el código aceptaba 15:00 exactos y el requisito decía «menos de 15 minutos»; estaba equivocado el **código** (SC-008, prueba TC-1100) |

## 3. Preguntas incómodas (con la respuesta honesta)

| Pregunta | Respuesta |
|---|---|
| ¿Demuestra que la MFA no degradó la disponibilidad? | No. M-01 solo tiene una medición parcial de 22.5 h al 100 % (2 697 muestras, 0 caídas, `docs/evidencias/disponibilidad/`), sin los 30 días, y M-09 y M-15 no se volvieron a medir tras la MFA. Declarado en `rfc-001-mfa.md`, sección 9 |
| ¿Por qué el tag `v2.0.0` se movió? (irregularidad declarada; `v2.1.2` no se movió) | Se creó antes de que el CI de `main` estuviera en verde; falló. Se corrigió el CI (SC-020) y se recreó el tag sobre `b6f05df`. Los manifiestos prueban el contenido del tag actual |
| ¿Por qué RF-01 y RF-02 no tienen especificación ni modelo? | La fase 4 pide al menos 3 requisitos críticos; se formalizaron 7 del proceso de maniobra (6 críticos y REQ-C01). Los 12 huecos restantes están declarados en la matriz maestra |
| ¿Por qué hay métricas que no cumplen? | Porque es lo que miden los datos. M-02 a M-05 son simulados (30 réplicas dejan M-02 inconcluso y confirman M-03 y M-04) y M-15 se midió en un solo equipo. No se cambiaron umbrales para aprobar. Decisiones pendientes: sección 4 del catálogo de métricas |
| ¿El modelo cubre la MFA o las emergencias completas? | El modelo extendido cubre REQ-C02 (seguridad, tope, paso, mutantes y, desde 2026-12-26, la vivacidad de RN-14 en 1 976 848 estados). La MFA no tiene modelo propio: es una condición previa a las reglas del dominio y la cubren 25 pruebas |
| ¿Se probó en un teléfono Android? | Sí, con límites. APK de liberación 2.1.0 firmado (SHA-256 `d19ac54f…c916`) en un Xiaomi físico con Android 16, contra la API real, y en emuladores Android 14, Android 10 (con WebView 113) y API 37. Una maniobra pedida en el teléfono se ejecutó desde la web (2026-12-26). No hay más marcas físicas (`docs/10-movil/prueba-telefono-real.md`, `docs/evidencias/apk/v2.1.0/`) |
| ¿Hay pruebas de integración con PostgreSQL? | Sí: 30 de 30 en 7 suites contra una base efímera con PostGIS, con el código de `v2.1.2` (2026-12-30, `docs/evidencias/integracion/`). Cubren RN-03, MFA, emergencias, sesión, lecturas, alertas y dispositivos; no cubren reportes ni la API HTTP completa |
| ¿Los datos de sensores son reales? | No. Son simulados y reproducibles (semilla 20261206). El ESP32 real no se probó |
| ¿Se probó la usabilidad? | Con un piloto: 11 estudiantes, SUS medio de 80.0, mediana de 85.0 e intervalo del 95 % de 70.4 a 89.6, que excluye el umbral de 70 por 0.4 puntos. Cumple en la muestra; no hubo operadores ni se cronometró la maniobra de 4 pasos, así que no se extrapola. Tres personas contradicen su respuesta de «fácil de usar» y no se corrigieron (`docs/12-usabilidad/`) |
| ¿Cumplieron la disponibilidad del 99.5 %? | No se demuestra. No hubo nube (Oracle sin capacidad, AWS bloqueada). Hay una medición local parcial de 22.5 h al 100 %, que no sustituye los 30 días |
| ¿Cuánto tarda una evacuación (M-06)? | No hay dato real. Dos simulacros de una sola persona dieron un percentil 95 de 0.176 min contra 45 min; miden la rapidez del sistema, no la de una autoridad, y no son concluyentes |
| ¿Hay notificaciones push (RF-13)? | Parcial. Las alertas se publican y aparecen en la consola; el push FCM a ciudadanos y el aviso fuera del tablero no están implementados (informe 16.5 y 18.6) |
| ¿Qué defectos conocen sin corregir? | Dos observaciones menores: el mapa de zonas a veces se dibuja con tamaño cero (intermitente) y el mensaje de clave vacía sale en inglés. No afectan las reglas de seguridad; corregirlas exigiría un tag nuevo |
| ¿La matriz y el informe se contradicen en algo? | Sí, en lo declarado en el informe 18.5.4: por ejemplo la matriz maestra lee las métricas de LB-1 y muestra M-14 = No cumple; el valor vigente es 0 (SC-045) |

## 4. Verificaciones que se pueden ejecutar en vivo

| Objetivo | Comando | Tiempo aproximado |
|---|---|---|
| Todo el producto con e2e (14 comprobaciones) | `pnpm verificar` | varios minutos |
| Todo el producto sin e2e | `pnpm verificar:rapido` | 1 minuto |
| Reglas de dominio | `pnpm test:domain:breve` | 10 segundos |
| Modelo formal de LB-1 (primera vez: `pnpm modelo:instalar`) | `pnpm modelo:verificar` | minutos |
| Incidente REQ-C02 | `pnpm modelo:verificar --c02` | minutos |
| Certificación estadística | `pnpm cleanroom:certificar` | 26 segundos |
| Matriz maestra al día | `pnpm matriz:maestra:verificar` | 10 segundos |
| Diferencias entre líneas base | `pnpm scm:comparar v2.0.0 v2.1.2` (33 de 43 elementos modificados) | 5 segundos |
| Huellas de la evidencia crítica | `sha256sum` de los archivos de la sección 18.5.3 del informe | segundos |
| Disponibilidad parcial | `node infra/monitor/disponibilidad.mjs --resumen --archivo docs/evidencias/disponibilidad/disponibilidad-local-2026-12-29-a-30.jsonl` | 1 segundo |
| Puntaje SUS | `node scripts/sus.mjs docs/12-usabilidad/respuestas-sus.csv` | 1 segundo |
| Métricas antes y después | `pnpm metricas:comparar docs/09-metricas/resultados/metricas-pre-lb1.json docs/09-metricas/resultados/metricas-post-rfc-001.json` | 1 segundo |

## 5. Para cada integrante

El equipo tiene 5 integrantes (portada del informe). Cada uno debe poder defender los 10 requisitos críticos de la sección 14 del informe final y navegar la tabla 18.5.2. Orden de estudio sugerido: RN-02 (por qué 40 %), RN-06 (dos personas), RN-05 (frontera de 15 minutos), RN-14 (qué pasa si el actuador no responde), REQ-C02 (por qué se contradice y qué se decidió) y RFC-001 (alcance y límites).
