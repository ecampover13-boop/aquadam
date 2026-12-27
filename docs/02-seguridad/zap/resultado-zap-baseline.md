# ZAP baseline contra el servidor local (2026-12-26)

**Qué es:** escaneo pasivo (`zap-baseline.py`, imagen `ghcr.io/zaproxy/zaproxy:stable`, digest `sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c`) contra `http://localhost:8080` (nginx del servidor de Docker con la web y la API). Rastrea y observa respuestas; **no ataca activamente**. Informe completo: `zap-baseline.html` y `zap-baseline.json`.

**Resultado:** 0 fallos, 10 advertencias, 58 comprobaciones pasadas. 12 alertas en total (1 alta, 2 medias, 7 bajas, 2 informativas). Todas son de **cabeceras HTTP y configuración de nginx**; no hay inyección, XSS ni autorización rota detectados por la parte pasiva.

| Riesgo | Alerta | Causa y tratamiento propuesto |
|---|---|---|
| Alto | nginx 1.27.5 con vulnerabilidades conocidas | Versión de la imagen; actualizar la imagen base de nginx |
| Medio | Sin Content-Security-Policy | `infra/docker/nginx.servidor.conf` no la envía; definirla y probarla con Angular antes de activarla |
| Medio | Sin cabecera anti-clickjacking | `nginx.servidor.conf` no envía `X-Frame-Options` (sí lo hace `nginx.conf`); agregar `DENY` |
| Bajo | Faltan COEP, COOP, CORP y Permissions-Policy | Agregar cabeceras |
| Bajo | Cabecera `Server` con la versión | `server_tokens off;` |
| Bajo | IP privada y marca de tiempo Unix en JS | Falsos positivos probables de código de librerías; revisar |
| Informativo | Aplicación moderna; contenido almacenable | Sin acción |

**Límites:** es la parte pasiva; no se hizo escaneo activo, ni autenticado, ni con las rutas protegidas. No sustituye una prueba de penetración. Los hallazgos **no están corregidos**: se declaran en el informe (sección 16.3).

## Corrección y nueva medición (2026-12-26)

Se corrigieron las cabeceras en `infra/docker/nginx.servidor.conf` mediante `infra/docker/cabeceras-seguridad.conf` (SC-024): `X-Frame-Options`, `Permissions-Policy`, COOP, CORP, Content-Security-Policy y `server_tokens off`. El escaneo se repitió contra una copia temporal de nginx con la misma configuración, en el puerto 8081, para no tocar tus contenedores; informe en `despues/`. La web se abrió con la política activa: hojas de estilo aplicadas, mapa con sus teselas y datos en vivo, sin violaciones en la consola.

| Antes | Después |
|---|---|
| 0 fallos, 10 advertencias, 12 alertas | 0 fallos, 6 advertencias, 6 alertas |

| Alerta que queda | Decisión |
|---|---|
| CSP `style-src 'unsafe-inline'` (media) | Aceptada: Angular y Leaflet usan estilos en línea. Quitarla exige reescribir la web con nonces |
| COEP (baja) | Aceptada: activarla bloquearía las teselas de OpenStreetMap, que no envían CORP |
| IP privada y marca de tiempo Unix en JS (baja) | Falsos positivos probables de código de librerías |
| Aplicación moderna; contenido almacenable (informativas) | Sin acción |
| nginx 1.27.5 con vulnerabilidades conocidas (alta) | **Resuelta el 2026-12-26** (SC-025): `infra/compose.servidor.yml` usa `nginx:1.28-alpine` (1.28.3); el informe repetido está en `nginx-1.28/` y ya no la muestra. La imagen web de producción (`web.Dockerfile`, `nginx-unprivileged:1.27-alpine`) sigue en 1.27 |

Para que tu servidor use las cabeceras hay que recrear el contenedor de nginx: `pnpm servidor` (el compose ya monta el archivo nuevo).

## Escaneo activo y autenticado de la API (2026-12-27)

`zap-api-scan.py` (misma imagen) sobre el documento OpenAPI de la API (`/docs-json`), con regla de reemplazo de la cabecera `Authorization` por la sesión de un administrador, escaneo activo (`-a`) de hasta 8 minutos, contra una API de pruebas con base de pruebas y datos de prueba en el equipo del desarrollador (**no** contra `localhost:8080` ni el servidor desplegado).

| Pase | Resultado | Archivos |
|---|---|---|
| 1 (antes) | 0 fallos, **2 advertencias**, 122 aprobadas: `GET /api/v1/hidrologia/sensores?embalseId=embalseId` respondía 500 con detalle del error (`Application Error Disclosure` y `Server Error`) | `activo/antes/` |
| 2 (después de corregir) | **0 fallos, 0 advertencias, 123 aprobadas** | `activo/zap-activo-autenticado.{html,json,md}` |

La causa era que `embalseId` (en sensores y en el listado de compuertas) y `estado` (en alertas) llegaban sin validar a la base y Prisma lanzaba un error de UUID; ahora responden 400 con el código `VALIDACION` (TC-1247). El ZAP señaló uno de los tres endpoints; los otros dos se encontraron al probarlos a mano con el mismo valor.

**Límites:** la API de pruebas corría con `NODE_ENV=development`; el escaneo no pasó por nginx, ni cubrió la web (Angular) ni la autenticación de dispositivos con firma HMAC; se hizo con el rol administrador y no con cada rol. No sustituye una prueba de penetración.
