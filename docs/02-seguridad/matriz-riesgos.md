# Ingeniería de seguridad — matrices de riesgo (Fase 1, RNF-01)

Elemento de configuración: **CI-SEG-01** · Estado: borrador para LB-1 · Versión analizada: `develop` @ `18717b1`.
Responde a: sec. 5 Fase 1, RNF-01, RNF-02, RNF-03, 14.6 y la matriz de riesgos de 14.9 del documento del curso.

Regla de lectura: un control con «Sí» tiene prueba o archivo citado; un control con «No» se declara tal cual y
pasa a la sección 7. Un control implementado no equivale a riesgo cero (14.6): cada riesgo tiene su nivel residual.

## 1. Método

| Elemento | Definición |
|---|---|
| Probabilidad (P) | 1 rara · 2 poco probable · 3 posible · 4 probable · 5 casi segura, en un servicio expuesto a internet con usuarios internos y ciudadanos anónimos |
| Impacto (Imp) | 1 menor · 2 moderado · 3 serio · 4 grave · 5 pérdida de vidas o daño físico (una compuerta mal abierta inunda zonas aguas abajo) |
| Nivel | P × Imp: **Crítico** ≥ 15 · **Alto** 10–14 · **Medio** 5–9 · **Bajo** ≤ 4 |
| Residual | Nivel recalculado con los controles implementados; no se baja un nivel sin evidencia |
| Orden de prioridad | Primero impacto 5 (seguridad de las personas), después nivel, después coste del control |

## 2. Activos críticos

| ID | Activo | Descripción | C | Int | D | Justificación |
|---|---|---|:-:|:-:|:-:|---|
| A-01 | Órdenes de maniobra de compuertas | Solicitud → simulación → autorización → ejecución (RF-06) | 3 | **5** | **5** | Una orden falsa o alterada abre una compuerta; una orden perdida impide aliviar una crecida |
| A-02 | Estado y posición de las compuertas | `compuertas.apertura_pct`, estado, versión (bloqueo optimista) | 2 | **5** | **5** | Es lo que el actuador ejecuta y lo que el operador cree que pasa |
| A-03 | Lecturas hidrológicas y semáforo | Niveles de sensores y alerta pública | 1 | **5** | 4 | Un semáforo verde falso retrasa la evacuación; uno rojo falso genera desconfianza |
| A-04 | Registro de auditoría | `audit_logs` con cadena de hashes (RF-10) | 3 | **5** | 4 | Es la evidencia de quién hizo qué; sin integridad no hay responsabilidad |
| A-05 | Credenciales y sesiones | Contraseñas (Argon2id), JWT, refresh rotativo, claves HMAC de equipos | **5** | 5 | 3 | Quien las obtiene actúa con los permisos de otro |
| A-06 | Datos personales de ciudadanos | Correo, suscripción y ubicación (RNF-02) | **5** | 3 | 2 | Datos personales; solo INGENIERO/ADMIN |
| A-07 | Equipos de campo y su clave | Sensores y actuador (RF-15) | 4 | **5** | 4 | Un equipo suplantado inyecta lecturas o recibe órdenes |
| A-08 | Base de datos y respaldos | PostgreSQL/PostGIS y `backups/` | 4 | 5 | **5** | Contiene todos los demás activos |
| A-09 | Código, dependencias y pipeline | Repositorio, paquetes, CI, imágenes Docker | 3 | 5 | 3 | Un componente comprometido ejecuta código con los privilegios del servicio |
| A-10 | Disponibilidad del servicio | API, nginx, túnel público | 1 | 3 | **5** | El semáforo público y la consola se usan justo cuando hay emergencia |
| A-11 | Integración externa (pronóstico) | Open-Meteo (RF-14) | 1 | 3 | 2 | Dato complementario; su caída no debe frenar la operación |

C = confidencialidad, Int = integridad, D = disponibilidad (1–5, según los requisitos RNF-02, RNF-03, RNF-04).

## 3. Matriz 1 — Activo → Amenaza → Vulnerabilidad → Riesgo → Control → Evidencia

Columna «Control implementado»: **Sí**, **Parcial** o **No**.

| ID | Activo | Amenaza | Vulnerabilidad | Riesgo | P×Imp | Nivel | Control | Control implementado | Evidencia |
|---|---|---|---|---|:-:|---|---|:-:|---|
| R-01 | A-01, A-02 | Apertura de compuerta por encima de lo seguro sin evacuación | Una sola persona o un dato desactualizado podría autorizar | Inundación aguas abajo | 3×5 | **Crítico** | RN-02: > 40 % exige evacuación confirmada, verificada al solicitar, autorizar y ejecutar (anti-TOCTOU) | Sí | TC-011, 012, 013, 023, 031, 110, 112, 910; `LimiteAperturaPolicy`; prueba de sistema 8 (`docs/evidencias/sistema-completo/v0.1.0.md`) |
| R-02 | A-01 | Orden autorizada por quien la solicitó (fraude o error) | Falta de segregación | Orden sin control cruzado | 3×5 | **Crítico** | RN-06 segregación; RN-05 simulación vigente < 15 min; RN-04 paso máximo de 20 puntos | Sí | TC-113, 021, 022, 014, 040; prueba de sistema 9 |
| R-03 | A-01, A-02 | Actuador no responde o ejecuta otra apertura | Falla del canal remoto o del equipo | Compuerta en estado desconocido | 3×5 | **Crítico** | RN-14: sin ACK en 30 s → `REQUIERE_MANUAL`; un ACK con apertura distinta no se acepta; apertura manual confirmada; no se cancela en ejecución | Sí | TC-032, 033, 055, 120, 121, 122, 912 |
| R-04 | A-05 | Fuerza bruta o relleno de credenciales | Login expuesto a internet | Toma de cuenta | 4×4 | **Crítico** | RN-11: 5 fallos bloquean 15 min; límite de 10 intentos/min por IP; contraseñas de 12+ caracteres; Argon2id; mismo error para correo y clave inválidos | Sí | TC-300, 301, 302, 312, 904, 311, 064; `@Throttle` en `auth.controller.ts`; prueba de sistema 2 |
| R-05 | A-05 | Robo de sesión (XSS, token filtrado, reutilización) | Tokens accesibles a scripts o sin rotación | Suplantación de un usuario | 3×4 | Alto | JWT corto de 15 min; refresh rotativo en cookie httpOnly + Secure + SameSite=Strict; reutilizar un refresh viejo corta todas las sesiones; cambiar el rol invalida sesiones; en móvil, almacén seguro | Sí | TC-313, 304, 975, 978, 995, 996; `auth.controller.ts` |
| R-06 | A-01, A-05 | Escalada de privilegios (usar una función sin permiso) | Verificar solo en la interfaz | Operador ejecuta funciones de ingeniero | 3×5 | **Crítico** | Permisos por rol verificados en el caso de uso, no solo en el guard ni en la interfaz; nadie cambia su propio rol | Sí | TC-116, 040, 303, 903, 1013, 1022, 1023 |
| R-07 | A-04 | Alterar o borrar el rastro de auditoría | Registros editables en la BD | Pérdida de responsabilidad | 2×5 | Alto | Cadena de hashes SHA-256 y verificación expuesta; cada transición se audita en la misma transacción (RN-08) | Sí | TC-200..203, 100; prueba de sistema 6 y 7 (`integra: true`, 18 registros) |
| R-08 | A-07 | Suplantar un equipo de campo o repetir una lectura | Clave compartida o mensajes reutilizables | Lecturas falsas que cambian el semáforo | 3×5 | **Crítico** | HMAC con clave propia por equipo (derivada por versión); nonce de un solo uso en ventana; equipo revocado no envía; rotación; solo sus canales | Sí | TC-1008, 1009, 1010, 1012, 1015, 1016, 1017, 1018, 1020 |
| R-09 | A-03 | Lectura errónea o manipulada decide el semáforo | Sensor defectuoso o valor fuera de rango | Semáforo falso | 3×5 | **Crítico** | RN-09 descarte/sospecha por rango y salto; RN-07 sensor en falla no cuenta; criterio conservador; sin datos nunca es verde (ADR-05) | Sí | TC-400, 411, 412, 413, 999 |
| R-10 | A-02, A-08 | Modificaciones concurrentes o datos inválidos | Estados inconsistentes | Compuerta con apertura imposible | 3×4 | Alto | Restricciones en BD (`CHECK` 0–100 en compuertas y maniobras, índice único parcial de una maniobra activa por compuerta, `token_version`); bloqueo optimista; Zod en todas las entradas | Sí | TC-001, 062, 114, 054; `01_estructura.sql` (`chk_compuerta_apertura`, `chk_maniobra_apertura_*`) |
| R-11 | A-06 | Acceso indebido a datos de ciudadanos | Datos visibles por rol equivocado | Fuga de datos personales | 3×3 | Medio | Visibles solo para INGENIERO/ADMIN; el ciudadano no ve la lista; la clave de equipo derivada no se expone | Sí | TC-1013, 1020; matriz de permisos en `packages/contracts` |
| R-12 | A-05, A-08 | Fuga de información por errores o trazas | Mensajes con detalles internos | Ayuda a un atacante | 3×3 | Medio | Filtro global `{codigo, mensaje, traceId}`; todo código existe en el catálogo; ningún mensaje público filtra detalles técnicos; `helmet` | Sí | TC-060, 061; `main.ts` |
| R-13 | A-09 | Dependencia vulnerable o de origen dudoso | Cadena de suministro | Ejecución de código ajeno | 3×4 | Alto | `pnpm audit:prod` en CI (falla con severidad alta o crítica; 0 vulnerabilidades y 0 excepciones desde SC-034, TC-1233 y TC-1248); `ws`, `effect` y `deepmerge-ts` fijados con `pnpm.overrides`; Zod 4; escaneo de secretos (gitleaks); `--ignore-scripts`; Prisma con versión fija; contenedores sin root | Sí | TC-1070, 1071, 1072, 1081, 1083, 1084; `.github/workflows/ci.yml` |
| R-14 | A-09 | Secreto publicado en el repositorio | `.env` versionado | Compromiso de claves | 3×4 | Alto | Solo `.env.example`; `.env` ignorado; escaneo de secretos; la clave de demo es pública a propósito y está marcada | Parcial | CI «Escaneo de secretos»; `git ls-files` solo lista `apps/api/.env.example` |
| R-15 | A-10 | Saturación o denegación de servicio | Endpoints públicos (semáforo) e ingesta | Servicio no disponible durante la emergencia | 4×4 | **Crítico** | Límite de tasa global y por ruta; la IP real se toma con saltos de proxy de confianza (no se puede falsificar); caché de 3 s del estado de embalses | Parcial | TC-1059..1061, 1066..1069, 1062..1065; medición `pnpm carga`: 0 % de errores con 200 VU |
| R-16 | A-08, A-10 | Pérdida de la base de datos o caída tras reinicio | Servicio de BD sin reinicio ni respaldo | Pérdida de datos y de servicio | 3×5 | **Crítico** | `restart: unless-stopped` en BD, API y nginx; healthcheck; nginx re-resuelve la API; respaldos `pg_dump` con restauración verificada | Sí | TC-1074..1080; `docs/respaldo-bd.md`; respaldo real restaurado: 20/20 tablas |
| R-17 | A-11 | Servicio externo lento o caído | Dependencia de Open-Meteo | Bloqueo de la consulta | 4×2 | Medio | Timeout, circuit breaker (3 fallos → 60 s), caché con último valor marcado `CACHE` | Sí | TC-1030..1037 |
| R-18 | A-05, A-01 | Operación crítica con credencial robada | Solo un factor de autenticación | Un robo de contraseña basta para operar | 2×5 | Alto | **MFA** TOTP para operaciones críticas (RFC-001): solicitar, autorizar y ejecutar maniobras y declarar emergencias exigen un código verificado en los últimos 10 min; secreto cifrado (AES-256-GCM); un código no se reutiliza; 5 fallos bloquean 15 min | Sí | TC-1168 a 1192; `05_mfa.sql`; `docs/CONTEXTO.md` |
| R-19 | A-01, A-02 | Emergencia estructural que exige abrir más de 40 % sin evacuar | RN-02 no permite excepción | Dilema: cumplir la regla o proteger la presa | 2×5 | Alto | Apertura de emergencia al 80 % (REQ-C02): emergencia declarada por INGENIERO o ADMIN con justificación y caducidad de 60 min; tope de 80 %; se mantienen RN-05 y RN-06; la regla se verifica en solicitar, autorizar y ejecutar | Sí | TC-1142 a 1167; modelo TLA+ y análisis en `docs/05-modelo-formal/incidente-req-c02.md`; `04_emergencia.sql` |
| R-20 | A-10, A-05 | Interceptación en tránsito | HTTP sin cifrar entre el cliente y el servidor | Robo de tokens | 3×4 | Alto | HTTPS en el túnel público; cookie `Secure` fuera de desarrollo | Parcial | Depende del túnel (Tailscale Funnel/Cloudflare). El APK de depuración permite tráfico HTTP (aviso SonarCloud `xml:S5332`) |

### 3.1 Vínculo riesgo → requisitos

Para que la matriz maestra (`docs/10-matriz/`) enlace cada requisito con sus riesgos sin adivinar por texto, cada riesgo declara aquí los requisitos que protege o que lo controlan. Un requisito puede estar en varios riesgos.

| Riesgo | Requisitos relacionados |
|---|---|
| R-01 | REQ-C01, RN-02, RF-06 |
| R-02 | RN-04, RN-05, RN-06, RF-06 |
| R-03 | RN-14, RNF-12, RF-06 |
| R-04 | RF-01, RN-11 |
| R-05 | RF-01 |
| R-06 | RF-02, RN-12 |
| R-07 | RF-10, RN-08, RNF-03 |
| R-08 | RF-15 |
| R-09 | RN-07, RN-09 |
| R-10 | RN-01, RN-03, RNF-03, RF-08 |
| R-11 | RNF-02 |
| R-12 | RF-09 |
| R-13 | RNF-01 |
| R-14 | RNF-01 |
| R-15 | RNF-06, RNF-04 |
| R-16 | RNF-04, RNF-12 |
| R-17 | RF-14 |
| R-18 | RF-01, RF-02, RFC-001 |
| R-19 | REQ-C02, RN-02 |
| R-20 | RNF-01 |

## 4. Prioridad y suficiencia (justificación técnica)

**Por qué estos riesgos van primero.** El criterio es la seguridad de las personas: los riesgos con impacto 5 sobre A-01/A-02/A-03
(R-01, R-02, R-03, R-06, R-08, R-09) están por encima de los de confidencialidad, aunque la probabilidad sea menor. Un dato personal filtrado se repara;
una compuerta abierta sin evacuación, no.

**Suficiencia por cada riesgo crítico**

| Riesgo | Por qué el control basta (y dónde deja de bastar) |
|---|---|
| R-01 | La regla se aplica **tres veces** (solicitar, autorizar, ejecutar), así que un cambio de la evacuación entre pasos no la salta (TC-023, 031, 112). No cubre una decisión humana equivocada al confirmar la evacuación: la confirma una persona (RN-10). |
| R-02 | Dos personas distintas más una simulación reciente. No impide que dos ingenieros se pongan de acuerdo (colusión): queda auditado, no impedido. |
| R-03 | Es detectivo y correctivo: el sistema detecta la falta de ACK y pasa a manual; no puede forzar al actuador. Depende de que haya un operador de campo. |
| R-04 | Combina bloqueo de cuenta, límite por IP y hash lento. No cubre un atacante con la clave correcta (R-18). |
| R-06 | Se prueba en el caso de uso, no solo en el borde (TC-116): una ruta olvidada en el guard no abre la función. |
| R-08 | Un nonce de un solo uso y una clave por equipo limitan el daño de la fuga de un equipo. La clave maestra de derivación sigue siendo un secreto del servidor. |
| R-09 | Es conservador: ante duda, nunca verde. Puede generar falsos amarillos, que es el error aceptable. |
| R-15 | Mitiga, no elimina: sin una red de entrega, un ataque volumétrico superaría una sola PC. |
| R-16 | Hay respaldo restaurable y reinicio automático. El respaldo es manual o programado en la misma máquina: no protege contra la pérdida del equipo (ver §7). |

## 5. Matriz 2 — Etapa → Riesgo → Práctica → Evidencia

| Etapa | Riesgo (ID) | Práctica de seguridad | Evidencia |
|---|---|---|---|
| Requisitos | R-01..R-03, R-06 | Reglas de negocio RN-01..RN-14 con criterios de aceptación Given/When/Then y requisitos críticos marcados | `docs/01-requisitos/catalogo-requisitos.md` §3–§4 |
| Diseño | R-06, R-10, R-12 | Arquitectura hexagonal: las reglas viven en el dominio y la web no las replica; contratos compartidos; decisiones ADR-01..ADR-09 | `docs/00-arquitectura/arquitectura.md`; `pnpm arch:check` (4 árboles, 0 violaciones) |
| Implementación | R-04..R-12 | Argon2id, JWT corto + refresh rotativo, HMAC con nonce, cadena de hashes, validación Zod, `helmet`, CORS por origen, filtro global de errores | Código y pruebas citadas en la matriz 1 |
| Implementación | R-13, R-14 | `--ignore-scripts`, Prisma con versión fija, `ws` fijado, sin secretos | TC-1070..1072, 1083, 1084 |
| Pruebas | R-01..R-09 | Pruebas con ID de requisito en el nombre; matriz de trazabilidad que falla si un requisito crítico no tiene prueba; cobertura ≥ 85 % | `pnpm trace:matrix --strict`; `pnpm cobertura` (92,4 %) |
| Pruebas | R-13 | Auditoría de dependencias de producción y escaneo de secretos en cada ejecución del CI | `.github/workflows/ci.yml` |
| Pruebas | R-15 | Prueba de carga y de tasa | `pnpm carga`; TC-1059..1069 |
| Pruebas | R-04..R-06 | **Prueba dinámica de seguridad (ZAP) y de inyección sistemática** | **No hecha** (§7) |
| Despliegue | R-13, R-16, R-20 | Contenedores sin root, imagen web sin privilegios, reinicio automático, healthcheck, túnel con HTTPS | TC-1078, 1079, 1081, 1082; `infra/compose.servidor.yml` |
| Despliegue | R-14 | Variables por entorno validadas al arrancar; `.env.example` sin valores reales | `apps/api/.env.example` |
| Mantenimiento | R-16 | Respaldo con restauración verificada, monitor de disponibilidad | `pnpm respaldo:verificar`; `pnpm disponibilidad`; `docs/respaldo-bd.md` |
| Mantenimiento | R-07 | Verificación de integridad de la auditoría disponible para el ingeniero | `GET /api/v1/auditoria/verificacion` (prueba de sistema 7) |
| Cambio | R-18, R-19 | Solicitud de cambio con análisis de impacto sobre riesgos y controles antes de aprobar | `.github/ISSUE_TEMPLATE/rfc.md` (la tabla «Riesgos» y «Controles») |

## 6. Riesgos residuales (con los controles implementados)

| Riesgo | Nivel inicial | Residual | Por qué no baja más |
|---|---|---|---|
| R-01 | Crítico | Medio | Depende de la confirmación humana de la evacuación |
| R-02 | Crítico | Medio | La colusión entre dos ingenieros se audita, no se impide |
| R-03 | Crítico | Medio | Si no hay operador de campo disponible, la compuerta queda en espera |
| R-04 | Crítico | Medio | Un atacante con la contraseña correcta supera el bloqueo (la MFA protege solo las operaciones críticas) |
| R-06 | Crítico | Bajo | Verificado en el caso de uso y en la interfaz |
| R-08 | Crítico | Medio | La clave maestra de derivación es un secreto del servidor |
| R-09 | Crítico | Medio | Un fallo simultáneo de varios sensores produce amarillo permanente |
| R-15 | Crítico | Alto | Servicio en una sola PC, sin red de entrega ni balanceo |
| R-16 | Crítico | Medio | El respaldo vive en la misma máquina |
| R-18 | Alto | Medio | Quien roba la contraseña y el teléfono sigue pudiendo operar; la MFA no cubre las lecturas ni protege si el servidor está comprometido |
| R-19 | Alto | Medio | La excepción solo se verificó con el modelo y con pruebas de dominio, no con personas |
| R-20 | Alto | Medio | HTTPS depende del túnel; el APK de depuración acepta HTTP |

## 7. Brechas y límites declarados

1. **MFA (R-18)** y **apertura de emergencia (R-19)** se implementaron después de LB-1 (RFC-001 y REQ-C02, línea base LB-2). Límites de la MFA: no hay QR (se ingresa el secreto como texto), el modo demo no tiene MFA real y no se probó con una aplicación autenticadora en un teléfono.
2. **Prueba dinámica de seguridad (ZAP, inyección y autorización sistemáticas)** no se ejecutó; las pruebas de seguridad actuales son unitarias, de dependencias y de configuración.
3. **Sin CSP estricta** en la web (requiere inventariar los orígenes del mapa). Cabeceras `Permissions-Policy` y `X-Frame-Options` en nginx no aplicadas.
4. **Respaldos en la misma máquina**: no hay copia fuera del equipo.
5. **Clave de demo pública** en `scripts/servidor.mjs` (para el modo demostración, marcada así por SonarCloud `S2068`): no debe existir en un despliegue real.
6. **Servicio en una sola PC** (R-15): la disponibilidad real depende de ella.
7. **Android**: el APK de depuración permite tráfico HTTP y copias de seguridad (SonarCloud `xml:S5332` y `xml:S6358`); el APK final debe desactivarlos.
