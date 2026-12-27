# Evaluación de calidad del producto — ISO/IEC 25010:2023

Fecha: 2026-12-24 · Alcance: `develop` (API, consola web, app móvil, simulador, infraestructura Docker) · Evaluador: revisión de ingeniería
asistida (código, pruebas y mediciones ejecutadas; no es una auditoría externa).

Escala: **1** crítico · **2** deficiente · **3** aceptable · **4** bueno · **5** sobresaliente.
La nota es un juicio del evaluador sobre la evidencia citada; no una métrica automática.

## 1. Resumen

| Característica (ISO 25010:2023) | Nota | Lo mejor | Lo que más pesa en contra |
|---|:--:|---|---|
| Adecuación funcional | 4 | 44 requisitos trazados, 0 huecos; reglas RN en el dominio | REQ-C02 y MFA diferidos a propósito; push y reportes ciudadanos (M3–M5) pendientes |
| Eficiencia de desempeño | 3 | Caché de 3 s; 0 % de errores con 200 VU | p95 del semáforo 330–480 ms (meta 300); ingesta sin medir; sin compresión en nginx |
| Compatibilidad | 4 | Contrato único (Zod) web/móvil/API; Chromium, Firefox y Pixel 7 | Safari/iOS sin probar; sin versionado de API ante cambios |
| Capacidad de interacción | 3 | Asistentes guiados; 84 atributos ARIA; 4 pasos para maniobrar | Sin pruebas automáticas de accesibilidad; SUS sin medir |
| Fiabilidad | 3 | Reintentos, circuit breaker, apertura manual (RN-14), arranque con healthcheck de BD | La BD no se reinicia sola; sin copias de seguridad; sin healthcheck de la API |
| Seguridad | 3,5 | HMAC por equipo con nonce, JWT, cookie httpOnly/Secure/Strict, auditoría encadenada, límite de tasa, contenedor no-root | 4 vulnerabilidades altas en prod (sin puerta en CI); cabeceras web mínimas; clave demo pública en el arranque |
| Mantenibilidad | 3,5 | Hexagonal con `arch:check`, 0 `any` relevantes, TS estricto, trazabilidad por pruebas | **`pnpm lint` no funciona** (ESLint no instalado); sin medición de cobertura; sin pruebas de integración con BD |
| Flexibilidad (portabilidad) | 3,5 | Docker, configuración por entorno validada, modo demo sin BD | Sin kit de despliegue; URL pública no estable |
| Seguridad funcional (safety) | 4 | Dos ingenieros, simulación previa, límites 40 %/20 pts, paso a manual | Apertura de emergencia (REQ-C02) diferida; sin prueba con hardware real |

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
| 3 | Cabeceras de seguridad y compresión en nginx de la web | Seguridad, Eficiencia | **No aplicado**: queda pendiente |
| 4 | `restart` y `healthcheck` en la BD y la API; script de copia y restauración de la BD | Fiabilidad | Hecho: `restart` en BD, `healthcheck` de la API, nginx que re-resuelve DNS y `pnpm respaldo` / `respaldo:verificar` (`docs/respaldo-bd.md`) |
| 5 | ESLint operativo en la API, integrado en `pnpm verificar` y en el CI | Mantenibilidad | Hecho |
| 6 | Pruebas automáticas de accesibilidad (axe) en las pantallas principales | Interacción | **No aplicado**: queda pendiente (tamaño) |
| 7 | Cobertura de pruebas del dominio con informe en CI | Mantenibilidad | Hecho: `pnpm cobertura`, umbral 85 % (medido: líneas 92,4 %, ramas 91,2 %, funciones 93,5 %) |
| 8 | Migrar a Zod 4 / Prisma 7 | Seguridad | Backlog: cambio mayor con riesgo de regresión; lo vulnerable está mitigado |
| 9 | Pruebas de integración de repositorios con PostgreSQL en CI | Mantenibilidad, Fiabilidad | Backlog: requiere un trabajo propio (BD de pruebas y datos) |
| 10 | Métricas y trazas (Prometheus/OpenTelemetry) | Fiabilidad | Backlog |
| 11 | MFA (RFC-001) y apertura de emergencia (REQ-C02) | Seguridad, Seguridad funcional | Backlog: fuera de alcance hasta después de LB-1 |
| 12 | Kit de despliegue (URL fija, secretos propios) | Flexibilidad | Pendiente de decidir el hosting |
| 13 | CSP estricta en la web | Seguridad | Backlog: requiere inventariar orígenes (mapa, mapas base) |
| 14 | SUS, 30 días de disponibilidad, prueba del ESP32 real | Interacción, Fiabilidad | Requiere personas / tiempo / hardware |

## 4. Límites de esta evaluación

- No se contrastó contra el código de terceros ni se hizo una prueba de penetración.
- Las notas son del evaluador; el modelo ISO 25010 no define un puntaje.
- Las mediciones de desempeño se hicieron en una laptop con el generador de carga en la misma máquina.
