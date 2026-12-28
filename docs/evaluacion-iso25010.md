# Evaluación de calidad del producto — ISO/IEC 25010:2023

Fecha: 2026-12-24 · Alcance: `develop` (API, consola web, app móvil, simulador, infraestructura Docker) · Evaluador: revisión de ingeniería
asistida (código, pruebas y mediciones ejecutadas; no es una auditoría externa).

Escala: **1** crítico · **2** deficiente · **3** aceptable · **4** bueno · **5** sobresaliente.
La nota es un juicio del evaluador sobre la evidencia citada; no una métrica automática.

## 1. Resumen (estado al 2026-12-27)

> Las secciones 2 y 3 conservan la evaluación original del 2026-12-24 con sus notas de actualización. Esta tabla es la vigente; la columna «Origen» dice de dónde sale cada afirmación. Notas del evaluador, no métricas automáticas.

| Característica (ISO 25010:2023) | Nota 12-24 | Nota hoy | Lo mejor | Lo que más pesa en contra | Origen |
|---|:--:|:--:|---|---|---|
| Adecuación funcional | 4 | 4 | 45 requisitos en la matriz, 0 huecos sin declarar; REQ-C02 y MFA implementados; reglas RN en el dominio | 12 huecos declarados; reportes ciudadanos, cola sin conexión y push siguen pendientes según el plan móvil | `pnpm matriz:maestra`; `docs/CONTEXTO.md` |
| Eficiencia de desempeño | 3 | 4 | p95 del semáforo de 66,8 ms con 200 usuarios (meta 300); gzip baja los paquetes 66 a 71 %; bundle inicial de la web de 890 kB bajo el presupuesto de 900 kB | Ingesta firmada: cumple p95 < 200 ms hasta 5 remitentes simultáneos y no con 10 o más (225 a 1050 ms), con una carga real de menos de 1 petición por segundo; una escritura tarda unos 45 ms sin competencia; generador y servidor en el mismo equipo | SC-027, SC-031; `metricas-post-rnf-06.json` |
| Compatibilidad | 4 | 4 | Contrato único (Zod) web, móvil y API; Chromium, Firefox, Pixel 7 emulado y un teléfono real con Android 16 | Un solo modelo real; sin iOS ni Safari | `docs/10-movil/prueba-telefono-real.md` |
| Capacidad de interacción | 3 | 3,5 | Asistentes guiados; axe: 0 violaciones WCAG 2.1 A y AA en 8 pantallas y 2 navegadores | SUS sin medir; axe cubre solo una parte; sin lector de pantalla | `docs/evidencias/accesibilidad/develop-20261227/`; TC-1235 a TC-1237 |
| Fiabilidad | 3 | 3 | Reintentos, circuit breaker, apertura manual (RN-14), segundo sensor de nivel (99,996 % simulado), respaldos con verificación | 30 días de disponibilidad sin datos (la medición de 4 horas es inválida); un solo equipo; datos de fallos simulados | SC-029; `informe-final.md`, 16.3 |
| Seguridad | 3,5 | 3,5 | HMAC por equipo, JWT, MFA, auditoría encadenada, cabeceras y CSP, ZAP pasivo sin alertas altas de nginx, ZAP activo y autenticado de la API (0 advertencias tras corregir 3 consultas que daban 500), `pnpm audit` con 0 vulnerabilidades y puerta en severidad alta | Sin prueba de penetración manual; el ZAP activo no cubrió la web ni la firma de dispositivos; clave demo pública; APK de depuración acepta HTTP | `docs/02-seguridad/dependencias-vulnerables.md`; `docs/02-seguridad/zap/` |
| Mantenibilidad | 3,5 | 4 | Hexagonal verificada, 0 `any`, ESLint, cobertura de dominio y aplicación de 91,76 % en ramas, 30 pruebas con PostgreSQL real, umbral de cobertura en la app móvil, ADR-01 a ADR-14 | e2e contra la API real (4 pruebas, TC-1238 a TC-1241) pasan en local pero el trabajo de CI no se ha ejecutado en GitHub; la cobertura de la consola compartida (web) no se puede medir con Angular (reporta 0 de 0 porque vive fuera de la carpeta de la web) | `pnpm verificar:rapido`; `ci.yml` |
| Flexibilidad (portabilidad) | 3,5 | 3,5 | Docker, configuración validada, modo demo sin BD | Cuenta de AWS bloqueada: sin infraestructura como código para la nube; URL pública es un túnel temporal | `docs/GUIA-INSTALACION.md` |
| Seguridad funcional (safety) | 4 | 4 | Dos ingenieros, simulación previa, límites 40 % y 20 puntos, apertura de emergencia con tope, prueba de sistema de L-1, alerta de H-04 | L-1 sigue como riesgo aceptado; M-03 en 10,8 % sobre la meta; sin hardware real | SC-025, SC-030; `informe-final.md`, 16.5 |

## 2. Evidencia por característica

### 2.1 Adecuación funcional (4)
- `pnpm trace:matrix`: 44 requisitos, **0 huecos**; REQ-C02 figura como DIFERIDO por decisión documentada.
- Reglas RN-01…RN-14 en el dominio (`apps/api/src/modules/*/domain`); la consola no las replica.
- Pendiente: M3 reportes ciudadanos, M4 operador con cola sin conexión, M5 push (plan móvil §6).

### 2.2 Eficiencia de desempeño (3)
- Antes: el semáforo respondía 429 al 99 % y p50 de 13 s con 200 VU. Ahora: 0 % de errores, 600–1000 req/s.
- p95 con 200 VU: 307–481 ms el 2026-12-24 (meta RNF-06: 300 ms); la API sola atiende unas 800 a 1 250 peticiones por segundo (un solo proceso de Node). Desde SC-027 nginx guarda 3 s la respuesta del semáforo: **p95 de 65 a 67 ms con 200 VU, 4 000 req/s, 0 % de errores** con los límites de producción; con 50 VU, 20 ms. Medido con generador y servidor en la misma máquina; la ingesta firmada no se volvió a medir.
- nginx sirve la web sin compresión (`gzip` ausente): más bytes en móvil.

### 2.3 Compatibilidad (4)
- Un solo contrato (`packages/contracts`) lo usan API, web y móvil; e2e en Chromium, Firefox y Pixel 7 (35 + 4 pruebas).
- Sin pruebas en Safari/iOS (la app móvil es solo Android).

### 2.4 Capacidad de interacción (3)
- Asistentes de pasos (maniobra de 4 pasos < 90 s, TC-913; conexión de equipos de 4 pasos).
- Accesibilidad declarada (ARIA, `aria-current`, roles) pero **no verificada automáticamente**.
- SUS ≥ 70 pendiente (necesita personas).

### 2.5 Fiabilidad (3)
- Circuit breaker, caché y timeout del pronóstico (TC-1030…1037); RN-14 apertura manual si el actuador no responde.
- `infra/compose.servidor.yml`: `restart: unless-stopped` en API, simulador y nginx, **pero no en `db`**. Tras reiniciar Docker la BD quedó detenida y la API devolvió 502 hasta arrancarla a mano.
- La API no tiene `healthcheck` en Docker; no hay copias de seguridad (`pg_dump`) ni restauración probada.
- Disponibilidad (RNF-04) medida solo con herramienta; faltan 30 días de datos.
- **Actualización:** los tres primeros hallazgos de esta sección ya están corregidos (ver el plan, fila 4).

### 2.6 Seguridad (3,5)
Bien:
- Dispositivos: HMAC-SHA256 con clave derivada por equipo, ventana de 60 s y nonce (RN-D1…D4).
- Usuarios: bloqueo tras 5 fallos (RN-11), refresh en cookie httpOnly/Secure/SameSite=Strict, límite de 10 intentos/min en login.
- Auditoría encadenada, gitleaks en CI, contenedor `USER node`, configuración validada al arrancar.
- IP real tras proxy (`TRUST_PROXY_SALTOS`), límites de tasa por ruta.

Hallazgos:
- `pnpm audit --prod`: **4 altas** → `zod` 3.25.76 (memoria con colecciones grandes; mitigado por `.max(500)`/`.max(12)` y `client_max_body_size 1m`), `effect` y `deepmerge-ts` (solo CLI de Prisma, no se ejecutan en runtime), `ws` (vía `socket.io-client`, lado cliente). Con dependencias de desarrollo: 74 (2 críticas: `tar` de Ionic CLI y `vite` de Angular, solo herramientas locales).
- El CI **no ejecuta `pnpm audit`**: una vulnerabilidad nueva no detiene nada.
- nginx de la web: solo `X-Content-Type-Options` y `Referrer-Policy`; faltan `Permissions-Policy` y `X-Frame-Options`.
- `scripts/servidor.mjs` fija `SEED_PASSWORD=AquaDam-demo-2026` (pública en el repositorio): válido para demo, no para internet.
- MFA (RFC-001) diferido por decisión.

### 2.7 Mantenibilidad (3,5)
> **Actualización:** `pnpm lint` ya funciona y la cobertura se mide con umbral (filas 5 y 7 del plan). Quedan las pruebas de integración con BD (fila 9).

Bien: arquitectura hexagonal verificada (`arch:check`, 4 árboles), TypeScript `strict`, 4 archivos con `TODO`/`FIXME` y 4 usos de `any` fuera de pruebas, 215 pruebas (114 dominio, 26 web, 15 móvil, 7 simulador, 14 herramientas, 39 e2e), nombres de prueba con ID de requisito.

Hallazgos:
- **`pnpm --filter @aquadam/api lint` falla**: `eslint` no está instalado (no existe configuración). El análisis estático solo lo hace el compilador.
- No hay medición de cobertura (ni umbral) en el CI.
- `jest.integration.config.js` existe pero no hay pruebas de integración: los repositorios Prisma y el SQL no se prueban en CI (solo en la verificación manual «sistema completo»).
- Archivos más largos: `mock.adapters.ts` (470 líneas) y los asistentes de la consola (350–380): aceptables, a vigilar.

### 2.8 Flexibilidad (3,5)
- Todo el comportamiento ajustable por variables de entorno validadas (`env.ts`); modo demo sin BD; Docker para API, simulador y web.
- No existe un kit de despliegue repetible; la URL pública depende del túnel (cambia en cada reinicio).

### 2.9 Seguridad funcional (4)
- Maniobra: dos ingenieros distintos (RN-06), simulación vigente (RN-05), límite 40 % sin evacuación (RN-02), paso máximo 20 puntos (RN-04), reevaluación en tres momentos (anti-TOCTOU).
- Falla de actuador → apertura manual y alarma (RN-14, TC-912).
- Pendiente: REQ-C02 (apertura de emergencia) y pruebas con hardware real.

## 3. Plan de mejoras

Cada fila es un bloque independiente (un commit). Estado a 2026-12-24.

**Adicionales hechos tras la evaluación:** contenedores de API y simulador sin root y web con `nginx-unprivileged`, instalaciones con `--ignore-scripts` y Prisma con versión fija (`2cc5bba`); arreglo de la prueba TC-1034..1037 en CI y de 4 bugs de fiabilidad de SonarCloud (`767afee`).

| # | Mejora | Característica | Estado |
|---|---|---|---|
| 1 | Este informe | todas | Hecho |
| 2 | Puerta de `pnpm audit` en CI (críticas en producción), parche de `ws` y justificación de las altas restantes | Seguridad | Hecho (`67ef550`) |
| 3 | Cabeceras de seguridad y compresión en nginx de la web | Seguridad, Eficiencia | **Hecho** (cabeceras: SC-024; caché del semáforo: SC-027; gzip: SC-031) |
| 4 | `restart` y `healthcheck` en la BD y la API; script de copia y restauración de la BD | Fiabilidad | Hecho: `restart` en BD, `healthcheck` de la API, nginx que re-resuelve DNS y `pnpm respaldo` / `respaldo:verificar` (`docs/respaldo-bd.md`) |
| 5 | ESLint operativo en la API, integrado en `pnpm verificar` y en el CI | Mantenibilidad | Hecho |
| 6 | Pruebas automáticas de accesibilidad (axe) en las pantallas principales | Interacción | **Hecho** (SC-031, TC-1235 a TC-1237): encontró 4 clases de violación, todas corregidas |
| 7 | Cobertura de pruebas del dominio con informe en CI | Mantenibilidad | Hecho: `pnpm cobertura`, umbral 85 % (medido: líneas 92,4 %, ramas 91,2 %, funciones 93,5 %) |
| 8 | Migrar a Zod 4 / Prisma 7 | Seguridad | **Hecho en parte** (SC-034): Zod 4 migrado sin cambios de código; Prisma 7 no, se corrigió con 2 overrides |
| 9 | Pruebas de integración de repositorios con PostgreSQL en CI | Mantenibilidad, Fiabilidad | **Hecho en parte** (SC-023 y SC-028): 30 pruebas en 7 suites (con dispositivos). Reportes no tiene repositorio propio; falta la API HTTP completa |
| 10 | Métricas y trazas (Prometheus/OpenTelemetry) | Fiabilidad | Backlog |
| 11 | MFA (RFC-001) y apertura de emergencia (REQ-C02) | Seguridad, Seguridad funcional | **Hecho** (`v2.0.0`) |
| 12 | Kit de despliegue (URL fija, secretos propios) | Flexibilidad | Pendiente de decidir el hosting |
| 13 | CSP estricta en la web | Seguridad | **Hecho** (SC-024, ADR-13); COEP no se activa por las losetas de OpenStreetMap |
| 14 | SUS, 30 días de disponibilidad, prueba del ESP32 real | Interacción, Fiabilidad | Requiere personas / tiempo / hardware |

## 4. Límites de esta evaluación

- No se contrastó contra el código de terceros ni se hizo una prueba de penetración.
- Las notas son del evaluador; el modelo ISO 25010 no define un puntaje.
- Las mediciones de desempeño se hicieron en una laptop con el generador de carga en la misma máquina.

## 5. Mejoras que siguen abiertas (2026-12-27) y su origen

| Mejora | Quién | Origen del hallazgo |
|---|---|---|
| Subir `develop` al repositorio y decidir una línea base nueva (`v2.1.0`) | Responsable del proyecto | `git tag` y `docs/CONTEXTO.md`: nada posterior a `v2.0.0` está publicado |
| SUS con 5 o más personas | Responsable del proyecto | `docs/12-usabilidad/protocolo-sus.md` |
| Decidir M-03 y H-05 | Responsable del proyecto | `docs/09-metricas/catalogo-metricas.md` |
| 30 días de disponibilidad | Responsable del proyecto (operar el servidor) | `informe-final.md`, 16.3 |
| Ver el trabajo `e2e-api` verde en GitHub y quitarle `continue-on-error` | Responsable del proyecto (al hacer el push) | `.github/workflows/ci.yml`; pasó en local |
| Medir la cobertura de `packages/consola` (hoy 0 de 0 en Angular) | Desarrollo | `apps/web`, `ng test --code-coverage` |
| Migrar a Prisma 7 y retirar los 2 overrides | Desarrollo | `docs/02-seguridad/dependencias-vulnerables.md`, límites |
| ZAP activo sobre nginx y la web, y con cada rol | Desarrollo | `docs/02-seguridad/zap/resultado-zap-baseline.md`, límites |
| Medir lotes de varias lecturas por petición y reducir los 45 ms de una escritura | Desarrollo | `docs/09-metricas/datos/ingesta-20261227.json`, límites |
| APK de liberación, otro modelo de Android y SHA-256 de la prueba | Desarrollo | `docs/10-movil/prueba-telefono-real.md`, límites |
| Prueba con ESP32 real e infraestructura en AWS | Responsable del proyecto | Sin hardware y con la cuenta bloqueada |
