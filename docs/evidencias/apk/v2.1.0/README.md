# APK de depuración, versión 2.1.0 (versionCode 3)

| Dato | Valor |
|---|---|
| Archivo | `app-debug.apk` (no se versiona) |
| SHA-256 | `38d214d638d522b1b81c1d47d1652548974490ad3cfae77c41e73e55345c5540` (calculado por el responsable con `Get-FileHash`, 2026-12-28) |
| Compilación | `AQUADAM_SERVER_URL=<túnel> AQUADAM_SERVER_ELEGIBLE=1 pnpm mobile:apk:api`, desde `develop` (commit `7123fbb`) |
| Modo | API real; el servidor es editable en la pantalla de acceso |
| Versión | 2.1.0 / código 3 |

## Límites
- La huella corresponde a esta compilación; cualquier recompilación produce otro hash.
- La dirección del servidor que lleva por defecto era un túnel temporal que ya no está activo: hay que escribir la dirección vigente en la app.
- No se obtuvo `aapt2 dump badging` ni el tamaño del archivo (la carpeta de salida de Gradle no es legible para el asistente).
- Pendiente: prueba en un segundo dispositivo y APK de liberación firmado (`docs/10-movil/entrega-apk.md`).

## APK de liberación firmado (2026-12-28)

| Dato | Valor |
|---|---|
| Archivo | `app-release.apk` (no se versiona) |
| SHA-256 | `d19ac54f82e80a889e21c2ad4017086a7d3097bb7d280ceb49ce08447278c916` (`Get-FileHash`, responsable) |
| Compilación | 2026-12-28, desde `develop` con las correcciones SC-040 a SC-043 (tiempo `hace` no negativo, mapa completo, presas en el mapa público, versión mostrada 2.1.0). `pnpm mobile:apk:release` con la firma por variables de entorno (`AQUADAM_KEYSTORE*`), sin servidor fijo: la dirección se escribe en la pantalla de acceso |
| Verificación de firma | `apksigner verify --verbose`: esquema v2 verificado (true), 1 firmante; v1, v3 y v4 no aplican |
| Llave | Generada por el responsable fuera del repositorio; clave y copia de respaldo en poder del responsable |

Las huellas anteriores de este APK (7401d77d… y e722718a…, sin las correcciones SC-040 a SC-043) quedaron reemplazadas. La huella del APK de depuración de la sección anterior corresponde a la compilación previa a esas correcciones.

Este es el APK final de liberación de la entrega. Se probó en el Xiaomi (Android 16) y en el emulador (Android API 37) antes de la corrección de la versión mostrada; la compilación final se instaló en ambos dispositivos (`dumpsys package`: `versionName=2.1.0`, `versionCode=3`) y el menú del emulador muestra «v2.1.0».

## Pruebas en emuladores adicionales (2026-12-29)

El APK instalado es el de liberación firmado; su SHA-256 coincide con el registrado arriba (`d19ac54f…c916`).

| Emulador | Resultado |
|---|---|
| Android 14 (API 34, WebView 113.0.5672.136) | Carga. Con la dirección `http://localhost:8080` (con `adb reverse tcp:8080`) la prueba de conexión dice «Conectado» y el estado público muestra los embalses con datos en vivo. Capturas en `android14/`. |
| Android 10 (API 29, WebView 74.0.3729.185, imagen de fábrica) | La app abre pero la pantalla queda en blanco (`android10-webview74-pantalla-en-blanco.png`). Causa: el WebView de la imagen es de 2019 y la consola es Angular 20. |
| **Android 10 (API 29) con WebView actualizado a 113.0.5672.136** (2026-12-29) | **Funciona.** Con la misma versión de Android 10 (`google/sdk_gphone_x86_64`, build QSR1.211112.011): la app abre, la prueba de conexión a `http://localhost:8080` dice «Conectado» y el estado público muestra los dos embalses con datos en vivo. Capturas en `android10/`. |

Observación menor: al enviar el formulario de acceso vacío, el mensaje del campo contraseña sale en inglés («Too small: expected string to have >=1 characters»).

### Cómo se actualizó el WebView en el emulador de Android 10 (2026-12-29)

Un teléfono real con Android 10 recibe el WebView nuevo desde Play Store; la imagen del emulador no tiene Play Store. Para reproducir esa situación se copió, sin descargar nada de terceros, el WebView del emulador de Android 14 (misma arquitectura x86_64, `minSdk=29`) y se instaló en el de Android 10:

| Archivo | Paquete | SHA-256 | Firmante |
|---|---|---|---|
| `WebViewGoogle-113.apk` | `com.google.android.webview` 113.0.5672.136 | `754295f8dbba6965a7edd1efffc7b75079c724ba0322d475d717ca0a7e8a5198` | CN=webview, O=Google Inc. |
| `TrichromeLibrary-113.apk` | `com.google.android.trichromelibrary` 113.0.5672.136 | `a4ab0a2ec168f53b4ebaddec3f025a915a9e39427c2b838ec0847c4faf056770` | CN=Android, O=Google Inc. |

Se instaló primero la biblioteca y después el WebView (`adb install`); `dumpsys webviewupdate` pasó de 74.0.3729.185 a 113.0.5672.136. El APK probado es el de liberación 2.1.0 y su SHA-256 coincide con el registrado arriba (`d19ac54f…c916`).

**Límites de esta prueba de Android 10:** es un emulador, no un teléfono físico; el WebView 113 se instaló a mano, así que representa a un teléfono con el WebView actualizado y no a uno que nunca lo actualizó; solo se probaron las pantallas públicas y la conexión al servidor (no se inició sesión de personal, porque eso exige las credenciales del servidor y no se adivinan); no se probó otra marca.
