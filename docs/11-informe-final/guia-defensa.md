# Guía de defensa: cómo navegar la evidencia

La defensa es una auditoría técnica (sección 11 del curso). Esta guía responde, para cada pregunta posible, **qué abrir y qué comando ejecutar**. Todo se encuentra en el repositorio, en la versión `v2.0.0`.

## 1. Cómo se recorre la cadena

Punto de entrada único: `docs/10-matriz/matriz-maestra.md`. Cada fila es un requisito y cada columna apunta al siguiente artefacto:

Requisito → Riesgo (`docs/02-seguridad/matriz-riesgos.md`) → Control (misma matriz) → Especificación (`docs/04-especificacion/especificacion-formal.md`) → Modelo (`docs/05-modelo-formal/`) → Prueba (identificador TC en `apps/`, `packages/`, `tests/`, `infra/`) → Configuración (`docs/07-scm/inventario-ci.md`) → Versión (tag) → Métrica (`docs/09-metricas/`) → Evidencia (documento o resultado guardado).

Para encontrar una prueba: `git grep "TC-1142"`. Para ver el código de una regla: `git grep "@req RN-02"`.

## 2. Preguntas posibles y respuesta con evidencia

| Pregunta del curso | Qué mostrar |
|---|---|
| Demuestre que el requisito RN-02 está satisfecho | Fila RN-02 de la matriz maestra: 27 pruebas; especificación `SUPERA` en la sección 4 de la especificación; propiedad P-01 verificada en `resultados/seguridad.txt`; mutante que la viola en `resultados/mutante-ejecutar.txt`. Ejecutar `pnpm test:domain:breve` y `pnpm modelo:verificar` |
| ¿Qué evidencia demuestra que este control reduce el riesgo R-XX? | Matriz de riesgos, sección 3 (columna Evidencia) y sección 3.1 (riesgo a requisitos). Después, la fila del requisito en la matriz maestra con sus pruebas |
| ¿Qué propiedad del modelo garantiza este comportamiento? | `docs/05-modelo-formal/expediente-verificacion.md`, sección 4 (Requisito → Propiedad → Verificación → Resultado → Evidencia) |
| ¿Qué ocurre si se viola esta invariante? | Sección 7 del mismo expediente: contraejemplos y mutantes. Ejemplo: sin RN-06 el modelo encuentra una autoaprobación en 4 pasos |
| Demuestre que el cambio no rompió un requisito ya validado | `docs/08-cambio-emergencia/rfc-001-mfa.md`, sección 8 (regresión) y `pnpm verificar` en `v2.0.0`; las 150 pruebas de dominio previas pasan sin modificarse. Para REQ-C02: 26 pruebas de regresión de RN-02, RN-04, RN-05 y RN-06 |
| ¿Cuál es la línea base válida y cómo lo demuestra? | `v2.0.0` en `b6f05df`. `git rev-parse v2.0.0^{commit}`, luego `pnpm scm:manifiesto v2.0.0` y comparar la huella global con `docs/07-scm/lineas-base/v2.0.0.manifiesto.json` (`83ce718dfae2…`). La anterior es `v1.0.0` (`d42620d6ab49…`) |
| ¿Qué métrica respalda su afirmación de confiabilidad? | M-12 (0.99997, fórmula y fuente en el catálogo) y M-13; y, con honestidad, M-02 a M-05 que **no cumplen**. Todas con fórmula, fuente, unidad y naturaleza del dato en `docs/09-metricas/catalogo-metricas.md` |
| El modelo afirma X y la evidencia muestra Y: ¿cuál artefacto está equivocado? | Procedimiento: (1) ejecutar el modelo y la prueba, (2) comparar con la especificación de la sección 6 del documento de especificación, (3) corregir el artefacto que contradice el catálogo de requisitos. Caso real: H-01, el código aceptaba 15:00 exactos y el requisito decía «menos de 15 minutos»; estaba equivocado el **código** (SC-008, prueba TC-1100) |

## 3. Preguntas incómodas (con la respuesta honesta)

| Pregunta | Respuesta |
|---|---|
| ¿Demuestra que la MFA no degradó la disponibilidad? | No. M-01 no tiene datos de operación y M-09 y M-15 no se volvieron a medir. Está declarado en `rfc-001-mfa.md`, sección 9 |
| ¿Por qué el tag `v2.0.0` se movió? | Se creó antes de que el CI de `main` estuviera en verde; falló. Se corrigió el CI (SC-020) y se recreó el tag sobre `b6f05df`. Los manifiestos prueban el contenido del tag actual |
| ¿Por qué RF-01 y RF-02 no tienen especificación ni modelo? | La fase 4 pide al menos 3 requisitos críticos; se formalizaron 7 del proceso de maniobra. Los 12 huecos restantes están declarados en la matriz maestra |
| ¿Por qué hay métricas que no cumplen? | Porque es lo que miden los datos. M-02 a M-05 son simulados y M-15 se midió en un solo equipo. No se cambiaron umbrales para aprobar. Decisiones pendientes: sección 4 del catálogo de métricas |
| ¿El modelo cubre la MFA o las emergencias completas? | El modelo extendido cubre REQ-C02 (seguridad, tope, paso y mutantes). No se repitió la vivacidad de RN-14 sobre el modelo extendido. La MFA no tiene modelo propio |
| ¿Se probó en un teléfono Android? | No. El APK compila en modo demo; las pruebas móviles corren en Chromium emulando un Pixel 7 |
| ¿Hay pruebas de integración con PostgreSQL? | Solo la creación de la base con los SQL en el CI y el sistema completo manual de `v0.1.0` (10 de 10). No hay casos de integración automáticos todavía |
| ¿Los datos de sensores son reales? | No. Son simulados y reproducibles (semilla 20261206). El ESP32 real no se probó |

## 4. Verificaciones que se pueden ejecutar en vivo

| Objetivo | Comando | Tiempo aproximado |
|---|---|---|
| Todo el producto sin e2e | `pnpm verificar:rapido` | 1 minuto |
| Reglas de dominio | `pnpm test:domain:breve` | 10 segundos |
| Modelo formal de LB-1 (primera vez: `pnpm modelo:instalar`) | `pnpm modelo:verificar` | minutos |
| Incidente REQ-C02 | `pnpm modelo:verificar --c02` | minutos |
| Certificación estadística | `pnpm cleanroom:certificar` | 26 segundos |
| Matriz maestra al día | `pnpm matriz:maestra:verificar` | 10 segundos |
| Diferencias entre líneas base | `pnpm scm:comparar v1.0.0 v2.0.0` | 5 segundos |
| Métricas antes y después | `pnpm metricas:comparar docs/09-metricas/resultados/metricas-pre-lb1.json docs/09-metricas/resultados/metricas-post-rfc-001.json` | 1 segundo |

## 5. Para cada integrante

El equipo tiene 1 integrante, que debe poder defender los 10 requisitos críticos de la sección 14 del informe final. Orden de estudio sugerido: RN-02 (por qué 40 %), RN-06 (dos personas), RN-05 (frontera de 15 minutos), RN-14 (qué pasa si el actuador no responde), REQ-C02 (por qué se contradice y qué se decidió) y RFC-001 (alcance y límites).
