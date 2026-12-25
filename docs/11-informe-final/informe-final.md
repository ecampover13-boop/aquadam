# Informe técnico final de certificación — AquaDam Control

Estructura exigida por la sección 10 del documento «Proyecto Final». Elemento de configuración: CI-DOC-01.
Principio del curso: **lo que no tiene evidencia, no existe.** Cada afirmación de este informe termina en un archivo, un comando o un identificador (TC, R, M, SC) que se puede comprobar.

## 1. Portada e identificación del equipo

| Dato | Valor |
|---|---|
| Proyecto | AquaDam Control: monitoreo de represas, maniobra segura de compuertas y alerta temprana aguas abajo |
| Equipo | Campoverde Belduma Erick Joseph, Darwin Alejandro Esmeraldas Farias, José Andrés Dalgo Urdín, Campoverde Álvarez Roberto Carlos y Cárdenas Chuquimarca Kelly Samantha. El desarrollo y la evidencia técnica del repositorio están a nombre de Erick Campoverde |
| Curso, docente y universidad | Ingeniería de Software II, 6to. semestre paralelo «B», periodo 2026 – E2; docente Ing. Jimmy Molina Ríos, Ph.D.; Universidad Técnica de Machala |
| Versión evaluada | **`v2.0.0`** (línea base LB-2), commit `b6f05df`, 2026-12-24 |
| Línea base anterior | `v1.0.0` (LB-1), commit `451431e` |
| Repositorio | `github.com/ecampover13-boop/aquadam` (privado; acceso a pedido) |
| Fecha del informe | 2026-12-24 |

Cómo reconstruir el estado exacto de cada línea base: `git checkout v1.0.0` o `git checkout v2.0.0`, y comparar con los manifiestos `docs/07-scm/lineas-base/<tag>.manifiesto.json` (huella SHA-256 de cada elemento de configuración). Comando: `pnpm scm:manifiesto <tag>`.

## 2. Resumen ejecutivo

AquaDam Control permite a dos ingenieros abrir o cerrar compuertas de una represa con simulación previa, límites de seguridad y alerta de evacuación aguas abajo. Es un sistema de misión crítica: un error de maniobra puede inundar a personas.

**Qué se demuestra con evidencia**
- 10 requisitos críticos con cadena completa de trazabilidad y 0 huecos (matriz maestra de 45 filas).
- Las reglas RN-02, RN-03, RN-04, RN-05, RN-06, RN-13 y RN-14 verificadas con un modelo formal (TLA+ y TLC) de hasta 24 475 156 estados, y con mutantes que prueban que las propiedades detectan errores.
- Certificación estadística del dominio: 100 000 corridas, 0 fallos, confiabilidad por corrida de al menos 0.99997 con 95 % de confianza.
- Un incidente impuesto (REQ-C02) con la contradicción **demostrada con el modelo**, no con opinión, y resuelto con 4 decisiones aprobadas.
- Un cambio de emergencia (RFC-001, MFA) con la cadena completa hasta una nueva línea base `v2.0.0` y el CI de GitHub en verde.
- 321 identificadores de prueba (TC) distintos en el repositorio; dominio y aplicación con 175 pruebas y cobertura de ramas de 91.76 %.

**Qué NO se demuestra (declarado, no escondido)**
- Disponibilidad de 30 días (no hay datos de operación) y tiempo real de evacuación.
- Usabilidad (prueba SUS con personas) y pruebas en Android real o emulador.
- Comportamiento de sensores y actuador reales: todo es simulado.
- 6 de las 15 métricas no cumplen su umbral (sección 13).
- Pruebas de integración de la API contra PostgreSQL en el CI: el paso existe pero tiene 0 casos.

**Dictamen:** certificado **con reservas** para las reglas de seguridad de la maniobra; **no certificado** para disponibilidad, usabilidad y operación en campo (sección 16).

## 3. Descripción del sistema y criticidad

| Aspecto | Descripción |
|---|---|
| Qué hace | 8 módulos de la API: identidad y acceso, control de compuertas, simulación hidráulica, hidrología (sensores), alertas de riesgo, registro de dispositivos, auditoría y reportes |
| Quién lo usa | 5 roles: VISITANTE, CIUDADANO, OPERADOR, INGENIERO, ADMIN |
| Proceso crítico | Maniobra de compuertas: solicitar, simular, autorizar (otra persona), ejecutar, confirmar. Estados: SOLICITADA, SIMULADA, AUTORIZADA, EN_EJECUCION, EJECUTADA, REQUIERE_MANUAL, CONFIRMADA_MANUAL, RECHAZADA, CANCELADA |
| Por qué es crítico | Abrir de más sin evacuar aguas abajo puede causar muertes; no poder cerrar o saber el estado real de una compuerta también |
| Qué se considera falla grave | Una apertura sobre el 40 % sin evacuación confirmada, una maniobra sin simulación vigente, o una persona que se autoriza a sí misma |

Detalle: `docs/00-arquitectura/arquitectura.md` (vista de contenedores, hexágono, máquina de estados).

## 4. Requisitos y arquitectura

| Tema | Resultado |
|---|---|
| Catálogo | 15 RF, 13 RNF, 13 RN, 10 críticos con criterios de aceptación, más REQ-C02 y RFC-001: `docs/01-requisitos/catalogo-requisitos.md` |
| Arquitectura | Hexagonal por módulo (`domain` puro, `application` con puertos, `infrastructure`). Se hace cumplir con `pnpm arch:check` (4 árboles, 0 violaciones, medida M-08) |
| Clientes | Web Angular 20 y app móvil Ionic/Capacitor comparten **un solo paquete de consola** (`packages/consola`) y la misma API |
| Base de datos | PostgreSQL 16 + PostGIS; 19 tablas: las 16 del modelo pedido (15 de LB-1 más `mfa_tokens`) y 3 propias del proyecto (2 de dispositivos de campo y `emergencias_estructurales`), creadas con `apps/api/database/*.sql` |
| Decisiones | 9 ADR registrados (`arquitectura.md`, sección 5) |
| Honestidad | El APK entregable se compila en **modo demo** (ejecuta el dominio en el teléfono); existe la configuración para apuntar a un servidor real pero no se construyó ni probó en emulador (sección 16) |

## 5. Ingeniería de seguridad (fase 1)

- **Qué se hizo:** 11 activos, 20 riesgos y 2 matrices: Activo → Amenaza → Vulnerabilidad → Riesgo → Control → Evidencia, y Etapa → Riesgo → Práctica → Evidencia.
- **Resultado:** 17 riesgos con control implementado y 3 con control parcial. Riesgos que quedan con residual Alto: R-15 (servicio en una sola PC). Medios: R-01, R-02, R-03, R-04, R-08, R-09, R-16, R-18, R-19, R-20.
- **Controles clave:** Argon2id, JWT de 15 minutos con refresh rotativo, HMAC con nonce entre simulador y API, cadena de hashes de auditoría, límites de tasa, contenedores sin root y, desde `v2.0.0`, MFA en las operaciones críticas.
- **Límites declarados:** sin pruebas dinámicas de seguridad (ZAP), respaldos en la misma máquina, HTTPS depende del túnel, el APK de depuración acepta HTTP.
- **Evidencia:** `docs/02-seguridad/matriz-riesgos.md` (secciones 3 a 7); la matriz maestra lleva cada riesgo a su requisito y su prueba.

## 6. Análisis de confiabilidad (fase 2)

- **Qué se hizo:** matriz Fallo → Frecuencia → Impacto → Recuperación → Indicador, con 720 horas simuladas (semilla 20261206) y recuperación **real** de los servicios reiniciando contenedores.
- **Resultados:** MTTF mínimo de sensores 38.7 h (umbral 48); apertura manual 10.8 % (umbral 10 %); MTTR de sensores 114.6 min (umbral 60); disponibilidad de la función de nivel 99.291 % (umbral 99.5 %); recuperación real: API 1.54 s y base de datos 2.79 s.
- **Diagnóstico:** el mayor riesgo es el equipo único que aloja el servicio (impacto total, no medible); luego el sensor de nivel único de EMB-LJ (con dos sensores subiría a 99.995 %) y el canal remoto del actuador.
- **Límite:** los datos de sensores y actuador son **simulados** (supuestos del escenario); sirven para diagnosticar, no para afirmar el comportamiento de equipos reales.
- **Evidencia:** `docs/03-confiabilidad/informe-confiabilidad.md` y sus datos en `docs/03-confiabilidad/datos/`. Repetir: `pnpm confiabilidad:campana`.

## 7. Aplicación de Cleanroom (fase 3)

- **Qué se hizo:** expediente del módulo `gate-control`: Incremento → Especificación (cajas negra, de estado y clara) → Diseño → Verificación por inspección → Certificación estadística.
- **Resultado:** 100 000 corridas, 1 308 826 operaciones, 9 de 9 estados y 12 de 12 transiciones visitadas, **0 fallos**; confiabilidad por corrida de al menos 0.99997 (95 % de confianza).
- **El motor sí detecta defectos:** de 5 defectos inyectados (entre ellos el real H-01), los 5 se encuentran, el más difícil en 100 corridas.
- **Qué reveló:** RN-03 (una maniobra activa por compuerta) no pertenece al agregado sino al caso de uso y al índice único de la base de datos.
- **Comparación con detectar y corregir:** los defectos de reglas de negocio (H-01, H-03) se encontraron tarde, por la formalización y no por las pruebas; Cleanroom los habría anticipado al escribir la especificación.
- **Límite:** certifica el dominio con un modelo de uso supuesto, no la base de datos, la red ni el actuador. No se volvió a certificar con las emergencias de REQ-C02.
- **Evidencia:** `docs/06-cleanroom/expediente-cleanroom.md`, `docs/06-cleanroom/datos/certificacion.json`. Repetir: `pnpm cleanroom:certificar`.

## 8. Especificación funcional y formal (fase 4)

- **Qué se hizo:** 7 requisitos críticos formalizados (RF-06, RN-02, RN-03, RN-05, RN-06, RN-14, REQ-C01) con estado, 8 operaciones con precondición y postcondición, invariantes y restricciones.
- **Matriz:** Requisito → Operación → Precondición → Postcondición → Invariante → Restricción → Evidencia, en la sección 5 del documento.
- **Ambigüedades detectadas (6):** H-01 y H-03 corregidas en el código y el catálogo; H-02 y H-06 resueltas; **H-04** (la confirmación manual no aplica RN-02 ni RN-04) es una decisión de diseño declarada; **H-05** (la idempotencia no compara parámetros) sigue **aplazada**, con riesgo bajo.
- **Evidencia:** `docs/04-especificacion/especificacion-formal.md`.

## 9. Modelado y verificación (fase 5)

- **Qué se hizo:** modelo TLA+ de la maniobra (`models/gate-control/`), verificado con TLC 1.8.0. 19 ejecuciones en LB-1 y 6 más para el incidente, todas con el resultado esperado.
- **Resultados:** invariantes de seguridad se cumplen en 3 configuraciones (hasta 24 475 156 estados); los 9 estados son alcanzables; la vivacidad de RN-14 se cumple con el vigilante y **se viola sin él** (la maniobra queda en ejecución para siempre).
- **Los mutantes prueban las propiedades:** quitar la última verificación, RN-06 o RN-05 produce contraejemplos de 6, 4 y 6 pasos.
- **Comportamientos no previstos (contraejemplos):** L-1 (la evacuación se revoca después de la última verificación), H-04 y la ausencia del vigilante. Están explicados, no ocultos.
- **Límite:** la verificación es **acotada** (1 a 2 compuertas, 2 a 3 maniobras, 2 usuarios, 5 aperturas); no cubre base de datos, permisos ni concurrencia real. **La vivacidad de RN-14 no se volvió a verificar sobre el modelo extendido de REQ-C02**, y la MFA no tiene modelo propio.
- **Evidencia:** `docs/05-modelo-formal/expediente-verificacion.md` y `docs/05-modelo-formal/resultados/`. Repetir: `pnpm modelo:verificar`.

## 10. Gestión de configuración y líneas base (fase 6)

- **Plan de GC:** roles, identificación, estados, líneas base, control de cambios, integridad y auditoría: `docs/07-scm/plan-gestion-configuracion.md`.
- **Inventario:** 43 elementos de configuración con identificador `CI-xxx-nn` y regla de qué archivos posee cada uno; `pnpm scm:auditar` da 0 hallazgos: `docs/07-scm/inventario-ci.md`.
- **Líneas base creadas:**

| Línea base | Tag | Commit | Contenido |
|---|---|---|---|
| LB-0 | `v0.1.0` | `01964b8` | Núcleo crítico, contratos y consola web |
| LB-0.2 | `v0.2.0` | `2aa97dd` | App móvil en modo demo |
| LB-1 | `v1.0.0` | `451431e` | Producto completo y expediente de ingeniería de las fases 1 a 10, sin MFA ni emergencia |
| LB-2 | `v2.0.0` | `b6f05df` | REQ-C02 (apertura de emergencia) y RFC-001 (MFA) |

- **Reconstruir una línea base:** manifiestos con SHA-256 en `docs/07-scm/lineas-base/`; diferencias: `pnpm scm:comparar v1.0.0 v2.0.0` (22 de 43 elementos cambiaron).
- **Hecho a declarar:** `v2.0.0` se creó primero sobre `9a627e5` y su CI falló; se **movió** a `b6f05df` después de corregir el CI (SC-020). Un tag movido es una irregularidad de control; está registrada.

## 11. Repositorio y control de versiones (fase 7)

- Git con ramas `feature/…` y `hotfix/…` desde `develop`, merges `--no-ff`, commits en español con el identificador del requisito, y `main` solo recibe pull requests (pull requests 1 a 10 en GitHub).
- **Conflicto de integración controlado:** en un repositorio temporal y repetible, con transcripción guardada: `docs/07-scm/escenario-integracion.md`, `pnpm scm:escenario`. Parte de un `reglas.ts` congelado de LB-1 (`scripts/fixtures/`).
- **Límite:** el escenario es ilustrativo, no historia real del proyecto; los pull requests reales no tuvieron conflictos.
- **Evidencia:** `git log --oneline v1.0.0..v2.0.0` y el CI de GitHub con 26 corridas; los rojos que quedan en la lista (`ci #19`, `#20`, `#22`, `#23`) son de antes de las correcciones descritas en SC-020.

## 12. Gestión de cambios (fase 8)

- **Registro:** 20 solicitudes de cambio (SC-001 a SC-020) con tipo, elementos afectados, rama, commit, requisito o riesgo, verificación y estado: `docs/07-scm/registro-cambios.md`. Plantillas de RFC, defecto, requisito y pull request en `.github/`.
- **Regla aplicada:** un cambio sin solicitud, impacto, versión y evidencia no se acepta. Todos los cambios posteriores a LB-1 tienen las cuatro cosas: SC-017 (modelo del incidente), SC-018 (REQ-C02), SC-019 (RFC-001), SC-020 (corrección del CI).
- **Cambios que corrigieron al propio proyecto:** SC-008 (H-01, frontera de RN-05) y SC-009 (H-03), encontrados por la formalización.

## 13. Métricas e indicadores del producto (fase 9)

Catálogo de 15 métricas con fórmula, unidad, fuente, umbral, naturaleza del dato (real, simulada o derivada) y decisión que habilita: `docs/09-metricas/catalogo-metricas.md`. Resultados guardados: `docs/09-metricas/resultados/`. Repetir: `pnpm metricas:calcular --etiqueta <nombre>`.

| Resultado en `v2.0.0` | Métricas |
|---|---|
| **Cumplen (7)** | M-07 trazabilidad 100 %; M-08 arquitectura 0 violaciones; M-09 recuperación 2.795 s; M-10 cobertura 91.76 %; M-11 detección de defectos 100 %; M-12 confiabilidad 0.99997; M-13 modelo 100 % |
| **No cumplen (6)** | M-02 MTTF 38.7 h (meta 48); M-03 apertura manual 10.8 % (meta 10 %); M-04 MTTR 114.6 min (meta 60); M-05 disponibilidad de nivel 99.291 % (meta 99.5 %); M-14 hallazgo H-05 sin decisión; M-15 latencia p95 481 ms con 200 usuarios (meta 300) |
| **Sin datos (2)** | M-01 disponibilidad de 30 días; M-06 tiempo de evacuación |

**Cómo leerlo:** lo que depende de código verificable cumple; lo que depende de la operación real o de datos simulados no cumple o no tiene datos. M-02 a M-05 son simuladas; M-15 se midió con generador y servidor en el mismo PC. **No se ocultó ningún incumplimiento ni se cambiaron umbrales para aprobar.** Antes y después del cambio de emergencia: `docs/08-cambio-emergencia/rfc-001-mfa.md`, sección 9.

## 14. Matriz de trazabilidad (fase 10)

- **Matriz maestra de 10 columnas** (Requisito → Riesgo → Control → Especificación → Modelo → Prueba → Configuración → Versión → Métrica → Evidencia), generada del repositorio y no escrita a mano: `docs/10-matriz/matriz-maestra.md` y `.csv`. Regenerar: `pnpm matriz:maestra`; el CI falla si está desactualizada (TC-1137).
- **Resultado:** 45 requisitos (44 del catálogo más RFC-001), **0 huecos sin declarar** y **12 huecos declarados**, todos en 4 requisitos críticos que no se formalizaron (RF-01, RF-02, RF-10 y RN-08: sin especificación formal, sin modelo y sin métrica cuantitativa), y **0 contradicciones** entre artefactos.
- **Los 10 críticos con su cadena** (cifras de la matriz):

| Requisito crítico | Riesgo | Pruebas | Modelo | Versión |
|---|---|---|---|---|
| RF-01 Autenticación | R-04, R-05, R-18 | 17 | no aplica | v0.1.0 |
| RF-02 Autorización | R-06, R-18 | 10 | no aplica | v0.1.0 |
| RF-06 Maniobra de compuertas | R-01, R-02, R-03 | 126 | sí | v0.1.0 |
| RF-10 Auditoría | R-07 | 10 | no | v0.1.0 |
| RN-02 Límite sin evacuación (con REQ-C01) | R-01, R-19 | 27 | sí | v0.1.0 |
| RN-03 Una maniobra activa por compuerta | R-10 | 2 | sí | v0.1.0 |
| RN-05 Simulación vigente | R-02 | 8 | sí | v0.1.0 |
| RN-06 Segregación de funciones | R-02 | 10 | sí | v0.1.0 |
| RN-08 Cada transición se audita | R-07 | 3 | no | v0.1.0 |
| RN-14 Recuperación ante fallo del actuador | R-03 | 5 | sí | v0.1.0 |

- **Regla del curso:** una fila crítica sin evidencia verificable no se puede afirmar como demostrada. **Ninguna de las 10 está en esa situación**, con la salvedad de la sección 16 sobre RF-01, RF-02, RF-10 y RN-08, que tienen pruebas pero **no tienen especificación ni modelo formal** (no se formalizaron; se declaró desde el alcance de la fase 4).

## 15. Análisis de incidentes y cambios impuestos

**Incidente: requisito contradictorio REQ-C02** (apertura al 80 % ante riesgo de colapso estructural). Expediente completo: `docs/05-modelo-formal/incidente-req-c02.md`.

| Pregunta del curso | Respuesta | Evidencia |
|---|---|---|
| Requisito original y nuevo | REQ-C01/RN-02 (más de 40 % exige evacuación) contra REQ-C02 (hasta 80 % por emergencia) | catálogo, sección 4 |
| Propiedades afectadas | P-01 (seguro al avanzar) y RN-04 (paso de 20 puntos) | `incidente-req-c02.md`, sección 4 |
| Estado imposible | Con la emergencia declarada se llega a una solicitud de 60 % sin evacuación (3 estados); llegar a 80 % desde cerrada en una sola maniobra es inalcanzable con paso de 20 | `resultados/c02-contradiccion.txt`, `c02-meta-paso-actual.txt` |
| Verificación | 6 ejecuciones de TLC, todas con el resultado esperado; la regla revisada se cumple en 1 976 848 estados | `resultados/resumen-c02.json` |
| Decisión técnica | D-1 tope 80 %; D-2 declara INGENIERO o ADMIN con justificación y caducidad de 60 min; D-3 paso de emergencia hasta 80 puntos; D-4 se mantienen RN-03, RN-05, RN-06, RN-13 y RN-14. Aprobadas el 2026-12-24 | `incidente-req-c02.md`, secciones 5 y 7 |
| Implementación | 26 pruebas (TC-1142 a TC-1167), SC-018, riesgo R-19 | matriz maestra, fila REQ-C02 |

**Cambio de emergencia: RFC-001 (MFA).** Cadena RFC → Impacto → Riesgo → Decisión → Cambio → Versión → Prueba → Métrica → Evidencia → Nueva línea base, completa en `docs/08-cambio-emergencia/rfc-001-mfa.md`. Resultado: 25 pruebas nuevas, regresión completa en verde, `v2.0.0`. **Lo que no se pudo demostrar:** que la MFA no degrada la disponibilidad (M-01 sin datos; M-09 y M-15 no se volvieron a medir).

**Limitación común:** los textos de REQ-C02 y RFC-001 son los del ejemplo del curso. Si el docente entrega otra redacción, ambos expedientes se adaptan.

## 16. Dictamen técnico final

Criterio del curso: una afirmación sin evidencia se considera no demostrada.

### 16.1 Veredicto

| Área | Dictamen | Fundamento |
|---|---|---|
| Reglas de seguridad de la maniobra (RN-02 a RN-06, RN-13, RN-14, REQ-C01, REQ-C02) | **Certificado con reservas** | Especificación, modelo verificado, mutantes, certificación estadística y 175 pruebas coinciden entre sí (0 contradicciones) |
| Trazabilidad | **Certificado** | 45 filas, 0 huecos sin declarar, generada y verificada por el CI |
| Control de configuración y cambios | **Certificado con una irregularidad declarada** | Líneas base reconstruibles con SHA-256; el tag `v2.0.0` se movió una vez (SC-020) |
| Seguridad | **Certificado con reservas** | 17 de 20 riesgos con control; sin pruebas dinámicas; MFA sin probar en teléfono real |
| Confiabilidad y disponibilidad | **No certificado** | Datos simulados; 4 de 5 métricas de confiabilidad no cumplen; M-01 sin datos |
| Rendimiento | **No certificado** | p95 de 481 ms con 200 usuarios contra meta de 300 ms, en un solo equipo |
| Usabilidad | **No demostrado** | No se hizo la prueba SUS |
| Aplicación móvil en Android | **No demostrado** | El APK compila en modo demo; no se probó en teléfono ni emulador |

### 16.2 Reservas (por qué no es una certificación plena)

| N.º | Reserva | Efecto |
|---|---|---|
| 1 | La verificación del modelo es **acotada** y la vivacidad de RN-14 no se repitió con las emergencias | Las propiedades valen para las cotas probadas |
| 2 | La certificación Cleanroom no incluye emergencias ni MFA | M-12 vale para el dominio de LB-1 |
| 3 | La MFA no tiene modelo formal ni prueba con una aplicación autenticadora real | R-18 baja a Medio, no a Bajo |
| 4 | RF-01, RF-02, RF-10 y RN-08 son críticos pero no están formalizados | Se apoyan solo en pruebas |
| 5 | H-04 es una decisión de diseño y H-05 está aplazada | M-14 no cumple |
| 6 | Sin pruebas de integración de la API contra PostgreSQL en el CI (el paso corre con 0 casos) | Solo se valida el SQL y el sistema completo manual de `v0.1.0` |
| 7 | Todo dato de sensores y actuador es simulado; el ESP32 real no se probó | Ninguna afirmación sobre equipos reales |

### 16.3 Incumplimientos del documento del curso

| Exigencia | Estado | Qué falta |
|---|---|---|
| Disponibilidad comprometida (RNF-04) | Incumplido | 30 días de operación: no caben antes de la entrega; el monitor `pnpm disponibilidad` está listo |
| Usabilidad SUS mayor o igual a 70 (RNF-07) | Incumplido | Recoger respuestas de personas |
| Pruebas móviles en dispositivos declarados (RNF-09) | Incumplido | Android real o emulador |
| Rendimiento (RNF-06) | Incumplido | Mejorar o justificar la meta; medir con servidor y generador separados |
| Web y móvil comparten servicios | Cumplido en código, **no demostrado en el APK entregable** | Construir el APK contra servidor real (`pnpm mobile:apk:api`) y probarlo |
| Pruebas de integración (15.7) | Parcial | Casos contra la BD real en el CI |
| Pruebas de seguridad dinámicas (15.7) | Parcial | ZAP, inyección y autorización sistemática |

### 16.4 Riesgos residuales

Los de la sección 5 de este informe y la sección 6 de `docs/02-seguridad/matriz-riesgos.md`. Los de nivel Alto: R-15 (el servicio depende de un solo PC).

## 17. Conclusiones

1. Las reglas que protegen a las personas aguas abajo están **especificadas, modeladas, probadas y certificadas**, y las cuatro fuentes se comprobaron entre sí.
2. La cadena de evidencia se puede recorrer en ambos sentidos: de un requisito a sus pruebas, y de una prueba, un commit o una línea base a su requisito, con comandos que cualquiera puede repetir.
3. Los dos cambios impuestos se trataron con el proceso completo, y el análisis con el modelo **encontró contradicciones reales** antes de escribir código.
4. Lo que depende del mundo real (operación de 30 días, personas, Android, sensores) no se pudo demostrar y se declara así. No se maquillaron resultados: 6 métricas no cumplen y están publicadas.
5. Con más tiempo, el orden de trabajo sería: pruebas de integración contra PostgreSQL, SUS con personas, APK contra servidor real y probado, segundo sensor de nivel y medición de 30 días.

## 18. Anexos y evidencias

### 18.1 Entregables de la sección 9 del curso

| N.º | Entregable | Ubicación |
|---|---|---|
| 1 | Expediente técnico del sistema | `docs/00-arquitectura/`, `docs/01-requisitos/` y este informe |
| 2 | Modelo de activos, amenazas, vulnerabilidades, riesgos y controles | `docs/02-seguridad/matriz-riesgos.md` |
| 3 | Informe cuantitativo de confiabilidad | `docs/03-confiabilidad/informe-confiabilidad.md` |
| 4 | Expediente de Cleanroom | `docs/06-cleanroom/expediente-cleanroom.md` |
| 5 | Especificaciones funcionales y formales | `docs/04-especificacion/especificacion-formal.md` |
| 6 | Modelo formal y expediente de verificación | `models/gate-control/`, `docs/05-modelo-formal/expediente-verificacion.md` |
| 7 | Plan de Gestión de Configuración | `docs/07-scm/plan-gestion-configuracion.md` |
| 8 | Inventario de elementos y líneas base | `docs/07-scm/inventario-ci.md`, `docs/07-scm/lineas-base/` |
| 9 | Repositorio y evidencias de control de versiones | Git, tags `v0.1.0` a `v2.0.0`, `docs/07-scm/escenario-integracion.md` |
| 10 | Expediente de solicitudes y decisiones de cambio | `docs/07-scm/registro-cambios.md`, `.github/ISSUE_TEMPLATE/` |
| 11 | Informe del requisito contradictorio | `docs/05-modelo-formal/incidente-req-c02.md` |
| 12 | Informe de impacto y tratamiento del cambio de emergencia | `docs/08-cambio-emergencia/rfc-001-mfa.md` |
| 13 | Catálogo, cálculo e interpretación de métricas | `docs/09-metricas/catalogo-metricas.md` y `resultados/` |
| 14 | Matriz maestra de trazabilidad y evidencias | `docs/10-matriz/matriz-maestra.md` y `.csv` |
| 15 | Informe técnico final de certificación | este archivo |
| 16 | Defensa | `docs/11-informe-final/guia-defensa.md` |

### 18.2 Cómo repetir las verificaciones

| Qué | Comando |
|---|---|
| Todo (sin e2e / con e2e) | `pnpm verificar:rapido` / `pnpm verificar` |
| Modelo formal | `pnpm modelo:verificar` (las 19 ejecuciones y las 6 del incidente con `--c02`) |
| Certificación Cleanroom | `pnpm cleanroom:certificar` |
| Métricas y comparación | `pnpm metricas:calcular --etiqueta <nombre>` y `pnpm metricas:comparar <antes> <despues>` |
| Matriz maestra | `pnpm matriz:maestra` y `pnpm matriz:maestra:verificar` |
| Líneas base | `pnpm scm:manifiesto <tag>`, `pnpm scm:comparar <a> <b>`, `pnpm scm:auditar` |
| Evidencia por versión (capturas y JUnit) | skill `evidencia-version`, resultado en `docs/evidencias/<versión>/` |

### 18.3 Documentos de apoyo

`docs/auditoria-cumplimiento-proyecto-final.md` (contraste inicial con el curso; su veredicto es de antes de LB-1 y está superado por este informe), `docs/evaluacion-iso25010.md`, `docs/GUIA-INSTALACION.md`, `docs/CONTEXTO.md`.
