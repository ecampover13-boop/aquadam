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

## Límites

- Un solo teléfono y una sola versión de Android: no es una matriz de dispositivos.
- Es el APK de depuración, firmado con la clave de depuración, no un APK de liberación.
- El túnel de cloudflared es temporal: la dirección cambia cada vez que se reinicia.
- No se calculó el SHA-256 del APK de esta prueba: la lectura de la carpeta de salida de Gradle está bloqueada en este entorno.
- La alerta de H-04 no se probó en el teléfono, solo con pruebas automáticas.
