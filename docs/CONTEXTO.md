# Contexto del proyecto AQUADAM

**AQUADAM** = **A**nalysis and **Q**uantification of **U**pstream **A**lerts for **D**ischarge **A**nd **M**onitoring.
Monitoreo de represas, maniobra segura de compuertas (dos ingenieros, simulación previa) y alerta temprana aguas abajo.
Se actualiza al cerrar cada tarea. Última actualización: 2026-12-30 (`feature/RNF-11-evidencia-critica-informe`). **Estado de esta fecha:** piloto SUS ampliado a 11 respuestas, media 80.0 e intervalo de 70.4 a 89.6, cumple en la muestra sin operadores (SC-065); informe con anexos 18.5 (evidencia crítica con huellas) y 18.6 (cumplimiento del documento del curso punto por punto, SC-062); guía breve de uso escrita en `docs/GUIA-USO.md` (SC-063); monitor de disponibilidad cerrado por orden del responsable tras 22 h 30 min al 100 % (2 697 muestras, 0 caídas; medición parcial, SC-061, `docs/evidencias/disponibilidad/`); el informe final y su Word se actualizaron al estado de v2.1.2 más lo posterior (se levantó el congelamiento); integración con PostgreSQL real aprobada con el código de v2.1.2, 30 de 30 (SC-059, `docs/evidencias/integracion/`); modelo de datos con diagrama entidad-relación en `docs/00-arquitectura/modelo-datos.md` (SC-058); piloto SUS de RNF-07 (SC-056, SC-057 y SC-065, `docs/12-usabilidad/`); M-06 con dos rondas de simulacro, no concluyentes (SC-054 y SC-055); el responsable creó y subió el tag `v2.1.2` (commit `babcf0b`, en `main`), que es la **versión entregada**; incluye la corrección de H-05 (SC-045) y la decisión de M-03 (SC-046). `v2.1.1` quedó como línea base intermedia sin H-05 (SC-047). Posterior a `v2.1.2` (solo documentación): SC-048 y SC-049 declaran por qué M-02 a M-05 son simuladas y por qué M-01 y el SUS quedan sin datos (sin nube). SC-050 a SC-054 (2026-12-29): documentos al día; APK 2.1.0 probado también en Android 14 y en Android 10 con WebView 113 (SC-051, SC-053); 30 réplicas de M-02 a M-04 (SC-052: M-02 inconcluso, M-03 y M-04 no cumplen); simulacro de M-06 de una sola persona, no concluyente (SC-054). El informe y la guía de defensa se actualizaron el 2026-12-30 por orden del responsable (SC-061 a SC-064). **Pendiente:** el SUS depende de que el responsable consiga participantes (piloto con estudiantes de TI de la UTMACH). No logrado y declarado: nube, 30 días de operación, ESP32 real. Los commits posteriores a `v2.1.2` están solo en local: el responsable decide el `git push`, el PR a `main` y el pase del repositorio a privado.

**Informe final y dictamen (2026-12-24):** `docs/11-informe-final/informe-final.md` (18 secciones del curso) y su versión Word `informe-final.docx` (portada, índice y tablas con el formato del informe de PlantShop, mismos integrantes y docente), `docs/11-informe-final/guia-defensa.md` y `docs/08-cambio-emergencia/rfc-001-mfa.md`. Pendiente: pruebas de integración contra PostgreSQL en el CI, prueba SUS con personas, APK contra servidor real probado en emulador, carpeta de Drive con documentos y evidencia.

## Versiones con tag (las crea solo el responsable)

| Tag | Commit | Línea base | Contenido |
|---|---|---|---|
| v0.1.0 | 01964b8 | LB-0 | Estructura, contratos, núcleo crítico de la API y web; sistema completo 10/10 con PostgreSQL real |
| v0.2.0 | 2aa97dd | Beta | Consola compartida (ADR-09), app móvil M1 en Ionic y APK de depuración 0.2.0 (modo demo) |
| v1.0.0 | 451431e | LB-1 | Web + móvil + API completas, todos los requisitos críticos `TRAZADO`, expediente de las fases 1 a 10 |
| v2.0.0 | b6f05df | LB-2 | REQ-C02 (apertura de emergencia) y RFC-001 (MFA). El tag se movió una vez desde 9a627e5 (SC-020) |
| v2.1.0 | 3b0e5a9 | LB-3 | Todo lo de la sección siguiente (SC-022 a SC-037): accesibilidad, cero vulnerabilidades en `pnpm audit`, ZAP activo, ingesta medida, e2e contra la API real. Evidencia: `docs/evidencias/v2.1.0/` |
| v2.1.1 | 134da29 | intermedia | Igual que `v2.1.0` más el APK 2.1.0 firmado y las correcciones de la prueba en teléfono. **No** contiene H-05 ni la decisión de M-03; no se mueve (SC-047). Sin paquete propio de evidencias |
| v2.1.2 | babcf0b | LB-4, entrega | `v2.1.1` más la corrección de H-05 (`IDEMPOTENCIA_CONFLICTO`, SC-045), M-14 en 0, decisión de mantener la meta de M-03 (SC-046) y SC-047. Evidencia: `docs/evidencias/v2.1.2/` |

## Cambios incluidos en `v2.1.0` (posteriores a `v2.0.0`, 2026-12-26 y 2026-12-27)

| Cambio | Registro | Evidencia |
|---|---|---|
| Pruebas de integración con PostgreSQL real: 30 (RN-03, MFA, emergencias, sesión, lecturas, alertas, dispositivos) | SC-023, SC-028 | `pnpm --filter @aquadam/api test:integration` |
| Escaneo ZAP, cabeceras de seguridad y nginx 1.28 | SC-024, SC-025 | `docs/02-seguridad/zap/` |
| Alerta compensatoria de H-04 | SC-025 | TC-1207 a TC-1211 |
| Caché de nginx del semáforo: p95 de 481 a 67 ms (M-15 cumple) | SC-027 | `metricas-post-rnf-06.json` |
| Segundo sensor de nivel en EMB-LJ (M-05 cumple) | SC-029 | `metricas-post-rnf-05.json` |
| Prueba de sistema de L-1 | SC-030 | TC-1229 a TC-1232 |
| Prueba del APK en teléfono real | SC-026 | `docs/10-movil/` |
| Accesibilidad con axe (0 violaciones), `pnpm audit` en severidad alta con 3 excepciones, gzip, ADR-10 a ADR-14 | SC-031 | TC-1233 a TC-1237; `docs/evidencias/accesibilidad/` |
| Ingesta firmada medida (cumple p95 < 200 ms hasta 5 remitentes simultáneos; no con 10 o más), e2e web contra la API real (4 pruebas) y revisión de secretos | SC-032 | TC-1238 a TC-1241; `docs/09-metricas/datos/ingesta-20261227.json` |
| Umbral de cobertura de la app móvil, 5 pruebas con PostgreSQL de dispositivos y corrección de la medición de la ingesta | SC-033 | TC-1242 a TC-1246; `apps/mobile/karma.conf.js` |
| Cero vulnerabilidades en `pnpm audit` (Zod 4 y overrides de `effect` y `deepmerge-ts`), escaneo ZAP activo y autenticado de la API y corrección de 3 consultas que daban 500 | SC-034 | TC-1247, TC-1248; `docs/02-seguridad/zap/activo/` |
| Bundle inicial de la web: 508 kB con Zod 3, 1,00 MB con Zod 4, 890 kB tras publicar `contracts` también como módulo ES; presupuesto de 900 kB intacto | SC-035 | TC-1249; ADR-15 |
| Servidor del usuario actualizado con `docker compose up -d --build` (API con la validación 400, web con el bundle de 890 kB) y túnel de Cloudflare nuevo; la nube real sigue pendiente de cuenta | SC-036 | `docs/GUIA-ENTREGA.md`, sección 6 bis |
| Despliegue en Oracle Cloud «Always Free» preparado: script `infra/nube/desplegar.sh`, imagen de PostGIS configurable para ARM y guía paso a paso (el 2026-12-28 el responsable creó la cuenta, la red `aquadam-vcn` y la llave de acceso; la máquina no se pudo crear: Oracle respondió «Out of capacity» para `VM.Standard.A1.Flex` en Santiago con 1 y 2 núcleos y en los 3 dominios de fallos; capturas en `docs/evidencias/nube/`) | SC-037 | TC-1250; `docs/GUIA-NUBE-ORACLE.md` |
| App móvil: versión 2.1.0 (antes 0.2.0), compilación de liberación con firma por variables de entorno y guía de entrega del APK; pendiente huella SHA-256, segundo teléfono y llave de firma (del responsable) | SC-039 | TC-1251; `docs/10-movil/entrega-apk.md` |
| Guía de entrega: pasos del responsable (push, línea base, informe) | SC-032 | `docs/GUIA-ENTREGA.md` |
| Medición de disponibilidad de 4 horas **inválida** (nginx caído por un despliegue mío) | SC-026 | `informe-final.md`, 16.3 |

## Estado por bloque

| Bloque | Estado | Evidencia |
|---|---|---|
| API (hexagonal, 15 tablas) y dominio | Hecho. Dominio 71/71, compila | `apps/api/reports/junit-dominio.xml` |
| Sistema completo (BD real + API + simulador) | Hecho, 10/10 | `docs/evidencias/sistema-completo/v0.1.0.md` |
| Web (consola) | Hecho. Unitarias 9/9, e2e 25/25 | `docs/evidencias/e2e/<versión>/` |
| M0 · Consola compartida `packages/consola` | Hecho | `pnpm arch:check` (4 árboles) |
| M1 · App móvil con toda la consola | Hecho. Unitarias 14/14, e2e Pixel 7 4/4 | `docs/evidencias/e2e-movil/v0.2.0/` |
| Android / APK | Compila. **Probado el 2026-12-26 en un teléfono real** (Xiaomi 25062PC34G, Android 16) en modo API contra la API real, con MFA de una aplicación autenticadora y una maniobra solicitada en el móvil y ejecutada desde la web. APK de depuración, un solo dispositivo; sin SHA-256 de esa prueba | `docs/10-movil/prueba-telefono-real.md`; `docs/evidencias/apk/v0.2.0/` (SHA-256 del APK demo) |
| Mapa de sitios (RF-11/RF-12): presas con semáforo P1, ventanita, filtro, lista, en vivo, «Mi ubicación» | Hecho (TC-997..1002) | `features/mapa/`, `shared/mapa-sitios.ts` |
| M2 · API A1 (refresh con `X-Cliente: movil`) | **A1 hecho** (TC-994..996); pendiente A2–A4 (registro, suscripciones, FCM) | — |
| Mapa de sitios (`/consola/mapa`) | Hecho (TC-997..1002) | — |
| `pnpm servidor` (Docker + túnel + QR) y servidor fijo en el APK | Hecho (TC-1003..1007); guía §2.4 | — |
| RF-15 Dispositivos de campo (Sitio → Dispositivo → Canal, clave HMAC por equipo, ESP32) | **Hecho** (TC-1008..1022); `docs/dispositivos.md`, `firmware/esp32/`, `scripts/dispositivo-prueba.mjs`. BD existente: ejecutar `03_dispositivos.sql` | MFA/RFC-001 sigue pendiente |
| M3 reportes ciudadanos · M4 operador y cola sin conexión · M5 push | Pendientes | `docs/10-movil/plan-app-movil.md` §6 |
| Monitor de disponibilidad (RNF-04, RNF-05) | Pendiente: `/health/ready` cada 30 s, leer `estado` y `dependencias`, API y canal remoto por separado (ADR-07) | — |
| Aviso al operador en tiempo real (RF-13, RN-14) | Se publica y se reenvía por socket; falta verificarlo con un cliente (M5) | — |
| Matriz de trazabilidad | **0 huecos**. Cierre: TC-1030..1058 | `pnpm trace:matrix` (`--strict` en CI) |
| Mediciones RNF | RNF-04 monitor de disponibilidad (`pnpm disponibilidad`), RNF-05 MTTF/MTTR/MTBF (`pnpm confiabilidad`), RNF-06 carga (`pnpm carga`), RNF-07 maniobra de 4 pasos < 90 s (TC-913). **RNF-06 medido en laptop (generador y servidor en la misma máquina, Docker Desktop)**: semáforo público con 200 VU, 0 % de errores, p95 entre 330 y 480 ms (50 VU: 131 ms) → **no cumple 300 ms de forma estable**; hay que repetirlo con el generador en otra máquina o en el servidor definitivo. Se corrigió lo que lo impedía: límites de tasa por ruta (`RATE_LIMIT_POR_MIN`), caché de 3 s del estado de embalses y `TRUST_PROXY_SALTOS`. Probado y descartado: no registrar en el log cada visita al semáforo (p95 307–475 ms, mejora pequeña e inestable). La ingesta (p95 < 200 ms) no se midió. **Pendiente de medir**: 30 días de disponibilidad y SUS ≥ 70 con personas | scripts en `infra/` |

**Calidad ISO 25010 (2026-12-24):** informe y plan en `docs/evaluacion-iso25010.md`. Aplicado: auditoría de dependencias en CI, reinicio automático de BD, healthcheck de la API, respaldos verificables (`pnpm respaldo`, `docs/respaldo-bd.md`), contenedores sin root, `--ignore-scripts`, ESLint en la API (`pnpm lint`) y cobertura con umbral 85 % (`pnpm cobertura`), ambos dentro de `pnpm verificar` y del CI. Pendiente: cabeceras de seguridad y gzip en nginx, pruebas de accesibilidad (axe), hallazgos menores de SonarCloud (Android cleartext/backup, regex, `Number.NaN`).

**Expediente de evidencia de la línea base LB-1 (2026-12-24, en `develop`):** matriz de riesgos (`docs/02-seguridad`), informe de confiabilidad (`03`), especificación formal (`04`), modelo TLA+ con TLC (`05`, `pnpm modelo:verificar`), Cleanroom (`06`), gestión de configuración y escenario de integración (`07`, `pnpm scm:auditar`), métricas (`09`, `pnpm metricas:calcular`) y matriz maestra de 10 columnas (`10-matriz`, `pnpm matriz:maestra:verificar`). `pnpm verificar` completo: 14 de 14 suites en verde (dominio 124, herramientas 72, web 26, móvil 15, e2e web 35, e2e móvil 4; cobertura 92.59 % líneas). **Falta para cerrar LB-1** (lo hace el responsable): fusionar `develop` a `main` y crear el tag `v1.0.0`. Decisiones abiertas: H-05 (idempotencia, M-14) y la meta de M-03 (SC-012).

**REQ-C02 (apertura de emergencia al 80 %) implementado** el 2026-12-24 (`feature/REQ-C02-apertura-emergencia`): modelo TLA+, dominio, casos de uso, endpoints `/api/v1/emergencias`, `04_emergencia.sql` (BD existente: ejecutarlo). Pendiente: pantalla de la consola. **RFC-001 (MFA TOTP) implementado** el 2026-12-24 (`feature/RFC-001-mfa`): `05_mfa.sql` (BD existente: ejecutarlo; permite `MFA_RESTABLECER` al ADMIN), variable opcional `MFA_CLAVE_CIFRADO`, endpoints `/api/v1/auth/mfa/*`, pantalla Seguridad de la cuenta. Los usuarios del seed deben enrolarse antes de operar. Falta probar con una aplicación autenticadora real.

## Dónde está cada cosa

- Requisitos e IDs: `docs/01-requisitos/catalogo-requisitos.md` · Arquitectura y ADR-01…15: `docs/00-arquitectura/arquitectura.md`
- Plan móvil e incrementos M0–M5: `docs/10-movil/plan-app-movil.md` · Líneas base y CI: `docs/07-scm/inventario-ci.md`
- Instalación, pruebas y problemas frecuentes: `docs/GUIA-INSTALACION.md` (APK: sección 2.2)
- Consola: `packages/consola/src` — `core/ports.ts` (puertos), `infrastructure/{http,mock}` (adaptadores), `rutas.ts` (`rutasConsola`, `rutasPublicas`, `MENU_CONSOLA`), `estilos/consola.scss` (tokens y tema noche)
- Reglas de arquitectura: `.dependency-cruiser.cjs` (`consola-*`, `web-marco-delgado`, `movil-*`; excepción documentada: páginas que importan `hidraulica.ts`)
- E2E: `tests/e2e-web`, `tests/e2e-movil` · Verificación breve: `scripts/verificar-todo.mjs` (logs en `reports/verificar/`)
- Skills del proyecto: `.claude/skills/{nueva-feature,evidencia-version,verificar-todo}` · Permisos: `.claude/settings.json`

## Notas técnicas que evitan errores

- El modo demo guarda el estado solo en memoria: en e2e, `entrar()` no recarga si ya está en `/acceso`.
- En selecciones por defecto usar `lista.at(0) ?? null`, no `lista[0] ?? null` (oculta el `null` y provoca NG8107).
- BD real: `01_estructura.sql` y `02_datos_referencia.sql` los ejecuta `postgres` (PostGIS); la API usa `aquadam` sin superusuario.
- Pruebas reproducibles con BD real: simulador con `PROB_SIN_ACK=0` y `PROB_DESVIO=0`; fallos a propósito con `POST :4100/caos`.
- La consola no lee ningún `environment`; los adaptadores http usan `inject(CONFIG_CONSOLA).apiUrl`.
- El APK usa la configuración `demo`. Servidor configurable (RNF-10): `packages/consola/src/core/servidor.ts` (prioridad: guardado en Acceso > `config.json` > misma origen); APK con API real: `AQUADAM_SERVER_URL=… pnpm mobile:apk:api`; firmware/simulador: `API_URL`; CORS: `WEB_ORIGIN` con varios orígenes. Guía §2.3. Sin probar en emulador ni con `cloudflared`.
