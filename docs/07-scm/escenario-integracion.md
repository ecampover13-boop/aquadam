# Escenario de integración controlada con conflicto (Fase 7)

Elemento de configuración **CI-SCM-03**. Evidencia: `docs/07-scm/evidencias/escenario-integracion.txt` (transcripción completa de los comandos de Git y su salida). Se repite con `pnpm scm:escenario`.

## 1. Qué es y qué no es

| Pregunta | Respuesta |
|---|---|
| ¿Dónde ocurre? | En un repositorio **temporal** que el script crea con `git init` en la carpeta temporal del sistema y borra al terminar. **No toca** el repositorio del proyecto, su historial ni sus ramas |
| ¿Es un conflicto real de Git? | Sí. Lo produce Git al integrar dos ramas que cambian la misma zona del mismo archivo; no está escrito a mano |
| ¿Es historia real del proyecto? | **No.** Es un escenario controlado y reproducible. Parte del archivo real `reglas.ts` tal como estaba en la línea base LB-1 (fixture `scripts/fixtures/reglas-lb1.ts.txt`, extraído de `v1.0.0`, porque el archivo vivo ya cambió con REQ-C02). La rama B replica el cambio real `a76b166` (frontera de RN-05). La rama A es **ilustrativa** del incidente REQ-C02; en el escenario esa apertura de emergencia **no está implementada** (solo se usa un parámetro); el código real se hizo después de LB-1 |
| ¿Por qué un repositorio aparte? | El conflicto exige hacer commits y fusiones; hacerlos en el repositorio del proyecto contaminaría su historial. Los commits del proyecto los hace el responsable |
| ¿Es repetible? | Sí. Identidad y fechas fijas: con el mismo `reglas.ts` produce los mismos identificadores de commit |

## 2. Qué demuestra, paso a paso

| Paso | Qué ocurre | Qué prueba |
|---|---|---|
| 1 | Se crea la línea base de partida con el `reglas.ts` real y se etiqueta | Punto de comparación |
| 2 | Dos ramas parten del mismo commit de `develop`: `feature/REQ-C02-parametro-emergencia` agrega `APERTURA_EMERGENCIA_PCT: 80` y `feature/SC-008-frontera-vigencia` deja explícita la frontera estricta de RN-05 en la línea de la vigencia | Trabajo paralelo sobre el mismo archivo |
| 3 | Se integra la rama de RN-05 a `develop` con `--no-ff` | Integración limpia |
| 4 | Se integra la rama de REQ-C02 y Git responde **CONFLICT (content)**; el archivo queda `UU` con marcas de conflicto | Detección del conflicto |
| 4 | **La compuerta de calidad rechaza** el archivo con marcas | Un conflicto no resuelto no puede pasar |
| 5 | Se resuelve conservando ambos cambios, con la decisión escrita. La compuerta exige además que RN-02 (40), RN-04 (20) y RN-05 (15) sigan igual | Resolución verificada, sin degradar reglas |
| 6 | `git diff` contra la línea base muestra exactamente 2 líneas agregadas y 1 modificada; las demás reglas no cambiaron | Qué cambió y qué permaneció estable |
| 7 | `git log --graph`, `--first-parent` y `git blame` reconstruyen quién y cuándo cambió cada línea | El historial reconstruye la evolución |
| 8 | `git revert -m 1` deshace la integración de REQ-C02 y deja la frontera de RN-05 | Marcha atrás controlada |

## 3. Decisión de resolución

Los dos cambios **no son excluyentes**: uno documenta la frontera de una regla existente y el otro agrega un parámetro nuevo. Se conservan los dos, sin modificar RN-02, RN-04 ni RN-05. Si los cambios hubieran sido excluyentes (por ejemplo, dos valores distintos para el mismo parámetro), el conflicto habría pasado a una solicitud de cambio con decisión del responsable (`plan-gestion-configuracion.md`, sección 6).

## 4. Qué lección aplica al proyecto real

- El parámetro de REQ-C02 va a tocar este mismo archivo y la regla RN-02. Por eso el cambio de emergencia debe hacerse en una rama `hotfix/` con análisis de impacto y con la compuerta de las reglas (valores del catálogo) activa.
- La compuerta del escenario es una versión simple de lo que ya hace el CI real: `TC-1038` compara los parámetros del dominio con el catálogo de requisitos y la matriz de trazabilidad exige una prueba por requisito.

## 5. Límites

1. Un conflicto de texto en una constante es el caso más simple. No cubre conflictos semánticos (dos cambios que fusionan limpio pero rompen la lógica); esos los detectan las pruebas y el modelo formal.
2. La compuerta del escenario es un verificador pequeño del archivo, no el CI completo.
3. No se probó un conflicto sobre el repositorio de GitHub con pull request: el flujo con pull request se usó de forma real en los 4 hotfix de `SC-001` a `SC-004` (registro de cambios), sin que hubiera conflictos.
