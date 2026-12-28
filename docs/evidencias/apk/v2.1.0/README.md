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
| SHA-256 | `e722718ac8e0220dcc2c6710ce9c02d8bde114f131a79fb3db6b43df5c621ce2` (`Get-FileHash`, responsable) |
| Compilación | 2026-12-28, desde `develop` con las correcciones SC-040 a SC-042 (tiempo `hace` no negativo, mapa completo, presas en el mapa público). `pnpm mobile:apk:release` con la firma por variables de entorno (`AQUADAM_KEYSTORE*`), sin servidor fijo: la dirección se escribe en la pantalla de acceso |
| Verificación de firma | `apksigner verify --verbose`: esquema v2 verificado (true), 1 firmante; v1, v3 y v4 no aplican |
| Llave | Generada por el responsable fuera del repositorio; clave y copia de respaldo en poder del responsable |

La huella anterior de este APK (7401d77d…, sin las correcciones SC-040 a SC-042) quedó reemplazada. La huella del APK de depuración de la sección anterior corresponde a la compilación previa a esas correcciones.

Pendiente: anotar el modelo del teléfono y el resultado de la prueba con esta versión.
