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
