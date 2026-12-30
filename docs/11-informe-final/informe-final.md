# Informe técnico final de certificación — AquaDam Control

Aclaración de siglas: la integración continua (GitHub Actions) se escribe completa; las siglas `CI-` solo identifican elementos de configuración. El significado de R, M, H, L, SC y TC está en el glosario (sección 3.2).

Estructura exigida por la sección 10 del documento «Proyecto Final». Elemento de configuración: CI-DOC-01.
Principio del curso: **lo que no tiene evidencia, no existe.** Cada afirmación de este informe termina en un archivo, un comando o un identificador (TC, R, M, SC) que se puede comprobar.

## 1. Portada e identificación del equipo

| Dato | Valor |
|---|---|
| Proyecto | AquaDam Control: monitoreo de represas, maniobra segura de compuertas y alerta temprana aguas abajo |
| Equipo | Campoverde Belduma Erick Joseph, Darwin Alejandro Esmeraldas Farias, José Andrés Dalgo Urdín, Campoverde Álvarez Roberto Carlos y Cárdenas Chuquimarca Kelly Samantha. El desarrollo y la evidencia técnica del repositorio están a nombre de Erick Campoverde |
| Curso, docente y universidad | Ingeniería de Software II, 6to. semestre paralelo «B», periodo 2026 – E2; docente Ing. Jimmy Molina Ríos, Ph.D.; Universidad Técnica de Machala |
| Producto evaluado | **`v2.1.2`** (versión entregada), commit `babcf0b`, 2026-12-28. Líneas base del producto: `v2.0.0` (LB-2, `b6f05df`, 2026-12-24), `v2.1.0` (`3b0e5a9`, 2026-12-27), `v2.1.1` (`134da29`, intermedia) y `v2.1.2`. Todo lo posterior a `v2.1.2` es documentación o datos: `git diff v2.1.2 HEAD -- apps packages tests scripts` queda vacío (sección 18.3). Qué evidencia vale para qué versión: sección 16.6 |
| Línea base anterior | `v1.0.0` (LB-1), commit `451431e` |
| Repositorio | `https://github.com/ecampover13-boop/aquadam` (público desde el 2026-12-26; el docente lo ve sin invitación). Lo publicado es lo que se subió con `git push`: la evidencia posterior debe estar subida antes de la defensa |
| Versión de este informe | Es el elemento de configuración `CI-DOC-01` y se controla en la rama `develop`. No puede nombrar su propio commit: la versión exacta es la que muestra `git log -1 -- docs/11-informe-final/informe-final.md`. `b6f05df` identifica el producto, no el informe. Entrará a una línea base cuando el responsable cree el siguiente tag |
| Fecha del informe | 2026-12-30 (actualizado respecto de la versión del 2026-12-26 con el piloto SUS, el simulacro de M-06, las réplicas de M-02 a M-04, la prueba en Android 10, el modelo de datos, la integración con PostgreSQL y la medición parcial de disponibilidad) |

Cómo reconstruir el estado exacto de cada línea base: `git checkout v1.0.0`, `git checkout v2.0.0` o `git checkout v2.1.2`, y comparar con los manifiestos `docs/07-scm/lineas-base/<tag>.manifiesto.json` (huella SHA-256 de cada elemento de configuración). Comando: `pnpm scm:manifiesto <tag>`.

## 2. Resumen ejecutivo

AquaDam Control permite a dos ingenieros abrir o cerrar compuertas de una represa con simulación previa, límites de seguridad y alerta de evacuación aguas abajo. Es un sistema de misión crítica: un error de maniobra puede inundar a personas.

**Qué se demuestra con evidencia**
- De los 10 requisitos críticos del catálogo (marcados con ★), **5 tienen la cadena completa** (riesgo, especificación, modelo, prueba y métrica): RF-06, RN-02, RN-05, RN-06 y RN-14. **RN-03 la tiene parcial**: su parte de base de datos no tenía prueba en `v2.0.0` y se agregó después (TC-1193, sección 14.2). Los otros 4 (RF-01, RF-02, RF-10 y RN-08) tienen pruebas, pero no especificación formal ni modelo. La sección 18.5 da, por cada uno de los 10, la ruta, la versión y la huella de su evidencia, y la 18.6 contrasta el informe con cada punto del documento del curso. «Cadena completa» significa que todas las columnas tienen contenido, no que todas las métricas cumplan.
- El modelo formal (TLA+ con TLC, hasta 24 475 156 estados) verifica RN-02, RN-03, RN-05, RN-06, RN-14 y REQ-C01, que son las reglas formalizadas en la especificación. Además comprueba RN-04 y RN-13, que la especificación no formalizó. RF-06 se verifica por sus reglas hijas. El modelo no cubre la base de datos ni la concurrencia real.
- Certificación estadística: 100 000 corridas del dominio, 0 fallos, confiabilidad por corrida de al menos 0.99997 con 95 % de confianza. **Vale para el dominio de `v1.0.0` bajo un modelo de uso supuesto, no para el sistema completo**: no incluye base de datos, red, actuador ni MFA. Una segunda campaña de igual tamaño con las emergencias de REQ-C02 también dio 0 fallos (sección 7).
- Verificación completa del 2026-12-30 sobre `develop` (código igual al de `v2.1.2`): `pnpm verificar` con 14 de 14 comprobaciones en verde, entre ellas 189 pruebas de dominio y aplicación (cobertura 93.76 % de líneas y 91.78 % de ramas), 41 e2e web, 4 e2e móvil, arquitectura sin violaciones y matriz sin huecos sin declarar. Conteo por conjunto, ejecutado el 2026-12-27 en `develop`: 189 de dominio y aplicación, 87 de herramientas, 11 del simulador, 29 de web y 15 de móvil, es decir 331 unitarias aprobadas y 0 fallidas, más 30 de integración con PostgreSQL real (repetidas el 2026-12-30 con el código de `v2.1.2`: 7 suites, 30 de 30, `docs/evidencias/integracion/`). El 2026-12-27 pasaron además 41 pruebas e2e web (6 de accesibilidad), 5 e2e web contra la API real y, en la verificación completa de RFC-001, 4 e2e móvil. Los ejecutores solo informan «pasan» y «fallan»; no informan omitidas. Los «361 identificadores TC» del repositorio son nombres de casos y no equivalen a 321 pruebas aprobadas (sección 14.3).
- Un incidente impuesto (REQ-C02), con la contradicción demostrada con el modelo, y un cambio de emergencia (RFC-001, MFA), ambos con la cadena completa hasta la línea base `v2.0.0` y la integración continua de GitHub en verde.

**Qué NO se demuestra (declarado, no escondido)**
- Que el APK de **liberación** firmado funcione en una matriz amplia de equipos: se probó el APK 2.1.0 en un teléfono físico (Xiaomi, Android 16) y en tres emuladores (Android 14, Android 10 con WebView 113 y API 37). No hay otras marcas físicas ni Android 10 a 13 en equipo real (sección 16.3).
- Métricas M-02 a M-05 simuladas: el plan era medirlas sobre un servidor en la nube, pero no se logró. Oracle Cloud (Santiago) rechazó la creación de la máquina por falta de capacidad en todos los dominios de falla (SC-044, capturas en `docs/evidencias/nube/`), y la cuenta de AWS tuvo problemas en el registro: quedó bloqueada y las solicitudes al soporte siguen sin respuesta. Sin servidor ni equipos de campo, la campaña controlada del simulador es la única fuente disponible; sus resultados, favorables o no, se publican tal como salieron.
- **Disponibilidad de 30 días (M-01, RNF-04): no demostrada.** No se pudo subir el sistema a la nube (Oracle sin capacidad, AWS bloqueada), así que no hubo un servidor encendido de forma continua durante 30 días. Lo que existe es una medición **parcial** local del monitor: 22 h 30 min (2026-12-29 19:33 UTC a 2026-12-30 18:03 UTC), 2 697 muestras, 0 caídas, 100.000 %, con un hueco de 91 s del propio monitor (`docs/evidencias/disponibilidad/`). Cumple el porcentaje pero no la ventana, y es un solo equipo sin fallos inducidos: no se presenta como cumplimiento de la meta mensual. La medición anterior del 2026-12-26 sigue invalidada (SC-026).
- **Usabilidad (SUS, RNF-07): cumple en un piloto, sin extrapolar.** El 2026-12-29 y el 2026-12-30 once estudiantes de la misma universidad (9 de 6.º semestre, 1 de 8.º y 1 sin indicar) respondieron el cuestionario: media **80.0** (mediana 85.0, desviación 14.4, 7 de 11 con 70 o más, intervalo de confianza del 95 % de 70.4 a 89.6 con la t de Student, que excluye 70 por 0.4 puntos). Con 6 respuestas la media era 72.9 y con 4, 75.6: se sumaron sin quitar ninguna. El resultado vale para esta muestra: los participantes no son operadores ni roles variados, no se registraron las tareas y no se midió la maniobra de 4 pasos en menos de 90 s (TC-913 existe, sin cronometraje con personas). Tres de los once marcaron 1 en «fácil de usar» aunque respondieron bien en el resto; no se corrigió ninguna respuesta (con esos tres en 5 la media sería 82.7). Respuestas y cálculo: `docs/12-usabilidad/`.
- Pruebas de penetración manuales y pruebas de integración de la API HTTP completa (reportes y dispositivos de punta a punta): el escaneo ZAP pasivo y el activo autenticado sí se hicieron (sección 16.3), y la integración con PostgreSQL real cubre RN-03, MFA, emergencias, sesión, lecturas, alertas y dispositivos (30 de 30).
- Comportamiento de sensores y actuador reales: todo es simulado. En la medición publicada 6 de las 15 métricas no cumplían su umbral; hoy no cumplen 3 (M-02, M-03 y M-04), M-01 tiene solo una medición parcial y M-06 solo un simulacro no concluyente (sección 13).
- Un modelo propio de la MFA (sección 9).

**Dictamen:** certificado **con reservas** para las reglas de seguridad de la maniobra; **no certificado** para disponibilidad, rendimiento y operación en campo; **no demostrado** para la disponibilidad mensual, con **piloto que cumple en su muestra** en usabilidad y **demostrado con límites** en Android (sección 16).

## 3. Descripción del sistema y criticidad

| Aspecto | Descripción |
|---|---|
| Qué hace | 8 módulos de la API: identidad y acceso, control de compuertas, simulación hidráulica, hidrología (sensores), alertas de riesgo, registro de dispositivos, auditoría y reportes |
| Quién lo usa | 5 roles: VISITANTE, CIUDADANO, OPERADOR, INGENIERO, ADMIN |
| Proceso crítico | Maniobra de compuertas: solicitar, simular, autorizar (otra persona), ejecutar, confirmar. Estados: SOLICITADA, SIMULADA, AUTORIZADA, EN_EJECUCION, EJECUTADA, REQUIERE_MANUAL, CONFIRMADA_MANUAL, RECHAZADA, CANCELADA |
| Por qué es crítico | Abrir de más sin evacuar aguas abajo puede causar muertes; no poder cerrar o saber el estado real de una compuerta también |
| Qué se considera falla grave | Una apertura sobre el 40 % sin evacuación confirmada, una maniobra sin simulación vigente, o una persona que se autoriza a sí misma |

Detalle: `docs/00-arquitectura/arquitectura.md` (vista de contenedores, hexágono, máquina de estados).

### 3.1 Un caso completo, de principio a fin

Este caso se usa en todas las fases del informe. Embalse RC, una tormenta fuerte, compuerta cerrada (0 %).

1. **Sube el nivel.** El sensor RC-NIV-01 envía lecturas firmadas (HMAC con nonce); la API descarta las sospechosas (RN-09) y el semáforo público pasa a amarillo.
2. **Solicitar.** La ingeniera A pide abrir la compuerta al 20 % y debe verificar su identidad con la MFA (RFC-001). El sistema comprueba que tenga permiso (RF-02), que el salto no pase de 20 puntos (RN-04), que no haya otra maniobra activa en esa compuerta (RN-03) y, si el objetivo pasara de 40 %, que haya evacuación confirmada aguas abajo (RN-02). Estado: SOLICITADA.
3. **Simular.** El sistema calcula el caudal que saldría. La simulación vale 15 minutos (RN-05). Estado: SIMULADA.
4. **Autorizar.** Otra persona, el ingeniero B, autoriza con MFA. No puede ser A (RN-06). Se revisa de nuevo la simulación vigente y la regla de 40 %. Estado: AUTORIZADA.
5. **Ejecutar.** Un ingeniero ejecuta con MFA y el sistema comprueba la regla de 40 % por tercera vez (anti-TOCTOU). Sale la orden al actuador. Estado: EN_EJECUCION.
6. **Termina.** Si el actuador confirma la apertura pedida en 30 segundos, EJECUTADA. Si no confirma o confirma otra apertura, el vigilante la pasa a REQUIERE_MANUAL (RN-14) y una persona en campo la confirma: CONFIRMADA_MANUAL.
7. **Queda registrado.** Cada transición se guarda en la cadena de auditoría con hash SHA-256 (RN-08, RF-10).

Si en el paso 2 se pidiera 60 % sin evacuación, el sistema lo rechaza con `APERTURA_EXCEDE_LIMITE_SIN_EVACUACION`. Si hay una emergencia estructural declarada (REQ-C02), se permite hasta 80 % con los mismos pasos 3 a 7.

![Figura 1](figuras/fig2-estados.png)

| Paso del caso | Dónde aparece en este informe |
|---|---|
| 1. Lecturas y semáforo | Seguridad R-08 y R-09 (sección 5); confiabilidad de sensores (sección 6) |
| 2 a 5. Solicitar, simular, autorizar, ejecutar | Especificación OP-1 a OP-4 (sección 8); modelo P-01 a P-04 (sección 9); trazabilidad de RN-02 a RN-06 (sección 14) |
| 6. Fallo del actuador | RN-14 y M-03 (secciones 6 y 9); Cleanroom (sección 7) |
| MFA en los pasos 2, 4 y 5 | RFC-001 (sección 15) |
| Emergencia | REQ-C02 (sección 15) |
| 7. Auditoría | R-07 (sección 5); RF-10 y RN-08 (sección 14) |

### 3.2 Glosario

| Sigla | Significado |
|---|---|
| RF, RNF, RN | Requisito funcional, no funcional y regla de negocio del catálogo (por ejemplo RN-03: una maniobra activa por compuerta) |
| REQ-C01, REQ-C02, RFC-001 | Requisitos y solicitud de cambio del curso: límite de 40 %, apertura de emergencia al 80 % y MFA |
| ★ | Requisito crítico (10 en total) |
| R-nn | Riesgo de la matriz de seguridad (R-01: apertura sin evacuación; R-10: modificaciones concurrentes) |
| M-nn | Métrica del catálogo de 15 métricas |
| TC-nnn | Identificador de un caso de prueba, escrito al inicio del nombre de la prueba |
| H-nn | Hallazgo de la especificación formal (H-01 a H-06) |
| L-1 | Límite conocido: la evacuación se puede revocar después de la última verificación |
| SC-nnn | Solicitud de cambio del registro de cambios |
| LB-n | Línea base de configuración (LB-1 = `v1.0.0`, LB-2 = `v2.0.0`) |
| `CI-xxx-nn` | Elemento de configuración (no confundir con integración continua, que aquí se escribe completa) |
| OP-n, INV-n, P-nn | Operación, invariante de la especificación y propiedad del modelo |
| EMB-RC, EMB-LJ | Embalses del escenario; los dos tienen 2 sensores de nivel desde SC-029 (EMB-LJ tenía uno) |
| ACK | Confirmación del actuador |
| TOCTOU | Cambio del dato entre que se verifica y se usa; por eso RN-02 se verifica tres veces |
| TLA+, TLC | Lenguaje de especificación formal y su verificador de modelos |
| MFA, TOTP | Segundo factor de autenticación con código temporal |



## 4. Requisitos y arquitectura

| Tema | Resultado |
|---|---|
| Catálogo | 15 RF, 13 RNF y 14 RN (RN-01 a RN-14) suman 42; con REQ-C01, REQ-C02 y RFC-001 son las **45 filas** de la matriz maestra. 10 son críticos (★) con criterios de aceptación: `docs/01-requisitos/catalogo-requisitos.md` |
| Arquitectura | Hexagonal por módulo (`domain` puro, `application` con puertos, `infrastructure`). Se hace cumplir con `pnpm arch:check` (4 árboles, 0 violaciones, medida M-08) |
| Clientes | Web Angular 20 y app móvil Ionic/Capacitor comparten **un solo paquete de consola** (`packages/consola`) y la misma API |
| Base de datos | PostgreSQL 16 + PostGIS; 19 tablas: las 16 del modelo pedido (15 de LB-1 más `mfa_tokens`) y 3 propias del proyecto (2 de dispositivos de campo y `emergencias_estructurales`), creadas con `apps/api/database/*.sql` |
| Modelo de datos | Diagrama entidad-relación de las 19 tablas, con columnas, relaciones y las restricciones que hacen cumplir cada regla (RN-01, RN-03, RN-06, RN-09, RN-10, REQ-C02, RF-10 y otras): `docs/00-arquitectura/modelo-datos.md` (SC-058) |
| Decisiones | 9 ADR registrados (`arquitectura.md`, sección 5) |
| Honestidad | El APK de demostración (`pnpm mobile:apk:debug`) ejecuta el dominio en el teléfono sin servidor. El APK en modo API (`pnpm mobile:apk:api`) se probó el 2026-12-26 en un Xiaomi con Android 16 contra la API real: una maniobra pedida desde el teléfono se autorizó y ejecutó desde la web (`docs/10-movil/prueba-telefono-real.md`) |


![Figura 2](figuras/fig1-arquitectura.png)

![Figura 3](figuras/fig3-datos.png)

## 5. Ingeniería de seguridad (fase 1)

- **Qué se hizo:** 11 activos, 20 riesgos y 2 matrices: Activo → Amenaza → Vulnerabilidad → Riesgo → Control → Evidencia, y Etapa → Riesgo → Práctica → Evidencia.
- **Cómo se priorizó:** cada activo tiene confidencialidad, integridad y disponibilidad de 1 a 5 (por ejemplo, las órdenes de maniobra A-01 tienen 3, 5 y 5). Cada riesgo se puntúa **probabilidad × impacto**, con probabilidad de 1 a 5 e impacto de 1 a 5 (5 = pérdida de vidas). Crítico es 15 o más, Alto 10 a 14, Medio 5 a 9. El orden pone primero el impacto 5 (seguridad de las personas) y después el nivel. Ejemplo: R-01 (apertura sin evacuación) es 3×5 = 15, Crítico.
- **Resultado:** 17 riesgos con control implementado y **3 con control parcial**: R-14 (secretos en el repositorio: se escanea, pero la clave de demostración es pública a propósito), R-15 (saturación: hay límites de tasa, pero un ataque volumétrico supera una sola PC) y R-20 (tráfico sin cifrar: depende del túnel y el APK de depuración acepta HTTP). Con residual Alto queda R-15. Con residual Medio: R-01, R-02, R-03, R-04, R-08, R-09, R-16, R-18, R-19 y R-20.
- **Controles clave:** Argon2id, JWT de 15 minutos con refresh rotativo, HMAC con nonce entre simulador y API, cadena de hashes de auditoría, límites de tasa, contenedores sin root y, desde `v2.0.0`, MFA en las operaciones críticas.
- **Límites declarados:** el escaneo ZAP activo y autenticado se hizo contra la API de pruebas con datos de prueba, no contra el servidor del usuario ni con una prueba de penetración manual, los overrides de `effect` y `deepmerge-ts` fuerzan versiones que Prisma 6 no declaró compatibles (`docs/02-seguridad/dependencias-vulnerables.md`), respaldos en la misma máquina, HTTPS depende del túnel, el APK de depuración acepta HTTP.
- **Hallazgos L-1 y H-04:** tienen su propio tratamiento con riesgo, control compensatorio, responsable y prueba en la sección 16.5.
- **Evidencia:** `docs/02-seguridad/matriz-riesgos.md`, sección 1 (método), sección 3 (matriz 1) y sección 4 (prioridad); la matriz maestra lleva cada riesgo a su requisito y su prueba.

## 6. Análisis de confiabilidad (fase 2)

- **Qué se hizo:** matriz Fallo → Frecuencia → Impacto → Recuperación → Indicador, con 720 horas simuladas (semilla 20261206) y recuperación **real** de los servicios reiniciando contenedores (API 1.54 s, base de datos 2.79 s).
- **Fórmulas:** MTTR = duración de fallos reparados ÷ n.º de fallos; MTTF = tiempo en servicio ÷ n.º de fallos; **MTBF = MTTF + MTTR**; disponibilidad = tiempo en servicio ÷ ventana (o MTTF ÷ MTTF + MTTR). El MTBF de cada sensor está en la tabla 2.1 del informe de confiabilidad (de 40.0 h a 180.0 h).
- **Cada cifra es de un componente distinto.** No se pueden combinar: el MTTF de 38.7 h es del sensor de caudal RC-QIN-01 (18 fallos), el MTTR de 114.6 min es del piezómetro RC-PZM-01 y la disponibilidad de la función de nivel es de un **embalse** (promedio de 30 réplicas): 99.291 % en EMB-LJ con el sensor único y 99.996 % con el segundo sensor (SC-029). Con el MTTF de un componente y el MTTR de otro se obtendría 95.3 %, que no describe a ninguno.

| Indicador (umbral) | Resultado | Componente | ¿Cumple? | Acción |
|---|---|---|---|---|
| M-01 disponibilidad de la API (99.5 % mensual) | Parcial: 100.000 % en 22.5 h (2 697 muestras, 0 caídas) | API (servidor local) | **No demostrado** | La ventana es menor a 30 días y es un solo equipo; seguir con `pnpm disponibilidad` en un servidor real |
| M-02 MTTF (48 h o más) | 38.7 h en la medición única; **47.1 h** con 30 réplicas (intervalo del 95 %: 43.7 a 50.6 h; 12 de 30 réplicas cumplen) | RC-QIN-01 (entrada 60 h, 18 fallos) en la medición única | **No cumple** en la medición oficial; **inconcluso** con réplicas, porque la meta cae dentro del intervalo | No cambiar el umbral; el valor oficial sigue siendo el de la medición única y las réplicas lo complementan (SC-052) |
| M-03 apertura manual (10 % o menos) | 10.8 % medido, 11.68 % esperado | Canal remoto del actuador | **No cumple** (con 30 réplicas: 11.73 %, intervalo de 11.40 a 12.07; 1 de 30 cumple) | **Decisión del responsable (2026-12-28, SC-046): se mantiene la meta de 10 % y se declara que no se cumple**; no se subió la meta ni se bajó la pérdida de ACK (8 %) del escenario para aprobar la métrica. La mejora real sería reintentar la confirmación del actuador, que no se hizo por tocar el flujo crítico a pocas horas de la entrega |
| M-04 MTTR (60 min o menos) | 114.6 min (también 90 y 76) | RC-PZM-01, RC-NIV-02 y RC-QIN-01: 3 de 9 sensores | **No cumple** (con 30 réplicas: 139.5 min, intervalo de 115.9 a 163.1; 0 de 30 cumplen) | Repuestos y plan de mantenimiento |
| M-05 disponibilidad de la función de nivel (99.5 %) | 99.953 % (EMB-RC, el peor) | EMB-LJ pasó de 99.291 % a 99.996 % con el segundo sensor (SC-029) | **Cumple** desde 2026-12-26 (simulado). En `v2.0.0` era 99.291 %, No cumple | Falta comprobar la independencia de los dos sensores en equipo real: no cubre causas comunes (corte eléctrico, tormenta, red) |

- **Diagnóstico:** el mayor riesgo es el equipo único que aloja el servicio (impacto total, no medible); luego el canal remoto del actuador. El sensor de nivel único de EMB-LJ ya no es un punto único de falla (SC-029).
- **Réplicas (2026-12-29, SC-052):** 30 corridas más de 720 h con semillas distintas (`docs/03-confiabilidad/datos/replicas-30-m02-m03-m04.json`). Confirman M-03 y M-04 como «No cumple» y muestran que la medición única de M-02 era pesimista, sin llegar a demostrar que cumpla.
- **Límite:** los datos de sensores y actuador son **simulados**; sirven para diagnosticar, no para afirmar el comportamiento de equipos reales.
- **Evidencia:** `docs/03-confiabilidad/informe-confiabilidad.md`, secciones 1 a 6, datos en `docs/03-confiabilidad/datos/`. Repetir: `pnpm confiabilidad:campana`.

## 7. Aplicación de Cleanroom (fase 3)

- **Qué se hizo:** expediente del módulo `gate-control`: Incremento → Especificación (cajas negra, de estado y clara) → Diseño → Verificación por inspección → Certificación estadística.
- **Resultado:** 100 000 corridas, 1 308 826 operaciones, 9 de 9 estados y 12 de 12 transiciones visitadas, **0 fallos**; confiabilidad por corrida de al menos 0.99997 (95 % de confianza).
- **El motor sí detecta defectos:** de 5 defectos inyectados (entre ellos el real H-01), los 5 se encuentran, el más difícil en 100 corridas.
- **Qué reveló:** RN-03 (una maniobra activa por compuerta) no pertenece al agregado sino al caso de uso y al índice único de la base de datos.
- **Comparación con detectar y corregir:** los defectos de reglas de negocio (H-01, H-03) se encontraron tarde, por la formalización y no por las pruebas; Cleanroom los habría anticipado al escribir la especificación.
- **Límite:** certifica el dominio de `v1.0.0` con un modelo de uso supuesto (cada operación tiene una probabilidad que fijamos nosotros), no la base de datos, la red ni el actuador. Una **segunda campaña** de 100 000 corridas incluye las emergencias de REQ-C02 (0 fallos en 1 287 803 operaciones; dos defectos inyectados se detectan en 2 y 10 corridas). **La MFA sigue sin certificarse con este método**; la cubren las pruebas unitarias y las de la base real.
- **Evidencia:** `docs/06-cleanroom/expediente-cleanroom.md`, `docs/06-cleanroom/datos/certificacion.json` y `certificacion-c02.json`. Repetir: `pnpm cleanroom:certificar`.

## 8. Especificación funcional y formal (fase 4)

- **Qué se hizo:** 7 requisitos formalizados: 6 de los 10 críticos (RF-06, RN-02, RN-03, RN-05, RN-06, RN-14) y REQ-C01. Quedan sin formalizar RF-01, RF-02, RF-10 y RN-08 con estado, 8 operaciones con precondición y postcondición, invariantes y restricciones.
- **Matriz:** Requisito → Operación → Precondición → Postcondición → Invariante → Restricción → Evidencia, en la sección 5 del documento.
- **Ambigüedades detectadas (6):** H-01 y H-03 corregidas en el código y el catálogo; H-02 y H-06 resueltas; **H-04** (la confirmación manual no aplica RN-02 ni RN-04) es una decisión de diseño declarada; **H-05** (la idempotencia no comparaba parámetros) se **corrigió el 2026-12-28** (SC-045): con la misma clave y otra compuerta u otra apertura se responde `IDEMPOTENCIA_CONFLICTO` (409); prueba TC-1256.
- **Evidencia:** `docs/04-especificacion/especificacion-formal.md`.

## 9. Modelado y verificación (fase 5)

- **Qué se hizo:** modelo TLA+ de la maniobra (`models/gate-control/`), verificado con TLC 1.8.0. 19 ejecuciones en LB-1 y 6 más para el incidente, todas con el resultado esperado.
- **Resultados:** invariantes de seguridad se cumplen en 3 configuraciones (hasta 24 475 156 estados); los 9 estados son alcanzables; la vivacidad de RN-14 se cumple con el vigilante y **se viola sin él** (la maniobra queda en ejecución para siempre). **Con las emergencias de REQ-C02 la vivacidad de RN-14 también se cumple** (1 976 848 estados distintos, equidad débil de las acciones del sistema, 2026-12-26).
- **Los mutantes prueban las propiedades:** quitar la última verificación, RN-06 o RN-05 produce contraejemplos de 6, 4 y 6 pasos.
- **Comportamientos no previstos (contraejemplos):** L-1 (la evacuación se revoca después de la última verificación), H-04 y la ausencia del vigilante. Están explicados, no ocultos.
- **Límite:** la verificación es **acotada** (1 a 2 compuertas, 2 a 3 maniobras, 2 usuarios, 5 aperturas); no cubre base de datos, permisos ni concurrencia real. La MFA no tiene modelo propio.
- **Qué cubre RN-04 y RN-13:** el modelo las verifica (invariantes INV-08 e INV-09) aunque la especificación formal no las incluye; por eso hay dos conjuntos distintos y se listan por separado en la sección 2.
- **MFA sin modelo propio:** la MFA es una condición que se evalúa **antes** de las reglas del dominio y no cambia la máquina de estados de la maniobra, por eso no se agregó al modelo. Lo que la cubre son 25 pruebas (TC-1168 a TC-1192): una por cada operación crítica (solicitar, autorizar, ejecutar y declarar emergencia: 4 de 4 exigen la verificación), el rechazo de un código repetido, el bloqueo tras 5 fallos y la caducidad de la ventana de 10 minutos. Es una enumeración de 4 casos, no una verificación exhaustiva de estados; modelarla en TLA+ queda como mejora.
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
| LB-2.1 | `v2.1.0` | `3b0e5a9` | Correcciones y ampliaciones posteriores a LB-2 (SC-022 a SC-037): pruebas con la base real, segundo sensor de nivel, caché del semáforo, accesibilidad, APK 2.1.0 |
| Intermedia | `v2.1.1` | `134da29` | Línea base intermedia, sin la corrección de H-05 (SC-047) |
| **Entrega** | **`v2.1.2`** | `babcf0b` | Incluye la corrección de H-05 (SC-045) y la decisión sobre M-03 (SC-046); es la versión entregada |

- **Reconstruir una línea base:** manifiestos con SHA-256 en `docs/07-scm/lineas-base/`; diferencias: `pnpm scm:comparar v1.0.0 v2.0.0` (22 de 43 elementos cambiaron).
- **Hecho a declarar:** `v2.0.0` se creó primero sobre `9a627e5` y su integración continua falló; se **movió** a `b6f05df` después de corregir la integración continua (SC-020). Un tag movido es una irregularidad de control; está registrada.

## 11. Repositorio y control de versiones (fase 7)

- Git con ramas `feature/ID-tema` y `hotfix/ID-tema` desde `develop`, merges `--no-ff`, commits en español con el identificador del requisito, y `main` solo recibe pull requests (pull requests 1 a 10 en GitHub).
- **Conflicto de integración controlado:** en un repositorio temporal y repetible, con transcripción guardada: `docs/07-scm/escenario-integracion.md`, `pnpm scm:escenario`. Parte de un `reglas.ts` congelado de LB-1 (`scripts/fixtures/`).
- **Límite:** el escenario es ilustrativo, no historia real del proyecto; los pull requests reales no tuvieron conflictos.
- **Evidencia:** `git log --oneline v1.0.0..v2.0.0` y la integración continua de GitHub con 26 corridas; los rojos que quedan en la lista (`ci #19`, `#20`, `#22`, `#23`) son de antes de las correcciones descritas en SC-020.

## 12. Gestión de cambios (fase 8)

- **Registro:** 61 solicitudes de cambio (SC-001 a SC-061) con tipo, elementos afectados, rama, commit, requisito o riesgo, verificación y estado: `docs/07-scm/registro-cambios.md`. Plantillas de RFC, defecto, requisito y pull request en `.github/`.
- **Regla aplicada:** un cambio sin solicitud, impacto, versión y evidencia no se acepta. Todos los cambios posteriores a LB-1 tienen las cuatro cosas: SC-017 (modelo del incidente), SC-018 (REQ-C02), SC-019 (RFC-001), SC-020 (corrección del la integración continua), SC-022 (RN-03 en la base de datos)) y los posteriores hasta SC-061, incluidos los de este informe (SC-048 a SC-061: declaración de límites, piloto SUS, simulacros de M-06, réplicas, Android 10, modelo de datos, integración y cierre del monitor).
- **Cambios que corrigieron al propio proyecto:** SC-008 (H-01, frontera de RN-05) y SC-009 (H-03), encontrados por la formalización.

## 13. Métricas e indicadores del producto (fase 9)

Catálogo de 15 métricas con fórmula, unidad, fuente, umbral, naturaleza del dato (real, simulada o derivada) y decisión que habilita: `docs/09-metricas/catalogo-metricas.md`. Resultados guardados: `docs/09-metricas/resultados/`. Repetir: `pnpm metricas:calcular --etiqueta <nombre>`.

| Resultado en `v2.0.0` | Métricas |
|---|---|
| **Cumplen (7)** | M-07 trazabilidad 100 %; M-08 arquitectura 0 violaciones; M-09 recuperación 2.795 s; M-10 cobertura 91.76 %; M-11 detección de defectos 100 %; M-12 confiabilidad 0.99997; M-13 modelo 100 %. **Desde 2026-12-26 también M-15** (p95 66.8 ms con 200 usuarios, SC-027) **y M-05** (99.953 %, SC-029): 9 cumplen en `develop`, y con M-14 en 0 tras corregir H-05 (SC-045), 10 |
| **No cumplen (6)** | M-02 MTTF 38.7 h (meta 48); M-03 apertura manual 10.8 % (meta 10 %); M-04 MTTR 114.6 min (meta 60); M-05 disponibilidad de nivel 99.291 % (meta 99.5 %, corregida en `develop`); M-14 hallazgo H-05 sin decisión (corregido después, SC-045: hoy 0); M-15 latencia p95 481 ms con 200 usuarios (meta 300) en `v2.0.0`, corregida en `develop` |
| **Sin datos como dato real (2)** | M-01 disponibilidad de 30 días (hoy con una medición parcial de 22.5 h al 100 %); M-06 tiempo de evacuación (hoy con dos simulacros de una sola persona) |
| **Estado en `v2.1.2` (2026-12-30)** | **Cumplen 10:** M-05, M-07, M-08, M-09, M-10, M-11, M-12, M-13, M-14 y M-15. **No cumplen 3:** M-02 (inconcluso con réplicas), M-03 y M-04. **2 sin dato real:** M-01 y M-06 |

**Simulacros de M-06 (2026-12-29, SC-054 y SC-055):** dos rondas con una sola persona en los dos papeles (autoridad y emisor). Ronda 2: 10 alertas en las 5 zonas, todas confirmadas, mediana 6.2 s y percentil 95 de 10.5 s (0.176 min) contra la meta de 45 min. **No concluyente:** mide la rapidez del sistema, no el tiempo de una autoridad local real; por eso M-06 sigue sin dato como medición real (`docs/09-metricas/catalogo-metricas.md`, sección 3.2). Observación declarada: en una prueba aparte contra el servidor real el mapa de zonas se dibujó con tamaño cero hasta cambiar el tamaño de la ventana; en las rondas cargó. Es intermitente y no se corrigió el código (decisión del responsable: no es relevante para las reglas de seguridad). Otra observación menor: el mensaje de contraseña vacía del inicio de sesión sale en inglés.

**Cómo leerlo:** lo que depende de código verificable cumple; lo que depende de la operación real o de datos simulados no cumple o no tiene datos. M-02 a M-05 son simuladas; M-15 se midió con generador y servidor en el mismo PC. **No se ocultó ningún incumplimiento ni se cambiaron umbrales para aprobar.** Antes y después del cambio de emergencia: `docs/08-cambio-emergencia/rfc-001-mfa.md`, sección 9.

## 14. Matriz de trazabilidad (fase 10)

- **Matriz maestra de 10 columnas** (Requisito → Riesgo → Control → Especificación → Modelo → Prueba → Configuración → Versión → Métrica → Evidencia), generada del repositorio y no escrita a mano: `docs/10-matriz/matriz-maestra.md` y `.csv`. Regenerar: `pnpm matriz:maestra`; la integración continua falla si está desactualizada (TC-1137).
- **Por qué son 45 filas:** 15 RF + 13 RNF + 14 RN (RN-01 a RN-14) = 42, más REQ-C01, REQ-C02 y RFC-001 = 45. (Una versión anterior de este informe decía 13 RN; son 14.)
- **Resultado:** 0 contradicciones entre artefactos y **12 huecos declarados**, todos en 4 requisitos críticos que no se formalizaron (RF-01, RF-02, RF-10 y RN-08: sin especificación formal, sin modelo y sin métrica cuantitativa). «0 huecos sin declarar» significa solo que cada hueco está escrito en la matriz; no significa que no existan. La matriz tampoco mira la base de datos: para RN-03 su fila decía «cumple» con el modelo y las pruebas de dominio, y la prueba contra PostgreSQL faltaba (14.2).

### 14.1 Los 10 críticos y qué tiene cada uno

La evidencia concreta de cada fila (archivos, huellas SHA-256, comandos para repetirla) está en la sección 18.5.

Pruebas = identificadores TC distintos asignados a la fila en la matriz. M = métrica asociada del catálogo. «Completa» quiere decir que todas las columnas tienen contenido.

| Requisito crítico | Riesgo | Especificación | Modelo | Pruebas (ejemplos) | Métricas | Estado |
|---|---|---|---|---|---|---|
| RF-01 Autenticación | R-04, R-05, R-18 | no | no | 17 (TC-310, TC-311, TC-313) | ninguna | Solo pruebas |
| RF-02 Autorización | R-06, R-18 | no | no | 10 (TC-1013, TC-1023, TC-1155) | ninguna | Solo pruebas |
| RF-06 Maniobra de compuertas | R-01, R-02, R-03 | por sus reglas hijas | P-04 | 74 (TC-100, TC-115, TC-122) | M-11, M-12, M-13 y M-14 cumplen; M-03 no | Completa |
| RF-10 Auditoría | R-07 | no | no | 10 (TC-200, TC-201, TC-202) | ninguna | Solo pruebas |
| RN-02 Límite de 40 % sin evacuación | R-01, R-19 | OP-1, OP-3, OP-4, INV-01 a INV-06 | P-01 | 27 (TC-1158, TC-1159, TC-1162) | M-11, M-12, M-13 cumplen | Completa |
| RN-03 Una maniobra activa por compuerta | R-10 | OP-1, INV-02 | P-03 | 2 (TC-114, TC-054), más TC-1193 y TC-1194 en `develop` | M-13 cumple | Parcial hasta línea base (14.2) |
| RN-05 Simulación vigente | R-02 | OP-3, INV-05 | vigencia y mutante | 8 (TC-1161, TC-1151, TC-021) | M-11 a M-14 cumplen | Completa |
| RN-06 Segregación de funciones | R-02 | OP-3, OP-8, INV-04 | P-02 y mutante | 10 (TC-1160, TC-113, TC-117) | M-11 a M-13 cumplen | Completa |
| RN-08 Cada transición se audita | R-07 | no | no | 3 (TC-1154, TC-1158, TC-100) | ninguna | Solo pruebas |
| RN-14 Recuperación ante fallo del actuador | R-03 | OP-5 a OP-7, INV-03, INV-06, INV-07 | P-06 y P-08 | 5 (TC-120, TC-121, TC-032) | M-11 a M-13 cumplen; M-03 no | Completa |

Versión de todas las filas en la matriz: `v0.1.0` es el primer tag que ya contiene código o prueba del requisito. Las cifras de pruebas por fila difieren de las que daba una versión anterior (por ejemplo RF-06 decía 126) porque aquí se cuentan identificadores distintos.

### 14.2 Ejemplo completo: RN-03

| Campo | Contenido |
|---|---|
| Requisito | RN-03: una maniobra activa por compuerta |
| Riesgo | R-10: modificaciones concurrentes que dejan estados inconsistentes (3×4, Alto) |
| Control | Caso de uso (`activaDeCompuerta`) más el índice único parcial `uq_maniobra_activa_por_compuerta` (`apps/api/database/01_estructura.sql`, línea 174) |
| Especificación y modelo | OP-1 e INV-02; propiedad P-03 verificada con TLC (`expediente-verificacion.md`, sección 4). El modelo no incluye la base de datos |
| Prueba | TC-114 y TC-054 (dominio, con simulacros). **TC-1193:** dos solicitudes simultáneas sobre la misma compuerta con PostgreSQL real: una se acepta y la otra se rechaza con `MANIOBRA_ACTIVA_EXISTENTE`. TC-1194: una maniobra cancelada no ocupa la compuerta |
| Versión | TC-114 y TC-054 en `v2.0.0` (`b6f05df`). TC-1193 y TC-1194 en `develop` desde 2026-12-24; todavía en ninguna línea base |
| Métrica | M-13 (modelo 100 %); no mide la base de datos |
| Evidencia | `apps/api/src/modules/gate-control/__tests__/infrastructure/prisma-maniobra.int-spec.ts`. Ejecutada el 2026-12-24 contra `postgis/postgis:16-3.4` con los 5 scripts SQL: 2 de 2 pasan, 0 fallan |
| Estado | **Cumplido en `develop`; falta crear la línea base.** La prueba descubrió un defecto: la solicitud rechazada salía como error de Prisma, sin código del catálogo (en la API sería un error 500). Se corrigió en `prisma-maniobra.repository.ts` (SC-022) y la prueba pasó después |

### 14.3 Cuántas pruebas hay

| Conjunto | Ejecutadas | Aprobadas | Fallidas | Fecha y versión |
|---|---|---|---|---|
| Dominio y aplicación | 189 | 189 | 0 | 2026-12-28, `develop` |
| Herramientas de medición | 87 | 87 | 0 | 2026-12-27, `develop` |
| Simulador | 11 | 11 | 0 | 2026-12-24, `develop` |
| Web unitarias | 29 | 29 | 0 | 2026-12-28, `develop` |
| Móvil unitarias | 15 | 15 | 0 | 2026-12-24, `develop` |
| Integración con PostgreSQL real | 30 | 30 | 0 | 2026-12-30, código de `v2.1.2`, 7 suites con una base efímera (`docs/evidencias/integracion/`); el 2026-12-27 fueron las mismas 30 (25 y 5 de dispositivos) |
| e2e web (3 navegadores) | 41 | 41 | 0 | 2026-12-27, `develop` (35 de `v2.0.0` y 6 de accesibilidad con axe) |
| e2e web contra la API real y PostgreSQL | 5 | 5 | 0 | 2026-12-27, `develop`, en local (en el CI de GitHub aún no se ejecutó) |
| e2e móvil (Pixel 7 en Chromium) | 4 | 4 | 0 | idem |
| **Total** | **411** | **411** | **0** | |

Los ejecutores muestran solo aprobadas y fallidas; no informan omitidas. Los **385 identificadores TC distintos** (cuenta: `git grep -ohE "TC-[0-9]{3,4}"` sobre `apps`, `packages`, `infra`, `scripts` y `tests`) del repositorio son nombres de casos: varias pruebas comparten identificador y no hay equivalencia uno a uno entre los 361 y las 411 pruebas ni con las 188 de dominio. Esa relación exacta no se calculó. Informes de resultados: `apps/api/reports/` (JUnit) y `docs/evidencias/`.

### 14.4 Cadena de trazabilidad

![Figura 4](figuras/fig4-trazabilidad.png)

- **Regla del curso:** una fila crítica sin evidencia verificable no se puede afirmar como demostrada. Las 10 tienen pruebas, pero RF-01, RF-02, RF-10 y RN-08 **no tienen especificación ni modelo formal** (no se formalizaron; se declaró desde el alcance de la fase 4).

## 15. Análisis de incidentes y cambios impuestos

**Incidente: requisito contradictorio REQ-C02** (apertura al 80 % ante riesgo de colapso estructural). Expediente completo: `docs/05-modelo-formal/incidente-req-c02.md`.

| Pregunta del curso | Respuesta | Evidencia |
|---|---|---|
| Requisito original y nuevo | REQ-C01/RN-02 (más de 40 % exige evacuación) contra REQ-C02 (hasta 80 % por emergencia) | catálogo, sección 4 |
| Propiedades afectadas | P-01 (seguro al avanzar) y RN-04 (paso de 20 puntos) | `incidente-req-c02.md`, sección 4 |
| Estado imposible | Con la emergencia declarada se llega a una solicitud de 60 % sin evacuación (3 estados); llegar a 80 % desde cerrada en una sola maniobra es inalcanzable con paso de 20 | `resultados/c02-contradiccion.txt`, `c02-meta-paso-actual.txt` |
| Verificación | 7 ejecuciones de TLC (incluye la vivacidad de RN-14), todas con el resultado esperado; la regla revisada se cumple en 1 976 848 estados | `resultados/resumen-c02.json` |
| Decisión técnica | D-1 tope 80 %; D-2 declara INGENIERO o ADMIN con justificación y caducidad de 60 min; D-3 paso de emergencia hasta 80 puntos; D-4 se mantienen RN-03, RN-05, RN-06, RN-13 y RN-14. Aprobadas el 2026-12-24 | `incidente-req-c02.md`, secciones 5 y 7 |
| Implementación | 26 pruebas (TC-1142 a TC-1167), SC-018, riesgo R-19 | matriz maestra, fila REQ-C02 |

**Cambio de emergencia: RFC-001 (MFA).** Cadena RFC → Impacto → Riesgo → Decisión → Cambio → Versión → Prueba → Métrica → Evidencia → Nueva línea base, completa en `docs/08-cambio-emergencia/rfc-001-mfa.md`. Resultado: 25 pruebas nuevas, regresión completa en verde, `v2.0.0`. **Lo que no se pudo demostrar:** que la MFA no degrada la disponibilidad (M-01 sin datos; M-09 y M-15 no se volvieron a medir).

**Limitación común:** los textos de REQ-C02 y RFC-001 son los del ejemplo del curso. Si el docente entrega otra redacción, ambos expedientes se adaptan.

## 16. Dictamen técnico final

Criterio del curso: una afirmación sin evidencia se considera no demostrada.

### 16.1 Veredicto

| Área | Dictamen | Fundamento |
|---|---|---|
| Reglas de seguridad de la maniobra (RN-02 a RN-06, RN-13, RN-14, REQ-C01, REQ-C02) | **Certificado con reservas** | Especificación, modelo verificado, mutantes, certificación estadística y 179 pruebas coinciden entre sí (0 contradicciones) |
| Trazabilidad | **Certificado** | 45 filas, 12 huecos declarados, 0 contradicciones, generada y verificada por la integración continua |
| Control de configuración y cambios | **Certificado con una irregularidad declarada** | Líneas base reconstruibles con SHA-256; el tag `v2.0.0` se movió una vez (SC-020) |
| Seguridad | **Certificado con reservas** | 17 de 20 riesgos con control; ZAP pasivo y activo hechos, sin prueba de penetración manual; MFA probada con una aplicación autenticadora en teléfono real |
| Confiabilidad y disponibilidad | **No certificado** | Datos simulados; M-03 y M-04 no cumplen y M-02 es inconcluso tras 30 réplicas; M-01 solo con medición parcial de 22.5 h al 100 %, sin los 30 días ni nube |
| Rendimiento | **Cumple con límites** | p95 de 66.8 ms con 200 usuarios contra meta de 300 ms desde SC-027 (en `v2.0.0` era 481 ms). Generador y servidor en el mismo equipo; la ingesta firmada (p95 < 200 ms) no se midió |
| Usabilidad | **Demostrado con límites (piloto)** | SUS de 11 estudiantes: media 80.0, mediana 85.0, intervalo del 95 % de 70.4 a 89.6 (excluye el umbral de 70 por 0.4 puntos), sin operadores ni roles variados. La accesibilidad automática (axe, WCAG 2.1 A y AA) sí se midió: 0 violaciones en 8 pantallas y 2 navegadores (`docs/evidencias/accesibilidad/develop-20261227/`); eso no sustituye una revisión con lector de pantalla |
| Aplicación móvil en Android | **Demostrado con límites** | Probada el 2026-12-26 en un teléfono real contra la API real, con la MFA por una aplicación autenticadora. APK de liberación 2.1.0 firmado (SHA-256 `d19ac54f…c916`) probado en el Xiaomi físico con Android 16 y en emuladores con Android 14, Android 10 (con WebView 113 actualizado) y Android API 37 (`docs/10-movil/prueba-telefono-real.md`, `docs/evidencias/apk/v2.1.0/`). Sin teléfonos físicos de otras marcas ni de Android 10 a 13 |

### 16.2 Reservas (por qué no es una certificación plena)

| N.º | Reserva | Efecto |
|---|---|---|
| 1 | La verificación del modelo es **acotada** (la vivacidad de RN-14 sí se repitió con las emergencias) | Las propiedades valen para las cotas probadas |
| 2 | La certificación Cleanroom incluye las emergencias (segunda campaña) pero no la MFA | Las cifras valen para el dominio con un uso supuesto |
| 3 | La MFA no tiene modelo formal (la cubren 25 pruebas, sección 9 y 4 contra la base real); se probó con una aplicación autenticadora real el 2026-12-26 | R-18 baja a Medio, no a Bajo |
| 4 | RF-01, RF-02, RF-10 y RN-08 son críticos pero no están formalizados | Se apoyan solo en pruebas |
| 5 | H-04 es una decisión de diseño con control compensatorio (sección 16.5); H-05 se corrigió el 2026-12-28 (SC-045) | M-14 cumple (0 hallazgos sin decidir) |
| 6 | Pruebas de integración de la API contra PostgreSQL: 30 casos (RN-03, MFA, emergencias, inicio de sesión, alertas, lecturas y dispositivos); no cubren maniobras de punta a punta con la API HTTP ni reportes | Lo no cubierto se apoya en el SQL y en el sistema completo manual de `v0.1.0` y en la prueba en teléfono real |
| 7 | Todo dato de sensores y actuador es simulado; el ESP32 real no se probó | Ninguna afirmación sobre equipos reales |

### 16.3 Incumplimientos del documento del curso

Estado de cada exigencia y plan. Las fechas son propuestas del responsable del proyecto (Erick Campoverde) para antes de la entrega del 2026-12-28; las acciones que figuran como hechas tienen fecha y evidencia; las demás no se ejecutaron y se declaran incumplidas.

| Exigencia | Estado | Qué falta | Plan propuesto |
|---|---|---|---|
| Web y móvil comparten servicios y datos (14.1, 14.5) | **Demostrado el 2026-12-26** | Una maniobra solicitada desde el teléfono (RC-CA2, 0 a 20 %) la autorizó y ejecutó otro ingeniero desde la web y quedó EJECUTADA en ambos (`docs/10-movil/prueba-telefono-real.md`). Falta repetirlo con un APK de liberación y en otro dispositivo | — |
| Disponibilidad comprometida (RNF-04) | Incumplido (medición parcial) | 30 días de operación en un servidor real no se lograron: no hubo nube | Monitor local del 2026-12-29 19:33 UTC al 2026-12-30 18:03 UTC: 22 h 30 min, 2 697 muestras, 0 caídas, 100.000 %, con un hueco de 91 s del propio monitor (`docs/evidencias/disponibilidad/`). Es un solo equipo sin fallos inducidos; no demuestra el 99.5 % mensual. La medición del 2026-12-26 (SC-026) sigue invalidada por un error mío de despliegue (el nginx no arrancó) |
| Usabilidad SUS mayor o igual a 70 (RNF-07) | **Cumplido en el piloto, con límites** | Confirmar con operadores y roles distintos, y cronometrar la maniobra de 4 pasos en menos de 90 s | Piloto del 2026-12-29 y 2026-12-30 con 11 estudiantes: media 80.0 (IC 95 %: 70.4 a 89.6). El intervalo excluye 70 por poco y la muestra no representa a los operadores. Límites: misma universidad, sin tareas registradas, sin comentarios libres, y tres participantes con un «1» en «fácil de usar» que no se corrigió (`docs/12-usabilidad/protocolo-sus.md`, sección 6; SC-056, SC-057 y SC-065) |
| Pruebas móviles en dispositivos declarados (RNF-09) | **Cumplido en cuatro entornos Android** | Falta un teléfono físico con Android 10 a 13 y otras marcas | Xiaomi 25062PC34G con Android 16 (físico) y emuladores con Android 14 (API 34), Android 10 (API 29, el mínimo declarado) y Android API 37, con el APK de liberación 2.1.0 (SC-039, SC-043, SC-051, SC-053). En Android 10 el emulador de fábrica trae un WebView 74 de 2019 y la app queda en blanco (captura en `docs/evidencias/apk/v2.1.0/`); con el WebView actualizado a 113 la app funciona. Es un emulador con un componente actualizado a mano, no un teléfono físico |
| Rendimiento (RNF-06) | **Cumplido para el semáforo público el 2026-12-26** | La API sola da 800 a 1 250 peticiones por segundo con p95 de 363 a 543 ms a 200 usuarios; nginx guarda 3 s el semáforo y baja el p95 a 65 a 67 ms con 4 000 peticiones por segundo y 0 % de errores. La ingesta firmada (meta p95 < 200 ms) se midió el 2026-12-27 con una API de medición propia: cumple hasta 5 remitentes simultáneos (88 ms directo, 189 ms con nginx) y no cumple con 10 o más (225 a 1 050 ms); la carga real es de menos de 1 petición por segundo. Falta medir con generador en otro equipo y con lotes | Medir lotes y reducir los 45 ms de una escritura (`docs/09-metricas/datos/ingesta-20261227.json`) |
| Pruebas de integración (15.7) | **Parcial** | Reportes y la API HTTP completa | RN-03 (TC-1193, TC-1194), MFA (TC-1197 a TC-1200), emergencias (TC-1201 a TC-1204), inicio de sesión (TC-1214 a TC-1219), lecturas (TC-1220 a TC-1224), alertas con PostGIS (TC-1225 a TC-1228) y dispositivos: 30 de 30, repetidas el 2026-12-30 con el código de `v2.1.2` en 7 suites (`docs/evidencias/integracion/`) | Ejecutadas; el resto queda declarado |
| Pruebas de seguridad dinámicas (15.7) | **Parcial, ampliado el 2026-12-26** | ZAP baseline (pasivo): 12 alertas de cabeceras y versión de nginx; tras corregir las cabeceras (SC-024) quedan 6, las aceptadas se justifican en `docs/02-seguridad/zap/resultado-zap-baseline.md`. La alerta alta de la versión de nginx desapareció al pasar a `nginx:1.28-alpine` (1.28.3, SC-025). El 2026-12-27 se hizo además el **escaneo activo y autenticado** de la API (ZAP `zap-api-scan` sobre su OpenAPI, 8 minutos, como administrador, contra la API de pruebas): el primer pase encontró 1 hallazgo real, tres consultas con un identificador o estado mal formado respondían 500 con detalle del error (corregido, TC-1247) y el segundo pase dio 0 fallos, 0 advertencias y 123 reglas aprobadas (`docs/02-seguridad/zap/activo/`). No sustituye una prueba de penetración | Aplicar con `pnpm servidor` y repetir sobre el servidor desplegado |
| Certificación Cleanroom con REQ-C02 | **Hecho el 2026-12-26** | 0 fallos en 1 287 803 operaciones; defectos inyectados detectados en 2 y 10 corridas (`certificacion-c02.json`). La MFA sigue fuera | — |
| Vivacidad de RN-14 en el modelo extendido | **Hecho el 2026-12-26** | Se cumple en 1 976 848 estados distintos (`resultados/c02-vivacidad.txt`) | — |

### 16.4 Riesgos residuales

Los de la sección 5 de este informe y la sección 6 de `docs/02-seguridad/matriz-riesgos.md`. Los de nivel Alto: R-15 (el servicio depende de un solo PC).

### 16.5 Tratamiento de L-1 y H-04

| | L-1: la evacuación se revoca después de la última verificación | H-04: la confirmación manual no aplica RN-02 ni RN-04 |
|---|---|---|
| Riesgo | R-01 y R-19. Una apertura sobre 40 % puede terminar sin evacuación confirmada. Probabilidad 2 (exige revocar justo en la ventana de ejecución, de 30 s como máximo por RN-14), impacto 5: nivel 10, Alto | R-01 y R-02. Tras un fallo del actuador, una persona puede confirmar una apertura física sobre 40 % o con un salto mayor de 20 puntos. Probabilidad 2, impacto 5: nivel 10, Alto |
| Control compensatorio | Se verifica tres veces (solicitar, autorizar, ejecutar; TC-023, TC-031, TC-112), lo que reduce la ventana a la ejecución. Un cierre hasta 40 % no pide evacuación (TC-1142), así que la maniobra se puede revertir. La maniobra no se cancela en ejecución (TC-055) | Solo se confirma desde REQUIERE_MANUAL, con permiso de operador (TC-122); registra un hecho físico verificado en campo, no una orden; queda auditada con quién y cuándo (RN-08); la maniobra siguiente parte de la apertura real y sí cumple RN-04 y RN-02. **Desde 2026-12-26, si la apertura verificada supera 40 % sin evacuación (80 % en emergencia) o salta más de 20 puntos, se publica la alerta `AperturaFisicaFueraDeRegla`, se audita como `ALERTA_APERTURA_FISICA_FUERA_DE_REGLA` y aparece en el tablero** (TC-1207 a TC-1211) |
| Responsable | Aceptar el riesgo residual: responsable del proyecto. Operarlo: el ingeniero que ejecuta | Aceptar la decisión de diseño: responsable del proyecto. Confirmar en campo: el operador |
| Prueba | TC-055; contraejemplo CE-1 del modelo (`Ejecutada_L1`, 7 pasos) | TC-122; TC-1207 a TC-1211 (alerta); Cleanroom V-11; contraejemplo CE-2 del modelo (`PasoFisico_H04`, 7 pasos) |
| Estado | Riesgo residual aceptado. **Prueba de sistema hecha el 2026-12-26** (TC-1229 a TC-1232): con todos los casos de uso reales, la evacuación se revoca con la maniobra EN_EJECUCION; la orden no se retira ni se puede cancelar, la compuerta termina en 60 %, el sistema rechaza toda apertura mayor a 40 % (70 y 80 %), y la salida es cerrar en pasos de 20 puntos (60 a 40 y luego 30) sin evacuación. Se hizo con adaptadores en memoria, no con el actuador ni la base reales, y no detecta ni avisa la revocación: el límite sigue existiendo, solo se demuestra que no atrapa al sistema | Decisión de diseño declarada, con la alerta compensatoria **implementada** (SC-025). Falta verla en el APK y en la web con la API real, y que la alerta llegue a una persona fuera del tablero (correo o mensaje), que no existe |

### 16.6 Qué evidencia corresponde a qué versión

| Evidencia | Se obtuvo sobre | Vale para `v2.0.0` |
|---|---|---|
| Modelo TLA+ y 19 ejecuciones | `v1.0.0` (LB-1) | Sí para RN-02 a RN-06, RN-13 y RN-14; con emergencias, las 7 ejecuciones `--c02` (invariantes y vivacidad de RN-14, 2026-12-26) |
| Certificación Cleanroom (0.99997) | `v1.0.0`; segunda campaña con REQ-C02 el 2026-12-26 en `develop` | Parcial: la segunda campaña es posterior a `v2.0.0`; no incluye la MFA |
| Datos de confiabilidad (720 h) | Escenario simulado, no depende de la versión | No describe equipos reales |
| M-09 (recuperación) y M-15 (latencia) | `v1.0.0`; M-15 se repitió el 2026-12-26 en `develop` | M-09 no se repitió tras RFC-001 (`rfc-001-mfa.md`, sección 9); M-15 nuevo es posterior a `v2.0.0` |
| Pruebas unitarias, e2e y matriz | `develop` posterior a `v2.0.0` y verificación completa de RFC-001 | Sí |
| Pruebas con PostgreSQL real (TC-1193, TC-1194, TC-1197 a TC-1204) | `develop`, 2026-12-24 y 2026-12-26; las 30 repetidas el 2026-12-30 con el código de `v2.1.2` | No para `v2.0.0`: son posteriores; sí para `v2.1.2` |
| Verificación completa (`pnpm verificar`, 14 de 14), APK 2.1.0, piloto SUS y simulacros de M-06 | `develop` con el código de `v2.1.2`, 2026-12-29 y 2026-12-30 | Sí para `v2.1.2`, la versión entregada |

## 17. Conclusiones

1. Las reglas que protegen a las personas aguas abajo están **especificadas, modeladas, probadas y certificadas**, y las cuatro fuentes se comprobaron entre sí.
2. La cadena de evidencia se puede recorrer en ambos sentidos: de un requisito a sus pruebas, y de una prueba, un commit o una línea base a su requisito, con comandos que cualquiera puede repetir.
3. Los dos cambios impuestos se trataron con el proceso completo, y el análisis con el modelo **encontró contradicciones reales** antes de escribir código.
4. Lo que depende del mundo real (operación de 30 días, operadores reales, Android en equipos físicos variados, sensores) no se pudo demostrar y se declara así; de usabilidad y disponibilidad hay solo evidencia parcial (piloto SUS de 11 personas con media 80.0, sin operadores, y una medición local de 22.5 h al 100 %), presentada como parcial. No se maquillaron resultados: en la medición publicada 6 métricas no cumplían y están publicadas; las que hoy cumplen se corrigieron con cambios registrados, y las que siguen sin cumplir (M-02, M-03, M-04) se declaran.
5. Con más tiempo, el orden de trabajo sería: SUS con operadores y roles distintos y cronometraje de la maniobra, servidor en la nube con capacidad disponible y medición de 30 días, APK de liberación probado en más teléfonos físicos, pruebas con la base real de reportes y de la API HTTP completa, e2e contra la API real en el CI, migrar Prisma y la corrección de las dos observaciones menores (mapa intermitente y mensaje en inglés).

## 18. Anexos y evidencias

### 18.1 Entregables de la sección 9 del curso

| N.º | Entregable | Ubicación |
|---|---|---|
| 1 | Expediente técnico del sistema | `docs/00-arquitectura/` (incluye el modelo de datos), `docs/01-requisitos/` y este informe |
| 2 | Modelo de activos, amenazas, vulnerabilidades, riesgos y controles | `docs/02-seguridad/matriz-riesgos.md` |
| 3 | Informe cuantitativo de confiabilidad | `docs/03-confiabilidad/informe-confiabilidad.md` |
| 4 | Expediente de Cleanroom | `docs/06-cleanroom/expediente-cleanroom.md` |
| 5 | Especificaciones funcionales y formales | `docs/04-especificacion/especificacion-formal.md` |
| 6 | Modelo formal y expediente de verificación | `models/gate-control/`, `docs/05-modelo-formal/expediente-verificacion.md` |
| 7 | Plan de Gestión de Configuración | `docs/07-scm/plan-gestion-configuracion.md` |
| 8 | Inventario de elementos y líneas base | `docs/07-scm/inventario-ci.md`, `docs/07-scm/lineas-base/` |
| 9 | Repositorio y evidencias de control de versiones | Git, tags `v0.1.0` a `v2.1.2`, `docs/07-scm/escenario-integracion.md` |
| 10 | Expediente de solicitudes y decisiones de cambio | `docs/07-scm/registro-cambios.md`, `.github/ISSUE_TEMPLATE/` |
| 11 | Informe del requisito contradictorio | `docs/05-modelo-formal/incidente-req-c02.md` |
| 12 | Informe de impacto y tratamiento del cambio de emergencia | `docs/08-cambio-emergencia/rfc-001-mfa.md` |
| 13 | Catálogo, cálculo e interpretación de métricas | `docs/09-metricas/catalogo-metricas.md` y `resultados/` |
| 14 | Matriz maestra de trazabilidad y evidencias | `docs/10-matriz/matriz-maestra.md` y `.csv` |
| 15 | Informe técnico final de certificación | este archivo |
| 16 | Defensa | `docs/11-informe-final/guia-defensa.md` |
| 17 | Guía breve de uso (14.9) | `docs/GUIA-USO.md` |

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

### 18.3 Cambios posteriores a v2.0.0

Los cambios SC-022 a SC-037 forman parte de la línea base `v2.1.0` (commit `3b0e5a9`). SC-038 a SC-046 y las líneas base `v2.1.1` (`134da29`) y `v2.1.2` (`babcf0b`, entrega) los integró el responsable con sus tags. **Posteriores a `v2.1.2` (solo documentación y datos, sin cambios en `apps`, `packages`, `tests` ni `scripts`):** SC-047 a SC-061: línea base intermedia `v2.1.1`, límites de la nube y de M-02 a M-05 (SC-048, SC-049), documentos al día (SC-050), APK en Android 14 y Android 10 (SC-051, SC-053), 30 réplicas de M-02 a M-04 (SC-052), simulacros de M-06 (SC-054, SC-055), piloto SUS (SC-056, SC-057, SC-065), modelo de datos (SC-058), integración con PostgreSQL con el código de `v2.1.2` (SC-059), guía de entrega (SC-060) y cierre del monitor de disponibilidad con este informe (SC-061) y ampliación del piloto SUS a 11 respuestas (SC-065). Detalle de SC-022 a SC-046: SC-038 (evidencia de `v2.1.0`), SC-039 (versión 2.1.0 del APK y firma de liberación), SC-040 y SC-041 (correcciones de la prueba en el teléfono), SC-042 (presas en el mapa público), SC-043 (APK probado en el emulador), SC-044 (intento en Oracle Cloud), SC-045 (H-05) y SC-046 (decisión de M-03). Detalle de SC-022 a SC-037: SC-022 (la solicitud rechazada por RN-03 sale con el código `MANIOBRA_ACTIVA_EXISTENTE`; pruebas TC-1193 y TC-1194), SC-023 (vivacidad de RN-14 con emergencias, Cleanroom con REQ-C02, pruebas con la base real de MFA y emergencias, protocolo SUS), SC-024 y SC-025 (cabeceras de seguridad, nginx 1.28, alerta de H-04, generador del Word), SC-026 (prueba del APK en teléfono real y correctivos del servidor), SC-027 (caché del semáforo en nginx), SC-028 (pruebas con la base real de sesión, lecturas y alertas), SC-029 (segundo sensor de nivel), SC-030 (prueba de sistema de L-1), SC-032 (medición de la ingesta, e2e contra la API real y revisión de secretos del repositorio público), SC-033 (umbral de cobertura de la app móvil, pruebas de dispositivos con PostgreSQL y corrección de la medición de la ingesta), SC-034 (Zod 4, `pnpm audit` en 0 y ZAP activo y autenticado de la API), SC-035 (bundle de la web de nuevo bajo el presupuesto de 900 kB), SC-036 (servidor actualizado) y SC-037 (despliegue preparado para Oracle Cloud, aún sin ejecutar en la nube), SC-031 (accesibilidad con axe, puerta de `pnpm audit` en severidad alta, gzip, contraste AA y registro de decisiones ADR-10 a ADR-14), este informe y sus cuatro figuras (`docs/11-informe-final/figuras/`), y la versión en Word.

### 18.4 Documentos de apoyo

`docs/GUIA-USO.md` (guía breve de uso), `docs/GUIA-ENTREGA.md` (qué se entrega y cómo se verifica), `docs/00-arquitectura/modelo-datos.md` (diagrama entidad-relación), `docs/12-usabilidad/` (protocolo, respuestas y resultados del SUS), `docs/evidencias/` (integración, disponibilidad, APK, accesibilidad, e2e), `docs/auditoria-cumplimiento-proyecto-final.md` (contraste inicial con el curso; su veredicto es de antes de LB-1 y está superado por este informe), `docs/evaluacion-iso25010.md`, `docs/GUIA-INSTALACION.md`, `docs/CONTEXTO.md`.

### 18.5 Evidencia crítica y trazabilidad

Esta sección reúne la evidencia mínima que sostiene el dictamen, con la ruta, la versión y la huella SHA-256 de cada archivo, para que cada afirmación se pueda comprobar sin creer en el informe. Las tablas 18.5.2 y 18.5.3 se generaron del repositorio (matriz maestra y huellas calculadas con `sha256sum`), no se escribieron a mano.

#### 18.5.1 Versión entregada y cómo reconstruirla

| Dato | Valor | Cómo comprobarlo |
|---|---|---|
| Tag | `v2.1.2` | `git tag -l v2.1.2` |
| Commit | `babcf0ba3244cb8c1f2df64910ed8a40519a38b7` | `git rev-list -n1 v2.1.2` |
| Fecha | 2026-12-28T15:34:07-05:00 | `git log -1 --format=%ci v2.1.2` |
| Huella global del manifiesto | `6ca8e6b2bdfc8fc9b8154dc166b058c796379190a27e640ef75f0cd8a79778be` | `pnpm scm:manifiesto v2.1.2` (huella de 43 elementos de configuración; archivo `docs/07-scm/lineas-base/v2.1.2.manifiesto.json`) |
| Cambios respecto de `v2.0.0` | 33 de 43 elementos modificados, 10 sin cambios, 0 nuevos, 0 eliminados | `pnpm scm:comparar v2.0.0 v2.1.2` |
| Código posterior al tag | Ninguno | `git diff v2.1.2 HEAD -- apps packages tests scripts` sin salida |
| Verificación completa | 14 de 14 en verde, 2026-12-30 | `pnpm verificar` |

#### 18.5.2 Los 10 requisitos críticos, uno por uno

Leer así: dada una fila, el riesgo, la especificación, el modelo, las pruebas y la métrica se encuentran con los comandos de la última columna. «Evidencia principal» omite capturas y archivos genéricos; la lista completa está en `docs/10-matriz/matriz-maestra.md`.

| Requisito | Riesgos | Especificación | Modelo | Pruebas (n y ejemplos) | Configuración | Primer tag | Evidencia principal | Comprobar |
|---|---|---|---|---|---|---|---|---|
| **RF-01** Autenticación | R-04 R-05 R-18 | No formalizado (declarado) | No formalizado (declarado) | 21 (TC-310, TC-311, TC-313, TC-305) | CI-COD-02, CI-COD-06, CI-COD-07, CI-REQ-01… | `v0.1.0` | `02-seguridad/matriz-riesgos.md`, `08-cambio-emergencia/rfc-001-mfa.md` | `git grep -n "TC-310" -- apps packages tests` |
| **RF-02** Autorización | R-06 R-18 | No formalizado (declarado) | No formalizado (declarado) | 12 (TC-1013, TC-1023, TC-1155, TC-116) | CI-COD-07, CI-REQ-01, CI-TST-02, CI-TST-03… | `v0.1.0` | `02-seguridad/matriz-riesgos.md`, `08-cambio-emergencia/rfc-001-mfa.md` | `git grep -n "TC-1013" -- apps packages tests` |
| **RF-06** Maniobra de compuertas | R-01 R-02 R-03 R-19(vía hijos) R-10(vía hijos) | por sus reglas hijas | P-04, P-05, P-09 | 145 (TC-100, TC-115, TC-1256, TC-122) | CI-COD-01, CI-COD-03, CI-COD-07, CI-ESP-01… | `v0.1.0` | `02-seguridad/matriz-riesgos.md`, `04-especificacion/especificacion-formal.md`, `05-modelo-formal/expediente-verificacion.md`, `06-cleanroom/expediente-cleanroom.md`, `08-cambio-emergencia/rfc-001-mfa.md` | `git grep -n "TC-100" -- apps packages tests` |
| **RF-10** Auditoría | R-07 | No formalizado (declarado) | No formalizado (declarado) | 12 (TC-200, TC-201, TC-202, TC-203) | CI-COD-02, CI-COD-07, CI-REQ-01, CI-TST-02… | `v0.1.0` | `00-arquitectura/modelo-datos.md`, `02-seguridad/matriz-riesgos.md` | `git grep -n "TC-200" -- apps packages tests` |
| **RN-02** Límite de 40 % sin evacuación | R-01 R-19 | OP-1, OP-3, OP-4, INV-01, INV-02, INV-03, INV-05, INV-06 | P-01, mutante | 32 (TC-1158, TC-1159, TC-1162, TC-1163) | CI-COD-01, CI-COD-03, CI-COD-07, CI-ESP-01… | `v0.1.0` | `02-seguridad/matriz-riesgos.md`, `04-especificacion/especificacion-formal.md`, `05-modelo-formal/expediente-verificacion.md`, `05-modelo-formal/incidente-req-c02.md`, `05-modelo-formal/resultados/resumen.json` | `git grep -n "TC-1158" -- apps packages tests` |
| **RN-03** Una maniobra activa por compuerta | R-10 | OP-1, INV-02 | P-03 | 4 (TC-114, TC-054, TC-1193, TC-1194) | CI-COD-01, CI-ESP-01, CI-MOD-01, CI-MOD-02… | `v0.1.0` | `00-arquitectura/modelo-datos.md`, `02-seguridad/matriz-riesgos.md`, `04-especificacion/especificacion-formal.md`, `05-modelo-formal/expediente-verificacion.md`, `05-modelo-formal/incidente-req-c02.md` | `git grep -n "TC-114" -- apps packages tests` |
| **RN-05** Simulación vigente | R-02 | OP-3, INV-05 | mutante | 8 (TC-1161, TC-1151, TC-021, TC-022) | CI-COD-01, CI-COD-03, CI-ESP-01, CI-MOD-01… | `v0.1.0` | `02-seguridad/matriz-riesgos.md`, `04-especificacion/especificacion-formal.md`, `05-modelo-formal/expediente-verificacion.md`, `05-modelo-formal/incidente-req-c02.md`, `05-modelo-formal/resultados/resumen.json` | `git grep -n "TC-1161" -- apps packages tests` |
| **RN-06** Segregación de funciones | R-02 | OP-3, OP-8, INV-04 | P-02, mutante | 10 (TC-1160, TC-113, TC-117, TC-1188) | CI-COD-01, CI-COD-07, CI-ESP-01, CI-MOD-01… | `v0.1.0` | `00-arquitectura/modelo-datos.md`, `02-seguridad/matriz-riesgos.md`, `04-especificacion/especificacion-formal.md`, `05-modelo-formal/expediente-verificacion.md`, `05-modelo-formal/incidente-req-c02.md` | `git grep -n "TC-1160" -- apps packages tests` |
| **RN-08** Cada transición se audita | R-07 | No formalizado (declarado) | No formalizado (declarado) | 5 (TC-1154, TC-1158, TC-100, TC-1209) | CI-COD-01, CI-COD-02, CI-REQ-01, CI-TST-05… | `v0.1.0` | `02-seguridad/matriz-riesgos.md`, `04-especificacion/especificacion-formal.md` | `git grep -n "TC-1154" -- apps packages tests` |
| **RN-14** Recuperación ante fallo del actuador | R-03 | OP-5, OP-6, OP-7, INV-03, INV-06, INV-07 | P-06, P-08 | 5 (TC-120, TC-121, TC-032, TC-033) | CI-COD-01, CI-ESP-01, CI-MOD-01, CI-MOD-02… | `v0.1.0` | `02-seguridad/matriz-riesgos.md`, `03-confiabilidad/informe-confiabilidad.md`, `04-especificacion/especificacion-formal.md`, `05-modelo-formal/expediente-verificacion.md`, `05-modelo-formal/incidente-req-c02.md` | `git grep -n "TC-120" -- apps packages tests` |

Los 12 huecos declarados de la matriz son las columnas de especificación, modelo y métrica de RF-01, RF-02, RF-10 y RN-08, que no se formalizaron; `pnpm matriz:maestra:verificar` confirma 0 huecos sin declarar y 0 contradicciones.

#### 18.5.3 Evidencia de las afirmaciones críticas, con huella

| Afirmación | Versión o fecha | Archivo | SHA-256 | Repetir |
|---|---|---|---|---|
| 189 pruebas de dominio y aplicación, 0 fallos | `v2.1.2` | `evidencias/v2.1.2/junit-dominio.xml` | `950f23a0eed5da8bb5a24381e2f5b51da75d5c91bc400592acb161b4472956c4` | `pnpm test:domain:breve` |
| 41 e2e web (Chromium, Firefox, móvil) y 6 de accesibilidad, 0 fallos | `v2.1.2` | `evidencias/v2.1.2/junit-e2e-web.xml` | `7f3baf0ade5cc6e369e0d33fdd51fdf1a79e2754e991c5dafd4bea2a45f3a5da` | `E2E_VERSION=v2.1.2 pnpm test:e2e` |
| 4 e2e de la app móvil (Pixel 7), 0 fallos | `v2.1.2` | `evidencias/v2.1.2/junit-e2e-movil.xml` | `ffe5734e03af1b821df4bd60770a4a9fddbaf75816755f6f67e839c8628b3f2a` | `E2E_VERSION=v2.1.2 pnpm test:e2e:movil` |
| 30 pruebas de integración con PostgreSQL real, 0 fallos | código de `v2.1.2`, 2026-12-30 | `evidencias/integracion/junit-integracion-v2.1.2-2026-12-30.xml` | `ca4021d1e68aae17a35311cb7403fd9e9a26293bdcf4d474c1e722cf10aba572` | `infra/compose.test.yml` y la guía de `docs/evidencias/integracion/README.md` |
| Arquitectura hexagonal: 4 de 4 árboles sin violaciones (M-08) | `v2.1.2` | `evidencias/v2.1.2/arch-check.txt` | `b1b700d00684de25b2f87059132da834fe2f502c6b6079fad272298b67863a2a` | `pnpm arch:check` |
| Modelo formal: invariantes de seguridad, vivacidad y mutantes con TLC (M-13) | `v1.0.0` | `05-modelo-formal/resultados/resumen.json` | `204f26d893010fae34c4dcec82f828eeab7dec8e54ec96a862a75bef97645118` | `pnpm modelo:verificar` |
| Modelo formal con emergencias de REQ-C02 (contradicción y regla revisada) | `develop` posterior a `v2.0.0` | `05-modelo-formal/resultados/resumen-c02.json` | `8ba97b2a23c785abf6f7679e40b489607ae130154abc165e05b9696c1c252e7e` | `pnpm modelo:verificar` con `--c02` |
| Cleanroom: 100 000 corridas, 0 fallos (M-12) | `v1.0.0` | `06-cleanroom/datos/certificacion.json` | `79a83514ec725a02c8656e7f189a974d19fd304f69a194e8027591775103c9d0` | `pnpm cleanroom:certificar` |
| Cleanroom con emergencias: 0 fallos en 1 287 803 operaciones | `develop` posterior a `v2.0.0` | `06-cleanroom/datos/certificacion-c02.json` | `2149c85bde92389b83365583dd4c26abea6e93105b246056d2147050d841549c` | `pnpm cleanroom:certificar` |
| Confiabilidad simulada de 720 h (M-02 a M-05) | semilla 20261206 | `03-confiabilidad/datos/resultados-720h-semilla20261206.json` | `c56ade99c3b533d9020a8ce81e922398302f6ad6a0a5b215a4d10d42df72c706` | `pnpm confiabilidad:campana` |
| 30 réplicas de M-02 a M-04 (M-02 inconcluso, M-03 y M-04 no cumplen) | semillas distintas, 2026-12-29 | `03-confiabilidad/datos/replicas-30-m02-m03-m04.json` | `6fd9c2d932b7673d890ffa0503af49b4e8113992d8ffa5885acd3e929e5a04a4` | `node docs/03-confiabilidad/datos/replicas-30-m02-m03-m04.mjs` |
| Piloto SUS: 11 respuestas, media 80.0, IC 95 % 70.4 a 89.6 | 2026-12-29 y 2026-12-30 | `12-usabilidad/respuestas-sus.csv` | `41938e8ba12ec4b32956901f8dd808ac5a33fe9810b4c1af17f62c93d17f8b74` | `node scripts/sus.mjs docs/12-usabilidad/respuestas-sus.csv` |
| Simulacro de M-06, ronda 2: P95 de 0.176 min (no concluyente) | 2026-12-29 | `09-metricas/resultados/m06-simulacro-ronda2-2026-12-29.json` | `278050cc1ab7949e4cc755b0a469793e49b75e662da77086ef1a1a228667b1be` | `node docs/09-metricas/datos/m06-simulacro.mjs` |
| Disponibilidad local parcial: 100.000 % en 22.5 h, 2 697 muestras | 2026-12-29 y 2026-12-30 | `evidencias/disponibilidad/disponibilidad-local-2026-12-29-a-30.jsonl` | `b6883a094e21e4db983bb6fe22b8c6d39feb67eee645103effc2642c143e28cc` | `node infra/monitor/disponibilidad.mjs --resumen --archivo <archivo>` |
| Matriz maestra de 10 columnas (45 requisitos) | generada de `develop` | `10-matriz/matriz-maestra.csv` | `5146a95e8fa540a70427ce93206818760926b38f13298d2b7da1c4c071cd66e3` | `pnpm matriz:maestra:verificar` |
| Manifiesto de la línea base entregada | `v2.1.2` | `07-scm/lineas-base/v2.1.2.manifiesto.json` | `67f8a168b74e001da2938e155c81cab840a19f17282644b3c0d93853062628f4` | `pnpm scm:manifiesto v2.1.2` |
| APK de liberación 2.1.0 firmado (`ec.aquadam.control`, versionCode 3, minSdk 29) | `v2.1.0` | `evidencias/apk/v2.1.0/app-release.apk.sha256` | `d19ac54f82e80a889e21c2ad4017086a7d3097bb7d280ceb49ce08447278c916` (huella del APK, no del archivo de texto) | `sha256sum app-release.apk` en la carpeta de la liberación |

El APK no está en el repositorio; se registra su huella para que quien lo reciba pueda comprobar que es el mismo. Los archivos de esta tabla no se editan: si se regeneran, cambia su huella y esta tabla debe volver a calcularse.

#### 18.5.4 Inconsistencias conocidas entre artefactos

La regla del curso pide declararlas. Ninguna cambia un dictamen:

| N.º | Inconsistencia | Por qué existe | Qué vale |
|---|---|---|---|
| 1 | La matriz maestra muestra «M-14 = No cumple» en RF-06 y RN-05 | Lee los resultados de `metricas-pre-lb1.json` (medición de LB-1), anteriores a la corrección de H-05 | Vale `metricas-post-h05.json`: M-14 = 0, cumple (SC-045) |
| 2 | El paquete de `v2.1.2` cuenta 44 requisitos en su matriz de trazabilidad por pruebas, y la matriz maestra cuenta 45 | El catálogo tiene 42 requisitos más REQ-C01 y REQ-C02, que suman 44; la matriz maestra agrega RFC-001 como fila 45 | 45 filas en la matriz maestra |
| 3 | Los commits de la matriz del paquete de `v2.1.2` dicen `3cfe08b` (`develop`) | La herramienta lee el `HEAD` de la carpeta de trabajo; el código es el mismo del tag | El tag `babcf0b` |
| 4 | En GitHub, la ejecución del PR 15 falló en 2 pruebas e2e (TC-912, TC-910) por tiempo de espera y pasó en `main` y en el tag | Prueba inestable en el servidor de integración, sin causa confirmada | Pasan 41 de 41 en la verificación local del 2026-12-30 |
| 5 | El tag `v2.0.0` se movió una vez (SC-020) | Se corrigió la integración continua después de crearlo | Está registrado; `v2.1.2` no se movió |
| 6 | La guía de defensa (`guia-defensa.md`) estuvo escrita para `v2.0.0` | Se congeló unos días mientras el informe seguía cambiando | Resuelta el 2026-12-30 (SC-064): la guía ya apunta a `v2.1.2` y a las secciones 18.5 y 18.6 |

### 18.6 Cumplimiento del documento «Proyecto Final», punto por punto

Contraste con el documento del curso. Escala: **Cumple**, **Cumple con límites** (hay evidencia y una limitación declarada), **Parcial** (falta una parte exigida) y **No cumple**. «Dónde» indica el artefacto o la sección de este informe que lo sostiene.

| Punto del curso | Exigencia | Estado | Dónde y límite |
|---|---|---|---|
| Fase 1 | Matrices Activo-Amenaza-Riesgo-Control y Etapa-Riesgo-Práctica | **Cumple** | Sección 5; `docs/02-seguridad/matriz-riesgos.md` (11 activos, 20 riesgos, 3 con control parcial) |
| Fase 2 | MTTF, MTTR, MTBF, disponibilidad y diagnóstico | **Cumple con límites** | Sección 6; datos simulados; M-02 inconcluso, M-03 y M-04 no cumplen |
| Fase 3 | Cleanroom del módulo crítico y comparación | **Cumple con límites** | Sección 7; certifica el dominio con un modelo de uso supuesto, sin la MFA |
| Fase 4 | Al menos tres requisitos críticos formalizados | **Cumple** | Sección 8; 6 críticos y REQ-C01 (7 requisitos); RF-01, RF-02, RF-10 y RN-08 sin formalizar, declarado |
| Fase 5 | Modelo formal, verificación y contraejemplos | **Cumple con límites** | Sección 9; verificación acotada; contraejemplos L-1, H-04 y sin vigilante documentados |
| Fase 6 | Plan de GC, inventario de CI y líneas base | **Cumple** | Sección 10; 43 elementos, manifiestos de 5 líneas base (18.5.1) |
| Fase 7 | Repositorio, ramas, tags, conflicto controlado, historial | **Cumple con límites** | Sección 11; el conflicto es un escenario ilustrativo reproducible, no historia real |
| Fase 8 | Cambio de emergencia con nueva línea base | **Cumple con límites** | Sección 15; RFC-001 (MFA), `v2.0.0`; no se demostró que la MFA no degrade la disponibilidad porque M-01 no tiene 30 días |
| Fase 9 | Catálogo de métricas con fórmula, unidad, fuente, umbral e interpretación | **Cumple** | Sección 13; 15 métricas, 10 cumplen, 3 no cumplen y 2 sin dato real |
| Fase 10 | Matriz de 10 columnas y dictamen | **Cumple** | Sección 14 y 16; 45 filas, 12 huecos declarados, 0 contradicciones |
| Sección 6 | Incidente de requisito contradictorio | **Cumple** | Sección 15; `docs/05-modelo-formal/incidente-req-c02.md`, sustentado con el modelo |
| Sección 7 | Cambio de emergencia (cadena completa) | **Cumple con límites** | Sección 15; `docs/08-cambio-emergencia/rfc-001-mfa.md` |
| Sección 8 | Matriz obligatoria | **Cumple** | `docs/10-matriz/matriz-maestra.md` y `.csv`; 18.5.2 |
| Sección 9 | 16 entregables | **Cumple** | 18.1; la defensa es oral y su guía (`guia-defensa.md`) está al día con este informe (SC-064) |
| Sección 10 | Estructura del informe de 18 puntos | **Cumple** | Este documento |
| Sección 12 | Reglas de validez (métricas con fuente, capturas contextualizadas, reconstruir líneas base) | **Cumple con límites** | Capturas con índice por versión en `docs/evidencias/e2e*/<versión>/indice.jsonl`; versión de cada evidencia en 16.6; las pruebas con base real son posteriores a `v2.0.0` |
| 14.1 | Web funcional | **Cumple** | `apps/web`; 41 e2e en Chromium, Firefox y móvil emulado |
| 14.1 | Móvil funcional y datos compartidos con la web | **Cumple con límites** | APK 2.1.0 firmado; maniobra pedida en el teléfono y ejecutada desde la web (2026-12-26); un teléfono físico y tres emuladores |
| 14.1 | Arquitectura documentada, base de datos, repositorio | **Cumple** | `docs/00-arquitectura/arquitectura.md`, `modelo-datos.md`, repositorio Git |
| 14.2 | RF-01 a RF-12 | **Cumple** | `docs/01-requisitos/catalogo-requisitos.md`; pruebas por requisito en la matriz maestra |
| 14.2 | RF-13 Notificaciones | **Parcial** | Las alertas se publican y se ven en la consola; el push a ciudadanos (FCM) y el aviso fuera del tablero no existen (16.5) |
| 14.2 | RF-14 Integración | **Cumple** | Pronóstico Open-Meteo con tiempo límite, circuito abierto y caché; TC-1030 a TC-1033 y otras (riesgo R-17) |
| 14.3 | RNF-01, RNF-02, RNF-03, RNF-10, RNF-11, RNF-12 | **Cumple** | Secciones 5, 6 y 14; recuperación M-09 de 2.795 s y vigilante RN-14 |
| 14.3 | RNF-04 Disponibilidad | **No cumple** (medición parcial) | Objetivo de 99.5 % definido; medición de 22.5 h al 100 %, sin los 30 días (`docs/evidencias/disponibilidad/`) |
| 14.3 | RNF-05 Confiabilidad | **Cumple con límites** | Datos simulados (sección 6) |
| 14.3 | RNF-06 Rendimiento | **Cumple con límites** | Semáforo público p95 de 66.8 ms con caché; la API sola de 363 a 543 ms a 200 usuarios; ingesta firmada solo hasta 5 remitentes (16.3) |
| 14.3 | RNF-07 Usabilidad | **Cumple con límites** | Piloto SUS de 11 estudiantes con media 80.0 e intervalo de 70.4 a 89.6; sin operadores y sin cronometrar la maniobra de 4 pasos |
| 14.3 | RNF-08 Compatibilidad web | **Cumple** | Chromium y Firefox, de 360 a 1920 px; accesibilidad axe sin violaciones |
| 14.3 | RNF-09 Compatibilidad móvil | **Cumple con límites** | Android 16 físico y emuladores Android 14, Android 10 (con WebView 113) y API 37; sin más marcas físicas |
| 14.3 | RNF-13 Evidencia vinculada a la versión | **Cumple con límites** | 16.6 y 18.5; parte de la evidencia formal es de `v1.0.0` y `v2.0.0` y se declara |
| 14.4 | Arquitectura, capas, API, modelo de datos con restricciones | **Cumple** | `arquitectura.md`, `modelo-datos.md`, `pnpm arch:check` |
| 14.4 | Secretos fuera del repositorio, logging, ambientes, instalación reproducible, versión identificable | **Cumple con límites** | `.env` fuera del repositorio con revisión de secretos (SC-032); clave de demostración pública a propósito (R-14); `docs/GUIA-INSTALACION.md`; tag `v2.1.2` |
| 14.5 | Autenticación, autorización y servicios documentados en el móvil | **Cumple** | Misma API y mismos permisos que la web; `docs/10-movil/` |
| 14.5 | Dos procesos funcionales relevantes | **Cumple con límites** | La app monta la consola completa (maniobra, alertas, semáforo); 4 e2e móvil y la prueba en teléfono real |
| 14.5 | Errores de conectividad y respuestas inválidas | **Cumple con límites** | Cola sin conexión y manejo de falta de red con pruebas unitarias (TC-960 a TC-967); sin prueba en teléfono con la red cortada |
| 14.5 | Capacidades móviles justificadas | **Parcial** | Justificadas en `docs/10-movil/plan-app-movil.md`; GPS, cámara y push existen como puertos con adaptadores simulados, sin adaptador nativo |
| 14.5 | Pruebas en dispositivos declarados | **Cumple con límites** | `docs/evidencias/apk/v2.1.0/` y `docs/10-movil/prueba-telefono-real.md` |
| 14.6 | Seguridad exigible | **Cumple con límites** | Argon2id, autorización en el servidor, validación con Zod, JWT de 15 min, auditoría; ZAP pasivo y activo; sin prueba de penetración manual; riesgos residuales en 16.4 |
| 15.7 | Pruebas unitarias, de integración, de sistema, de aceptación, de seguridad, de carga, de recuperación, de regresión, web y móvil | **Cumple con límites** | 14.3 y 16.3; integración sin reportes ni la API HTTP completa; carga con generador y servidor en el mismo equipo |
| 14.8 | Git, ramas, commits, tags, CI, línea base antes y después del cambio, solicitudes de cambio | **Cumple** | Secciones 10 a 12; `v1.0.0` antes y `v2.0.0` después del cambio; 61 solicitudes |
| 14.9 | Catálogo, criterios de aceptación, arquitectura, riesgos, especificación, modelo, métricas, pruebas, matriz | **Cumple** | 18.1 |
| 14.9 | Manual técnico de instalación y ejecución | **Cumple** | `docs/GUIA-INSTALACION.md` y `docs/GUIA-ENTREGA.md` |
| 14.9 | **Guía breve de uso** | **Cumple** | `docs/GUIA-USO.md` (SC-063): ingreso, roles, pantallas, MFA, maniobra, alertas, emergencia, teléfono y problemas frecuentes |
| 14.9 | Limitaciones, incumplimientos y riesgos residuales | **Cumple** | Secciones 2, 16.2, 16.3 y 16.4 |

**Lectura:** los 16 entregables de la sección 9 y los documentos de 14.9 existen. Los incumplimientos de la tabla (RNF-04, RF-13 y las capacidades móviles nativas; RNF-07 cumple en un piloto sin operadores) dependen de la operación real (nube, personas, equipos) y se declaran con su evidencia parcial; el curso exige declararlos, no ocultarlos. Los puntos «con límites» tienen su límite en la sección indicada.
