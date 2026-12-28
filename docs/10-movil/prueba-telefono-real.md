# Prueba de la app móvil en un teléfono real contra la API real (2026-12-26)

**Qué demuestra:** que el APK entregable en modo API (no demo) corre en un Android físico, usa los mismos servicios y datos que la web, y que la verificación en dos pasos (RFC-001) funciona con una aplicación autenticadora real. Cubre RNF-09 (Android 10 o superior), RF-06, RFC-001 y la exigencia de que web y móvil compartan datos.

## Entorno

| Dato | Valor |
|---|---|
| Teléfono | Xiaomi, modelo 25062PC34G, Android 16 (nivel de API 36), depuración USB |
| APK | Depuración, `pnpm mobile:apk:api`, paquete `ec.aquadam.control`, instalado con `adb install -r` (resultado `Success`) |
| Servidor | Contenedores de `infra/compose.servidor.yml` (nginx 1.28, API, PostgreSQL con PostGIS, simulador) en el equipo de desarrollo |
| Conexión | Túnel de cloudflared (`https://…trycloudflare.com`) hacia `localhost:8080`; la dirección quedó dentro del APK al compilarlo |
| Autenticador | Aplicación autenticadora instalada en el mismo teléfono |

## Resultado

| Paso | Evidencia |
|---|---|
| La app muestra datos reales y no los del modo demo | `evidencia-telefono/01-pantalla-publica-api-real.png`: niveles que cambian cada segundo («Actualizado hace 1 s») |
| Ingeniero A (`mvera`) entra, activa la MFA con la aplicación autenticadora y verifica | Auditoría: `LOGIN`, `MFA_ENROLAR`, `MFA_CONFIRMAR`, `MFA_VERIFICAR`, todas OK |
| Ingeniero A solicita desde el **teléfono** abrir la compuerta RC-CA2 de 0 a 20 % | Auditoría: `MANIOBRA_SOLICITAR` OK a las 03:34:22 UTC |
| Ingeniero B (`lparedes`) en la **web** activa su MFA, simula, autoriza y ejecuta | Auditoría: `MFA_ENROLAR`, `MFA_CONFIRMAR`, `MFA_VERIFICAR` (un código erróneo `DENEGADO` y otro correcto), `MANIOBRA_SIMULAR`, `MANIOBRA_AUTORIZAR`, `MANIOBRA_EJECUTAR` |
| El actuador confirma | Auditoría: `MANIOBRA_EJECUTADA` por `dispositivo:actuador-01` (SISTEMA) |
| Estado final en la base | Maniobra `079a4c73`: RC-CA2, 0 → 20, EJECUTADA, solicitada por `mvera`, autorizada por `lparedes` (RN-06 cumplida); la compuerta quedó al 20 % |
| El teléfono ve el resultado | `evidencia-telefono/02-estado-final-telefono.png`: historial con RC-CA2, 0 → 20, «Ejecutada», solicitó Ing. Marco Vera |

La cadena de auditoría quedó con hash encadenado (53 registros, todos con hash previo).

## Hallazgos de la prueba (corregidos)

1. **La base de datos del servidor local no tenía las tablas de MFA ni de emergencias** (`mfa_tokens`, `emergencias_estructurales`): se había creado antes de `04_emergencia.sql` y `05_mfa.sql`, y el motor solo ejecuta esos scripts con un volumen vacío. Se aplicaron a mano (son idempotentes). Riesgo para operar: quien actualice un servidor existente debe aplicarlos; queda indicado en la guía de instalación.
2. **La imagen de la API del servidor local era anterior a la MFA** (rutas `auth/mfa` con 404). Se reconstruyó.
3. **La web servida por nginx tenía fecha del 14 de diciembre.** Se recompiló.

## Repetición con el APK de liberación firmado (2026-12-28)

**Mismo teléfono** (Xiaomi 25062PC34G, Android 16): no es un segundo dispositivo.

| Dato | Valor |
|---|---|
| APK | Liberación, firmado con la llave del responsable (`apksigner`: esquema v2 verificado, 1 firmante), versión 2.1.0, compilado sin servidor fijo; SHA-256 en `docs/evidencias/apk/v2.1.0/` |
| Servidor | Túnel temporal de cloudflared hacia el servidor local; la dirección se escribió en la pantalla de acceso |
| Instalación | `adb install`: la primera versión (depuración) se desinstaló por la diferencia de firma; la instalación falló una vez con `INSTALL_FAILED_USER_RESTRICTED` (permiso de instalación por USB de Xiaomi) y funcionó al aceptar el aviso en el teléfono |

Hallazgos de la prueba, corregidos y comprobados en el mismo teléfono con un APK recompilado:

1. «Actualizado hace -2 s»: el reloj del teléfono iba atrasado respecto al servidor. Corregido (SC-040, TC-1252). Comprobado: «hace 1 s».
2. El mapa de zonas pintaba solo la mitad del recuadro (Leaflet no recalculaba el tamaño). Corregido (SC-041, TC-1253). Comprobado: mapa completo.
3. El mapa público no mostraba las presas. Corregido (SC-042, TC-1254, y `latitud`/`longitud` en `/api/v1/publico/semaforo`). Comprobado: cada presa aparece con el color de su semáforo y su nombre al tocarla.

Evidencia: `evidencia-telefono/03-mapa-con-presas-liberacion.webp` y `04-mapa-presa-rio-claro-liberacion.webp` (portal público con semáforos en Alerta y Emergencia y el mapa con las dos presas).

También se comprobó que el inicio de sesión del personal funciona con este APK. No se registró en esta repetición la apertura del tablero ni de las compuertas, ni una maniobra completa con MFA.

## Segundo dispositivo: emulador Android (2026-12-28)

**Qué demuestra:** que el APK de liberación firmado corre en un dispositivo distinto del Xiaomi, con otra versión de Android, contra la API real.

| Dato | Valor |
|---|---|
| Dispositivo | Emulador de Android Studio «Medium Phone»: Android API 37, imagen `google_apis_playstore` x86_64 (el Xiaomi es Android 16, API 36). Es un dispositivo virtual: **no sustituye a un teléfono físico adicional** |
| APK | El mismo de liberación firmado (SHA-256 en `docs/evidencias/apk/v2.1.0/`), instalado con `adb install -r` |
| Servidor | El servidor local por `adb reverse tcp:8080 tcp:8080`; la dirección escrita en la app fue `http://localhost:8080` |

| Paso | Resultado | Captura |
|---|---|---|
| Portal público con datos reales | Correcto: dos embalses en Alerta y Emergencia, «hace 2 s» | `evidencia-telefono/05-emulador-portal-publico.webp` |
| Mapa con las presas y la leyenda nueva | Correcto: mapa completo, círculos naranja y rojo, leyenda «Círculo: presa» | `06-emulador-mapa-leyenda.webp` |
| Inicio de sesión del ingeniero hidrólogo | Correcto | `08-emulador-menu.webp` |
| Tablero: alerta global, indicadores, sinóptico de la presa, series de 24 h, salud de sensores | Correcto; el sensor NV-RC-ESP figura «Sin señal» porque es el sensor simulado sin datos recientes | `07-emulador-tablero.webp` |
| Compuertas y maniobras en curso | Correcto: RC-CA1, RC-CA2 y RC-DF1 operativas con su apertura y caudal | `09-emulador-compuertas.webp` |

Hallazgo: el menú mostraba «v0.2.0» y la web «v0.1.0» aunque el producto es 2.1.0 (SC-043, TC-1255). Corregido y comprobado con el APK final (huella en `docs/evidencias/apk/v2.1.0/`): el sistema informa `versionName=2.1.0`, código 3, tanto en el emulador como en el Xiaomi, y el menú del emulador muestra «v2.1.0» (`evidencia-telefono/10-emulador-menu-v2.1.0.webp`).

Con esta prueba y la del Xiaomi el APK se ejecutó en 2 dispositivos con 2 versiones de Android (16 y 17 en emulador).

## Límites

- Un solo teléfono y una sola versión de Android: no es una matriz de dispositivos.
- Es el APK de depuración, firmado con la clave de depuración, no un APK de liberación.
- El túnel de cloudflared es temporal: la dirección cambia cada vez que se reinicia.
- No se calculó el SHA-256 del APK de esta prueba: la lectura de la carpeta de salida de Gradle está bloqueada en este entorno.
- La alerta de H-04 no se probó en el teléfono, solo con pruebas automáticas.
